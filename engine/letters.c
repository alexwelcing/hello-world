// One marked envelope at a time. Progress is evidence of the underlying
// action, never a click on a line of dialogue or a renderer timer.
#include "trail.h"
#include <string.h>
typedef struct {uint16_t kind,county,farm,item,amount;} Task;
typedef struct {int length; Task steps[7][2];} Letter;
typedef struct {int county,farm; Task stops[4];} Round;
#include "letters.inc"
static_assert(sizeof rounds/sizeof rounds[0]==MAIN_COUNT);
static_assert(sizeof letters/sizeof letters[0]==LETTER_COUNT);

static int number(const Post *p){
    return p->track==1&&p->done[0]<MAIN_COUNT?p->done[0]:
           p->track==2&&p->done[1]<SIDE_COUNT?MAIN_COUNT+p->done[1]:-1;
}
// Prefer the current route. Once it is done, pick up the oldest
// unfinished thread. Closing a main letter never deletes a side story.
static int local_route(const Post *p){
    if(p->track==3)return p->local;
    if(p->done[0]<MAIN_COUNT&&p->rounds[p->done[0]]<4)return p->done[0];
    for(int i=0;i<p->done[0];i++)if(p->rounds[i]<4)return i;
    return -1;
}
// A standing job can earn a stamp alongside the pinned letter. Each
// observes the same accepted trade. Neither can charge it a second time.
static int work_route(const Post *p){
    if(p->done[0]<MAIN_COUNT&&p->work[p->done[0]]<5)return p->done[0];
    for(int i=0;i<p->done[0];i++)if(p->work[i]<5)return i;
    return -1;
}
static const Task *active(int arm){
    if(g.post.track==3){
        int i=g.post.local;
        return arm||g.post.rounds[i]>=4?0:&rounds[i].stops[g.post.rounds[i]];
    }
    int n=number(&g.post);
    if(n<0)return 0;
    int step=g.post.step[g.post.track-1];
    if(step>=letters[n].length)return 0;
    const Task *t=&letters[n].steps[step][arm];
    return t->kind?t:0;
}
static int destination(const Task *t,int arm){
    // Rebuilding a whole page per motor would be costly on a two-way fork.
    // The survey is immutable. Cache only keys into the static letter table.
    static const Task *last[2];
    static int address[2];
    if(!t||!t->county)return 0;
    if(t!=last[arm]){
        address[arm]=garden_farm(t->county,t->farm);
        last[arm]=t;
    }
    return address[arm];
}
static void stamp(void){
    if(g.post.serial<MAX_TICK)++g.post.serial;
    g.events|=CHANGE|AWARD;
}
static void resolve(int arm){
    Post *p=&g.post;
    if(p->track==3){
        ++p->rounds[p->local];
        stamp();
        return;
    }
    int k=p->track-1;
    if(arm)p->choices[number(p)]|=1u<<p->step[k];
    ++p->step[k];
    stamp();
}
MailBefore mail_before(void){
    return (MailBefore){g.market.day,g.homes.address,g.walk.path.legs,g.progress.activity,
        g.progress.den_phase,g.progress.result,g.market.loaded};
}
int mail_intent(int intent){
    if(intent<OPEN_POST||intent>FILE_WORK)return 0;
    Post *p=&g.post;
    if(g.flags)return 1;
    if(intent==OPEN_POST){
        if(p->track||g.walk.site||g.progress.den_phase||g.progress.mode||g.progress.activity||
            bond_active()||(g.phase!=FREE&&g.phase!=SETTLED))return 1;
        if(!g.market.day)market_intent(MERCY_OPEN);
        if(!g.caravan.ready)return 1;
        p->track=1;p->start=g.market.day;
    }else if(!p->track)return 1;
    else if(intent==FILE_WORK){
        int job=work_route(p);
        if(job<0||p->work[job]!=4)return 1;
        ++p->work[job];
    }else if(intent==LOCAL_POST){
        if(p->track==2)return 1;
        if(p->track==3){p->track=1;p->local=0;}
        else{
            int n=local_route(p);
            if(n<0)return 1;
            p->local=n;p->track=3;
        }
    }else if(intent==OTHER_POST){
        if(p->track==3)return 1;
        if(p->track==1&&p->done[1]>=p->done[0]/2)return 1;
        p->track=3-p->track;
    }else if(intent==NEXT_POST){
        int n=number(p),k=p->track-1;
        if(n<0||p->step[k]!=letters[n].length)return 1;
        if(!k)p->start=g.market.day;
        ++p->done[k];
        p->step[k]=0;
        if(k&&p->done[1]>=p->done[0]/2)p->track=1;
    }else{
        int arm=intent-PARCEL_LEFT;
        const Task *t=active(arm);
        if(!t||t->kind!=DO_DROP||!g.homes.active||g.homes.address!=destination(t,arm)||
            gathering(g.walk.path.phase)||g.practice||g.progress.bag[t->item]<t->amount)return 1;
        // Materials left over after filling the pantry go straight to
        // the job. Record their use separately from inventory in storage.
        Homestead *f=g.homes.records+g.homes.active-1;
        int store=18-f->stock[t->item];
        if(store>t->amount)store=t->amount;
        g.progress.bag[t->item]-=t->amount;
        f->stock[t->item]+=store;
        if(store)consign_parcel(g.homes.active,g.progress.selected,t->item);
        p->delivered+=t->amount;p->used+=t->amount-store;
        if(f->gifts<MAX_TICK)++f->gifts;
        for(int i=0;i<2;i++)for(int who=0;who<2;who++)
            if(f->kin[i].trust[who]<60)++f->kin[i].trust[who];
        g.homes.serial=(g.homes.serial+1)&MAX_TICK;
        g.events|=ACCEPT;
        resolve(arm);
        return 1;
    }
    g.events|=ACCEPT;
    stamp();
    return 1;
}
static int matches(const Task *t,int arm,int input,MailBefore old){
    if(t->county&&(!g.homes.active||g.homes.address!=destination(t,arm)))return 0;
    int ok=g.events&ACCEPT;
    int h=ok&&input>=FIRST_HOUSEHOLD&&input<=LAST_HOUSEHOLD?input-FIRST_HOUSEHOLD:-1;
    int m=ok&&input>=FIRST_ORDER&&input<=LAST_ORDER?input-FIRST_ORDER:-1;
    int finished=old.activity&&!g.progress.activity&&(g.events&AWARD)?old.activity:0;
    int course=!old.result&&g.progress.result&&(g.events&RESOLVED)?g.progress.mode:0;
    switch(t->kind){
    case DO_VISIT:return g.homes.address!=old.site;
    case DO_GREET:return h>=0&&h%3==0;
    case DO_PIP:return h>=0&&h%6==0;
    case DO_BRIN:return h>=0&&h%6==3;
    case DO_GIVE:return h>=0&&h%3==1;
    case DO_BUY:return h>=0&&h%3==2;
    case DO_ORCHARD:return finished==PICK;
    case DO_SHOALS:return finished==LIGHT;
    case DO_WEAVE:return finished==WEAVE;
    case DO_DEN:return old.den!=IN_DEN&&g.progress.den_phase==IN_DEN;
    case DO_WALK:return g.homes.active&&g.homes.address!=old.site;
    case DO_TRAIL:return g.walk.path.legs>old.legs;
    case DO_TOGETHER:return ok&&input==TOGETHER;
    case DO_JUMP:return ok&&(input==MOVE_JUMP||input==MOVE_JUMP+4);
    case DO_SWEEP:return ok&&(input==MOVE_SWEEP||input==MOVE_SWEEP+4);
    case DO_PET:return ok&&!old.den&&!g.progress.mode&&(input==PET_PIP||input==PET_BRIN);
    case DO_REST:return finished==REST;
    case DO_PLAY:return finished==PLAY;
    case DO_BASKET:return course==BASKET;
    case DO_CROSSING:return course==CROSSING;
    case DO_WINBASKET:return course==BASKET&&g.progress.result==1;
    case DO_WINCROSSING:return course==CROSSING&&g.progress.result==1;
    case DO_MEAL:case DO_PUMP:case DO_LAMP:return m>=0&&m%5==2&&m/10==t->kind-DO_MEAL;
    case DO_HAUL:return m>=0&&m%5==3&&old.loaded;
    case DO_PERFECT:return course==BASKET&&garden_get(CATCH_COUNT)==3;
    case DO_TEACH:case DO_BOUT:{
        int bid=t->kind==DO_TEACH?TEACH:BOUT;
        return ok&&(input==PIP_BID+bid-1||input==BRIN_BID+bid-1);
    }
    case DO_SALE:return ok&&input>=FIRST_FARM_ORDER+4&&input<=LAST_FARM_ORDER;
    case DO_EXCHANGE:return ok&&input>=FIRST_FARM_ORDER&&input<FIRST_FARM_ORDER+4;
    case DO_FEED:return finished==FEED;
    case DO_DAWN:return g.market.day>old.day;
    default:return 0;
    }
}
void mail_observe(int input,MailBefore old){
    if(!g.post.track||(input>=OPEN_POST&&input<=FILE_WORK))return;
    if(!(g.events&(ACCEPT|CHANGE|AWARD|RESOLVED))&&old.legs==g.walk.path.legs)return;
    int job=work_route(&g.post);
    if(job>=0&&g.post.work[job]<4){
        Task work={.kind=shifts[job][g.post.work[job]]};
        if(matches(&work,0,input,old)){
            ++g.post.work[job];
            stamp();
        }
    }
    for(int i=0;i<2;i++){
        const Task *t=active(i);
        if(t&&matches(t,i,input,old)){resolve(i);return;}
    }
}
int mail_valid(const Post *p){
    if(!p->track){
        static const Post empty;
        return memcmp(p,&empty,sizeof empty)==0;
    }
    if((unsigned)p->track>3||p->start<1||p->aid<0||
       (unsigned)p->local>=MAIN_COUNT||p->local>p->done[0]||
       (p->track!=3&&p->local)||(unsigned)p->done[0]>MAIN_COUNT||
       (unsigned)p->done[1]>(unsigned)p->done[0]/2||
       (p->track==2&&p->done[1]>=p->done[0]/2)||
       (unsigned)p->serial>MAX_TICK||!p->serial||p->used<0||p->used>p->delivered)return 0;
    int parcels=0,minimum=1+p->done[0]+p->done[1];
    for(int k=0;k<2;k++){
        int count=k?SIDE_COUNT:MAIN_COUNT;
        if(p->done[k]==count&&p->step[k])return 0;
        for(int i=0;i<count;i++){
            int n=i+(k?MAIN_COUNT:0),mask=0;
            const Letter *l=letters+n;
            int seen=i<p->done[k]?l->length:i==p->done[k]?p->step[k]:0;
            if((unsigned)seen>(unsigned)l->length)return 0;
            minimum+=seen;
            for(int j=0;j<seen;j++){
                if(l->steps[j][1].kind)mask|=1<<j;
                parcels+=l->steps[j][(p->choices[n]>>j)&1].amount;
            }
            if(p->choices[n]&~mask)return 0;
        }
    }
    for(int i=0;i<MAIN_COUNT;i++){
        if(p->rounds[i]>4||(i>p->done[0]&&p->rounds[i]))return 0;
        for(int j=0;j<p->rounds[i];j++)parcels+=rounds[i].stops[j].amount;
        if(p->work[i]>5||(i>p->done[0]&&p->work[i]))return 0;
        minimum+=p->rounds[i]+p->work[i];
    }
    return parcels==p->delivered&&p->serial>=minimum;
}
int mail_get(int field){
    const Post *p=&g.post;
    if(!p->track)return 0;
    int n=number(p);
    switch(field){
    case POST_TRACK:return p->track;
    case MAIN_DONE:case SIDE_DONE:return p->done[field-MAIN_DONE];
    case MAIN_STEP:case SIDE_STEP:return p->step[field-MAIN_STEP];
    case POST_SERIAL:return p->serial;
    case POST_BITS:return n<0?0:p->choices[n];
    case POST_LEFT:case POST_RIGHT:return destination(active(field-POST_LEFT),field-POST_LEFT);
    case POST_DELIVERED:return p->delivered;
    case POST_USED:return p->used;
    case POST_START:return p->start;
    case POST_LOCAL:return local_route(p)+1;
    case POST_LOCAL_STEP:{int i=local_route(p);return i<0?0:p->rounds[i];}
    case POST_AID:return p->aid;
    case POST_JOB:return work_route(p)+1;
    case POST_WORK:{int i=work_route(p);return i<0?0:p->work[i];}
    case POST_ECHOES:{
        // Exactly one fork per main letter. An entire chapter must have
        // closed before the keeper of its book can write back.
        int bits=0;
        for(int i=0;i<p->done[0]/10;i++)if(p->choices[echoes[i]])bits|=1<<i;
        return bits;
    }
    default:return 0;
    }
}
uint32_t mail_record(void){
    const Post *p=&g.post;
    if(!p->track)return 0;
    return (p->serial*7919u+p->track*127u+p->done[0]*97u+p->done[1]*173u+
        p->step[0]*223u+p->step[1]*23u+p->delivered*41u+p->used*17u+p->aid*19u+p->local*109u+mail_get(POST_BITS))&0xfffffu;
}

// The independent wagon serves one household per dawn. It carries at
// most one spare lot, only after Ada's ordinary draw. No duplicating
// stock or taking the last several meals from a family in distress.
void mail_relief(int shortfall){
    Post *p=&g.post;
    if(!p->track||shortfall<=0||!g.homes.ready||g.market.pantry>=18)return;
    for(int q=0;q<MAIN_COUNT;q++){
        int n=(g.market.day+q)%MAIN_COUNT;
        if(p->rounds[n]!=4)continue;
        const Round *r=rounds+n;
        int site=garden_farm(r->county,r->farm);
        for(int j=0;j<g.atlas.count;j++){
            Homestead *f=g.homes.records+j;
            if(!f->visits||f->stock[0]<7||f->kin[0].hunger>=500||f->kin[1].hunger>=500||
                garden_address(j)!=site)continue;
            --f->stock[0];consign_debit((int)(f-g.homes.records)+1,0,-1);
            ++g.market.pantry;
            ++p->aid;
            if(g.homes.active==j+1)g.homes.serial=(g.homes.serial+1)&MAX_TICK;
            return;
        }
    }
}
