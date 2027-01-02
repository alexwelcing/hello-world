// Resident progression is a projection of completed work. No setter for
// levels, timing, contact counts or earned XP exists on the host boundary.
#include "internal.h"
#include "pose.h"

enum { CREDIT_LIMIT=10000000, LEVELS=10 };
static const int floor_xp[LEVELS]={0,2,6,14,26,44,70,106,154,220};
static const int value[4]={1,2,1,3};
static int work(const Resident *r) {
    return r->leaps+2*r->doubles+r->sweeps+3*r->dives;
}
static int life(const Garden *s,int i) {
    const int32_t *a=s->progress.stats[i];
    return a[AGILITY]+a[CRAFT]+a[STAMINA];
}
static int total(const Garden *s,int i) {
    const Resident *r=s->residents+i;
    return work(r)+r->contact_xp+life(s,i);
}
int practice_level_of(const Garden *s,int i) {
    int xp=total(s,i),level=1;
    while(level<LEVELS && xp>=floor_xp[level])++level;
    return level;
}
int practice_level(int i){return practice_level_of(&g,i);}
int practice_live(void){return g.practice==1;}
int practice_enabled(void){return g.practice!=0;}

void practice_reward(int i,int skill,int bonus) {
    if((!practice_enabled() && g.yard.state!=2 && !g.wild.pack.swing) || (unsigned)i>1 || (unsigned)skill>=4 || (unsigned)bonus>3)return;
    Resident *r=g.residents+i;
    int32_t *count[]={&r->leaps,&r->doubles,&r->sweeps,&r->dives};
    if(*count[skill]>=CREDIT_LIMIT)return;
    int before=practice_level(i);
    ++*count[skill];
    r->contact_xp+=bonus;
    r->latest_skill=skill+1;
    r->latest_xp=value[skill]+bonus;
    r->award_tick=g.tick;
    r->award_substep=g.substep;
    g.events|=CHANGE;
    if(practice_level(i)>before)g.events|=AWARD;
}

int training_valid(const Resident *r) {
    const int counts[]={r->leaps,r->doubles,r->sweeps,r->dives};
    int n=0;
    for(int j=0;j<4;j++){
        if((unsigned)counts[j]>CREDIT_LIMIT)return 0;
        n+=counts[j];
    }
    if((unsigned)r->contact_xp>(unsigned)(3*n) ||
       (unsigned)r->award_tick>MAX_TICK || (unsigned)r->award_substep>2)return 0;
    if(!n)return !r->latest_skill&&!r->latest_xp&&!r->award_tick&&!r->award_substep;
    if(r->latest_skill<1 || r->latest_skill>4 || !counts[r->latest_skill-1] ||
       r->latest_xp<1 || r->latest_xp>6)return 0;
    int bonus=r->latest_xp-value[r->latest_skill-1];
    int cap=r->latest_skill<=DOUBLE_LEAP?1:3;
    int available=r->leaps+r->doubles+3*(r->sweeps+r->dives);
    return bonus>=0 && bonus<=cap && bonus<=r->contact_xp &&
           r->contact_xp-bonus<=available-cap;
}
static int in_field(const Garden *s){return s->walk.site || s->progress.den_phase==IN_DEN;}
int practice_valid(const Garden *s) {
    if((unsigned)s->practice>2 || (s->practice && (!s->atlas.ready || !in_field(s))))return 0;
    for(int i=0;i<2;i++){
        const Resident *r=s->residents+i;
        int64_t then=(int64_t)r->award_tick*3+r->award_substep;
        if(then>(int64_t)s->tick*3+s->substep ||
           then<r->leaps+r->doubles+r->sweeps+r->dives)return 0;
        // At least two XP must predate the first double or dive. A dive
        // needs six, including any doubles completed before it.
        int prior=life(s,i)+r->leaps+r->sweeps;
        int eligible=r->leaps+3*r->sweeps;
        int bonus=r->contact_xp;
        if(r->doubles && prior+(bonus<eligible?bonus:eligible)<2)return 0;
        eligible+=r->doubles;
        if(r->dives && prior+2*r->doubles+(bonus<eligible?bonus:eligible)<6)return 0;
    }
    return moves_valid(s);
}
int practice_intent(int intent) {
    if(intent<PRACTICE || intent>START_PRACTICE)return 0;
    if(intent==START_PRACTICE && !in_field(&g)){
        progress_intent(START_WALK);
        if((g.events&ACCEPT) && g.walk.site)g.practice=1;
    }else if(intent==PRACTICE && in_field(&g) && !practice_live()){
        g.practice=1;
        g.events|=ACCEPT;
    }else if(intent==END_PRACTICE && practice_live()){
        g.practice=2; // finish the current impulse and drain its cooldown
        g.events|=ACCEPT;
    }
    return 1;
}
void practice_finish(void) {
    if(!practice_enabled())return;
    if(in_field(&g) && (practice_live() || g.move[0].stage || g.move[1].stage ||
                       g.move[0].cooldown || g.move[1].cooldown))return;
    moves_idle();
    g.practice=0;
    g.events|=CHANGE;
}
int practice_record(void) {
    if(!practice_enabled())return 0;
    uint32_t h=2166136261u;
#define MIX(x) h=(h^(uint32_t)(x))*16777619u
#define HASH(field) MIX(g.field);
    HASH(practice) MOVE_FIELDS(HASH,0) MOVE_FIELDS(HASH,1)
    for(int i=0;i<2;i++){
        const Resident *r=g.residents+i;
        MIX(r->leaps); MIX(r->doubles); MIX(r->sweeps); MIX(r->dives); MIX(total(&g,i));
    }
#undef HASH
#undef MIX
    return (int)((h^(h>>20))&0xfffff);
}

// The two poses are derived, never serialized. Invalidate even if a load
// replaces one tick with the same tick from a different timeline.
static int32_t frames[2][POSE_WORDS];
static unsigned sampled;
void practice_invalidate(void){sampled=0;}
int practice_get(int field) {
    if(field==MOVE_EXTENDED)return practice_enabled() || total(&g,0) || total(&g,1);
    if(field<MOVE_PIP || field>=MOVE_EXTENDED)return 0;
    int i=field>=MOVE_BRIN,k=field-(i?MOVE_BRIN:MOVE_PIP);
    if(k<8)return move_get(i,k);
    if(k>=32){
        if(!(sampled&(1u<<i))){
            pose_sample(i,frames[i]);
            sampled|=1u<<i;
        }
        return frames[i][k-32];
    }
    const Resident *r=g.residents+i;
    int level=practice_level(i);
    switch(k){
    case 8:return practice_live();
    case 9:return level;
    case 10:return total(&g,i);
    case 11:return floor_xp[level-1];
    case 12:return level==LEVELS?0:floor_xp[level];
    case 13:return 5|(level>=2?2:0)|(level>=3?8:0);
    case 14:return r->leaps;
    case 15:return r->doubles;
    case 16:return r->sweeps;
    case 17:return r->dives;
    case 18:return work(r);
    case 19:return life(&g,i)+r->contact_xp;
    case 20:return r->latest_xp;
    case 21:{
        int64_t age=(int64_t)(g.tick-r->award_tick)*3+g.substep-r->award_substep;
        return !r->latest_xp || age>MAX_TICK ? MAX_TICK : (int)age;
    }
    case 22:return r->latest_skill;
    case 23:return g.practice==2;
    case 24:return r->contact_xp;
    case 25:return life(&g,i);
    case 30:return g.move[i].facing_x;
    case 31:return g.move[i].facing_z;
    default:return 0;
    }
}
