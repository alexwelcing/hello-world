// A bid has two owners. One animal chooses what to offer, the other
// evaluates it independently. Resolve exactly once, after the invitation.
#include "internal.h"

enum Stage { APART, IDLING, ARRIVE, INVITE, APPROACHING, DOING, REFUSED, SETTLE, DEPART };
enum Reply { WAITING, YES, NO, QUARREL, MENDED };
enum Reason { WILLING, WORN_OUT, FULL, UNEASY, TOO_SOON, PRESSURED, RETURN_FAVOR, RIVAL, NEED_FOOD };
enum Paths { PROVIDER=1, PLAYMATE=2, TUTOR=4, RIVALS=8, SHELTER=16, TRAVELLERS=32, PARTNERS=64, PEACEMAKER=128 };
static Bond *side(int i) { return &g.residents[i].bond; }
static int clamp(int n,int max) { return n<0?0:n>max?max:n; }
static int low(int a,int b) { return a<b?a:b; }
static int mutual(int path) { return (side(0)->paths & side(1)->paths & path)!=0; }
static int delay(const Bond *b) {
    static const int ticks[]={0,48,56,74,54,68,58,56,56,46};
    static const int lengths[]={0,134,40,18,16,0,30,20,40};
    return b->phase==DOING?ticks[b->kind]:lengths[b->phase];
}
int bond_active(void) { return side(0)->phase!=APART; }
static int ready(void) {
    const Bond *a=side(0),*b=side(1);
    return low(a->trust,b->trust)>=50 && low(a->delight,b->delight)>=35 &&
           a->strain<35 && b->strain<35 && a->offers && b->offers && (a->taught || b->taught);
}
static int allowed(void) {
    int mask=0x1ff;
    if (!g.progress.bag[0]) mask&=~1;
    if (!ready()) mask&=~(1<<(IN_STEP-1));
    if (!side(0)->strain && !side(1)->strain) mask&=~(1<<(REPAIR-1));
    return mask;
}
static float mirror(const Bond *b,int j) {
    switch(j) {
    case 0:return b->trust/100.f;
    case 1:return b->strain/100.f;
    case 2:return low(b->episodes,100)/100.f;
    case 3:return (float)b->owed;
    case 4:return b->delight/100.f;
    default:return (float)(b->last/20);
    }
}
static void publish(int i) {
    for(int j=0;j<6;++j) g.residents[i].relationships[6].values[j]=mirror(side(i),j);
}
static void stage(int value) {
    for(int i=0;i<2;++i) {
        Bond *b=side(i);
        b->phase=value;
        b->elapsed=0;
        if(value<=ARRIVE || value==DEPART)
            b->kind=b->actor=b->outcome=b->winner=b->reason=b->pending=0;
    }
    g.events|=CHANGE;
}
static int bid_kind(int code) { return code%10+1; }
static int legal(int code) {
    return code==THEY_CHOOSE || (code>=PIP_BID && code<BRIN_BID+9 && code!=79 &&
            (allowed() & (1<<(bid_kind(code)-1))));
}
static int sport(int k) { return k==CHASE || k==BOUT || k==IN_STEP || k==TEACH; }
static int repeat(int k) { return (side(0)->book[0][0]&15)==k?side(0)->repeat:0; }

// Lifetime roles survive the short memory window. A role is a preference,
// never an order. Relative investment can change it even after all eight
// material milestones are earned. Ties use fixed bid order.
static int inclination(const Bond *b) {
    int role=0,best=1;
    const int work[]={0,b->gifts,b->games/2,b->rests/2,0,b->taught,b->wins,b->tandems/2,b->repairs};
    for(int k=SHARE;k<=REPAIR;++k) {
        if(work[k]>best) {role=k;best=work[k];}
    }
    return role;
}

// Utility policy, never samples an OS clock or the reed experiment RNG.
// Reciprocal gifts, tiredness and remembered losses can reverse initiative.
static int choose(void) {
    int best=-10000,choice=0,mask=allowed();
    for(int i=0;i<2;++i) {
        const Resident *r=&g.residents[i],*p=&g.residents[1-i];
        const Bond *a=side(i),*b=side(1-i);
        int high=a->strain+b->strain,habit=inclination(a);
        int values[]={0, p->hunger/10+62*a->owed-22-(p->hunger<130?120:0),
            15+r->temperament/25+a->delight/4,
            (r->fatigue+p->fatigue)/16, 15+b->strain/2+b->trust/3,
            24+9*(practice_level(i)-practice_level(1-i))+b->respect/3,
            r->temperament/20+a->respect/4+low(b->wins-a->wins,3)*6,
            48+a->delight/4, 15+high*2, high>85?250:high};
        for(int k=SHARE;k<=SPACE;++k) {
            if(!(mask & (1<<(k-1)))) continue;
            // Each option has its own deterministic stream. The assessment
            // changes with experience, never with renderer timing.
            int score=values[k]+(a->turn==i?18:0)+(int)(garden_draw(100+i*10+k,a->episodes)%37)-18;
            if(k==habit)score+=17;
            if(k==SPACE && r->hunger>=760 && !g.progress.bag[0])score+=210;
            if(k==NESTLE && r->fatigue>665)score+=100;
            if(k==BOUT && b->wins>a->wins)score+=19;
            if(k==TEACH && a->lessons>b->lessons && b->respect>=35)score+=12;
            if(sport(k))score-=(r->fatigue+p->fatigue)/30+high;
            if(k==SHARE && (g.progress.bag[0]<=1 || a->gifts>b->gifts+1))score-=80;
            for(int j=0;j<4;++j) if((a->book[j][0]&15)==k)score-=70/(j+1);
            if(score>best){best=score;choice=PIP_BID+10*i+k-1;}
        }
    }
    return choice;
}
static void begin(int code) {
    if(code==THEY_CHOOSE)code=choose();
    stage(INVITE);
    for(int i=0;i<2;++i) {
        Bond *b=side(i);
        b->kind=bid_kind(code);
        b->actor=code>=BRIN_BID;
        b->pending=0;
    }
}
int bond_intent(int intent) {
    if(!bond_active()) {
        if(intent!=TOGETHER)return 0;
        if(g.flags || g.walk.site || g.progress.mode || g.progress.den_phase ||
           g.progress.activity || (g.phase!=FREE && g.phase!=SETTLED) || practice_live())return 1;
        progress_begin();
        for(int i=0;i<2;++i) {
            Bond *b=side(i);
            if(!b->episodes && !b->trust) {
                b->trust=i?24:34; b->respect=i?24:15; b->delight=i?16:28;
                publish(i);
            }
        }
        stage(ARRIVE);
    } else {
        Bond *b=side(0);
        if(b->phase==DEPART)return 1;
        if(intent==PART) {
            if(b->phase==IDLING) stage(DEPART);
            else side(0)->pending=side(1)->pending=PART;
        } else if(!b->pending && legal(intent)) {
            if(b->phase==IDLING)begin(intent);
            else if(b->phase==ARRIVE || b->phase==SETTLE)side(0)->pending=side(1)->pending=intent;
            else return 1;
        } else return 1;
    }
    g.events|=ACCEPT;
    return 1;
}
static void decide(void) {
    int i=side(0)->actor,k=side(0)->kind,n=repeat(k);
    const Bond *a=side(i),*b=side(1-i);
    const Resident *p=&g.residents[1-i],*r=&g.residents[i];
    int why=WILLING,result=YES,winner=0;
    if(k==SPACE) {
        if(p->hunger>=700 || r->hunger>=700)why=NEED_FOOD;
    }
    else if(k==REPAIR) {
        if(b->strain>=60) { result=NO;why=UNEASY; }
        else result=MENDED;
    } else if((sport(k)||k==COMFORT) && (b->strain>=35 || (k==COMFORT && b->trust<31))) {
        why=UNEASY;result=NO;
    } else if((sport(k)||k==COMFORT) && n>=2) { why=PRESSURED; result=QUARREL; }
    else if(k==SHARE && p->hunger<115) { why=FULL; result=NO; }
    else if(sport(k) && p->fatigue>=720) { why=WORN_OUT; result=NO; }
    else if(sport(k) && p->hunger>=900) { why=NEED_FOOD; result=NO; }
    else if(k==TEACH && b->respect<20 && practice_level(i)<=practice_level(1-i)) { why=TOO_SOON;result=NO; }
    else if(k==BOUT && (b->strain>=18 || (n && b->trust<45))) { why=PRESSURED; result=QUARREL; }
    else if(k==BOUT) {
        int v=110*(practice_level(i)-practice_level(1-i))+(p->fatigue-r->fatigue)/2+
            (r->temperament-p->temperament)/6+(b->wins>a->wins?60:0);
        winner=(v>0?i:1-i)+1;why=RIVAL;
    } else if(k==SHARE && a->owed)why=RETURN_FAVOR;
    for(int j=0;j<2;++j) {
        Bond *s=side(j);
        s->outcome=result;s->reason=why;s->winner=winner;
    }
    stage(result==NO || result==QUARREL ? REFUSED : APPROACHING);
}

static int change(int32_t *p,int delta) {
    int old=*p;
    *p=clamp(old+delta,100);
    return *p-old+64;
}
static void train(int i,int skill) {
    int32_t *v=g.progress.stats[i]+skill;
    if(*v<999)++*v;
}
static int earned(const Bond *b) {
    return (b->gifts>=3?PROVIDER:0) | (b->games>=3?PLAYMATE:0) |
           (b->taught>=2?TUTOR:0) | (b->wins>=2?RIVALS:0) |
           (b->rests>=4?SHELTER:0) | (b->trips>=5?TRAVELLERS:0) |
           (b->tandems>=3?PARTNERS:0) | (b->repairs>=2?PEACEMAKER:0);
}

static void remember(int k,int actor,int result,int reason,int winner) {
    int n=repeat(k),den=1+low(3,n),event=k+16*actor+32*result+256*reason+4096*winner;
    int rivals=mutual(RIVALS), teacher=side(actor)->paths&TUTOR;
    int fed=side(actor)->paths&PROVIDER,peace=side(actor)->paths&PEACEMAKER;
    if(k==SHARE && result==YES)--g.progress.bag[0];
    for(int i=0;i<2;++i) {
        Bond *b=side(i);
        Resident *r=&g.residents[i];
        int lead=i==actor,t=0,d=0,h=0,s=0;
        if(lead && k<=SPACE)++b->offers;
        if(result==NO || result==QUARREL) {
            int hard=result==QUARREL;
            s=hard?(lead?12:25):(lead?2:6);
            t=hard?(lead?-3:-9):(lead?0:-1);
            d=hard?-8:-1;
        } else switch(k) {
        case SHARE:
            if(lead) { ++b->gifts; b->owed=0; }
            else { b->owed=1; r->hunger=clamp(r->hunger-(fed?570:400),1000); }
            t=lead?4:14;d=lead?5:8;h=lead?1:5;s=-5;
            break;
        case CHASE:
            ++b->games; d=r->temperament>500?17:12;t=6;h=5;
            r->fatigue=clamp(r->fatigue+125,1000);
            if(!n && (b->paths&PLAYMATE))train(i,AGILITY);
            break;
        case NESTLE:
            ++b->rests; t=r->temperament>500?7:11;d=3;s=-10;
            r->fatigue=clamp(r->fatigue-((b->paths&SHELTER)?590:380),1000);
            break;
        case COMFORT: t=lead?6:12;d=6;s=-15; break;
        case TEACH:
            if(lead)++b->taught;
            else {
                ++b->lessons;
                if(!n) {train(i,AGILITY);if(teacher)train(i,STAMINA);}
            }
            h=lead?7:14; t=6;d=6;
            r->fatigue=clamp(r->fatigue+90,1000);
            break;
        case BOUT:
            if(i+1==winner) {++b->wins;d=15;h=4;}
            else {s=rivals?2:12;h=14;d=rivals?9:2;}
            if(!n && (rivals || i+1==winner))train(i,STAMINA);
            t=rivals?6:2;
            r->fatigue=clamp(r->fatigue+(winner==i+1?205:100),1000);
            break;
        case IN_STEP:
            ++b->tandems; t=9;d=12;h=8;
            if(!n)train(i,AGILITY);
            r->fatigue=clamp(r->fatigue+190,1000);
            break;
        case REPAIR: if(lead)++b->repairs; s=peace?-50:-32;t=lead?4:8;d=3;break;
        case SPACE: s=-26;t=b->strain>0?3:0;break;
        case ON_TRAIL: ++b->trips; t=6;h=5;d=4;s=-4;break;
        case DEN_HOME: t=14;d=9;s=-12;break;
        case RITUAL: d=12;t=4;s=-7;break;
        case COURSE_WIN: h=13;d=10;t=7;break;
        case COURSE_LOSS: s=b->trust>=55?-3:6;h=2;break;
        case LEARN_REED: h=lead?12:18;t=10;d=5;break;
        }
        if(t>0)t/=den;
        if(d>0)d/=den;
        if(h>0)h/=den;
        ++b->episodes;
        b->turn=1-actor;
        b->repeat=low(4,n+1);
        b->last=g.tick;
        for(int j=7;j>0;--j)for(int l=0;l<5;++l)b->book[j][l]=b->book[j-1][l];
        int32_t *page=b->book[0];
        page[0]=event;page[1]=g.tick;page[2]=g.visit;
        page[3]=change(&b->trust,t) | change(&b->delight,d)<<7 |
            change(&b->respect,h)<<14 | change(&b->strain,s)<<21;
        page[4]=earned(b)&~b->paths;
        b->paths|=page[4];
        publish(i);
    }
    g.events|=AWARD|CHANGE;
}
void bond_journey(int kind,int i) {
    if(side(0)->trust || side(0)->episodes)remember(kind,i,YES,WILLING,0);
}
void bond_tick(void) {
    Bond *b=side(0);
    for(int i=0;i<2;++i) {
        ++side(i)->elapsed;
        // Wild forage is eaten where it grows. No inventory transfer.
        if(b->phase==DOING && b->kind==SPACE && b->reason==NEED_FOOD && g.tick%2==0) {
            Resident *r=&g.residents[i];
            if(r->hunger>305)r->hunger-=23;
        }
        if(g.tick%10==0) {
            Resident *r=&g.residents[i];
            r->hunger=clamp(r->hunger+3,1000);
            r->fatigue=clamp(r->fatigue-1,1000);
        }
    }
    if(b->elapsed<delay(b))return;
    switch(b->phase) {
    case ARRIVE: case SETTLE: {
        int next=b->pending;
        if(next==PART)stage(DEPART);
        else if(legal(next))begin(next);
        else stage(IDLING);
        break;
    }
    case IDLING: begin(THEY_CHOOSE); break;
    case INVITE: decide(); break;
    case APPROACHING: stage(DOING); break;
    case DOING: case REFUSED:
        remember(b->kind,b->actor,b->outcome,b->reason,b->winner);
        stage(SETTLE);
        break;
    case DEPART: stage(APART); break;
    }
}
int bond_record(void) {
    const Bond *b=side(0);
    return b->phase | (b->kind<<4) | (b->actor<<8) | (b->outcome<<9) | (b->reason<<12) |
           (b->winner<<16) | (!!b->pending<<18);
}

// Coordinates are in millimetres relative to the same terrain as the banks.
// Preserve the home motor state through a round trip, including mid-save.
static int mix(int a,int b,int t) { return a+(b-a)*t/1000; }
static int ease(int t) { return t*t/1000*(3000-2*t)/1000; }
static int arc(int t,int from,int to,int height) {
    int u=clamp((t-from)*1000/(to-from),1000);
    return u*(1000-u)/250*height/1000;
}
static int pose(int i,int k) {
    const Bond *b=side(i);
    const Resident *r=&g.residents[i];
    int sign=i?1:-1,phase=b->phase,kind=b->kind,lead=b->actor==i;
    int t=phase?b->elapsed*1000/delay(b):0,u=ease(t);
    int x=-2120+sign*750,z=100,y=0,yaw=-sign*250,walk=0;
    if(phase==ARRIVE || phase==DEPART) {
        int f=phase==ARRIVE?t:1000-t;
        x=mix(r->x,x,ease(f));z=mix(r->z,z,ease(f));
        int cross=phase==ARRIVE?-1570:1570;
        if(i)y=arc(f,65,930,940);
        yaw=mix(0,-sign*250,ease(f))+cross*arc(f,0,1000,1000)/1000;
        walk=arc(f,0,1000,1000);
    } else if(phase==INVITE)yaw=mix(yaw,-sign*1050,u);
    else if(phase==APPROACHING || phase==DOING || phase==REFUSED || phase==SETTLE) {
        int back=b->outcome==NO || b->outcome==QUARREL;
        int close=kind==NESTLE, jump=kind==TEACH || kind==IN_STEP;
        int span=back || kind==SPACE?1010:close?400:jump?650:kind==BOUT || kind==CHASE?975:810;
        int face=back || kind==SPACE?350:close?-80:jump?-250:-1530;
        int f=phase==DOING?1000:phase==SETTLE?1000-u:u;
        x+=sign*(span-750)*f/1000;
        yaw=mix(phase==SETTLE?yaw:-sign*1050,sign*face,f);
        if(phase!=DOING)walk=arc(t,0,1000,600);
        else if(kind==TEACH)y=lead?arc(t,80,480,600):arc(t,500,900,450);
        else if(kind==IN_STEP)y=arc(t,220,820,780);
        else if(kind==BOUT) {
            x-=sign*arc(t,160,800,200);
            y=arc(t,150,472,170)+arc(t,486,840,b->winner==i+1?55:165);
        } else if(kind==CHASE) {
            // Circle the same patch, leaving a short head start for the
            // animal that bowed first. Each half-wave is a corrected arc
            // with exact endpoints. No libm dependencies in the motor.
            int start=lead?204:270,finish=start+640;
            int turn=ease(clamp((t-start)*1000/640,1000));
            int east=arc((turn+250)%500,0,500,1000),south=arc(turn%500,0,500,1000);
            east=east*(775+225*east/1000)/1000;
            south=south*(775+225*south/1000)/1000;
            int dir=lead?1:-1;
            x=-2120+sign*(turn>=250 && turn<750?-975:975)*east/1000;
            z+=dir*(turn>=500?-840:840)*south/1000;
            // Face the tangent through the sprint and turn back to the
            // partner during the last decelerating strides.
            walk=clamp(arc(t,start-75,finish+75,1600),1000);
            int facing=arc(t,start-110,finish+95,1900);
            yaw=mix(yaw,lead?0:-sign*3142,clamp(facing,1000))-sign*dir*6283*turn/1000;
            yaw=(yaw+15708)%6283-3142;
            y=arc(t,start+65,start+272,227)+arc(t,start+410,start+578,133);
        }
    }
    return k==0?x:k==1?z:k==2?y:k==3?yaw:walk;
}

int bond_get(int field) {
    const Bond *b=side(0);
    switch(field) {
    case TOGETHER_ACTIVE:return bond_active();
    case BOND_PHASE:return b->phase?b->phase-1:0;
    case BOND_AGE:return b->elapsed;
    case BOND_DURATION:return delay(b);
    case BID:return b->kind;
    case LEADER:return b->actor;
    case REPLY:return b->outcome;
    case HAS_BONDS:return !!(b->episodes || b->trust);
    case REPLY_REASON:return b->reason;
    case QUEUED_BID:return b->pending;
    case BIDS_ALLOWED:return allowed();
    case BOUT_WINNER:return b->winner;
    case PIP_PREFERENCE:case BRIN_PREFERENCE:return inclination(side(field==BRIN_PREFERENCE));
    case BOND_BONUS:return (mutual(PARTNERS)?4:0)+(mutual(TRAVELLERS)?2:0);
    }
    if(field<BOND_PIP || field>=BOND_END)return 0;
    int i=field>=BOND_BRIN,k=(field-BOND_PIP)%64;
    b=side(i);
    if(k<5)return pose(i,k);
    if(k>=24)return b->book[(k-24)/5][(k-24)%5];
    switch(k) {
    case 5:return b->trust;
    case 6:return b->delight;
    case 7:return b->respect;
    case 8:return b->strain;
    case 9:return b->episodes;
    case 10:return b->offers;
    case 11:return b->gifts;
    case 12:return b->wins;
    case 13:return b->lessons;
    case 14:return b->repairs;
    case 15:return b->tandems;
    case 16:return b->paths;
    case 17:return b->owed;
    case 18:return b->repeat;
    case 19:return b->trips;
    case 20:return b->games;
    case 21:return b->rests;
    case 22:return b->taught;
    default:return b->turn;
    }
}

// The adapter and the six keeper slots remain opaque. Only an initialized
// companion record must exactly mirror this policy's directional values.
int bond_resident_valid(const Resident *r) {
    const Bond *b=&r->bond;
    #define NONNEG(name) if ((unsigned)b->name>MAX_TICK)return 0;
    BOND_FIELDS(NONNEG)
    #undef NONNEG
    if(!b->episodes && !b->trust) {
        #define EMPTY(name) if(b->name)return 0;
        BOND_FIELDS(EMPTY)
        #undef EMPTY
        return 1;
    }
    if(b->trust>100 || b->delight>100 || b->respect>100 || b->strain>100 ||
       b->owed>1 || b->actor>1 || b->turn>1 || b->repeat>4 || b->phase>DEPART ||
       b->kind>SPACE || b->winner>2 || b->outcome>MENDED || b->reason>NEED_FOOD ||
       b->offers>b->episodes || b->gifts>b->offers || b->wins>b->episodes ||
       b->lessons>b->episodes || b->taught>b->offers || b->games>b->episodes ||
       b->trips>b->episodes || b->rests>b->episodes || b->repairs>b->offers ||
       b->tandems>b->episodes || b->paths!=earned(b) || !!b->episodes!=!!b->repeat ||
       b->last!=b->book[0][1])return 0;
    for(int j=0;j<6;++j)if(r->relationships[6].values[j]!=mirror(b,j))return 0;
    if((b->phase==APART?b->elapsed!=0:b->elapsed>=delay(b)) ||
       (b->pending && (b->pending<PART || b->pending==79 || b->pending>THEY_CHOOSE ||
        b->phase<ARRIVE || b->phase==DEPART ||
        (b->pending!=PART && b->phase!=SETTLE && b->phase!=ARRIVE))))return 0;
    if(b->phase>=INVITE && b->phase<=SETTLE) {
        if(!b->kind || ((b->phase==INVITE)!=(!b->outcome)) ||
           (b->phase==REFUSED && b->outcome!=NO && b->outcome!=QUARREL) ||
           ((b->phase==DOING || b->phase==APPROACHING) && b->outcome!=YES && b->outcome!=MENDED) ||
           (b->outcome==MENDED && b->kind!=REPAIR) ||
           (!!b->winner!=(b->kind==BOUT && b->outcome==YES)))return 0;
    } else if(b->kind || b->actor || b->winner || b->outcome || b->reason)return 0;
    for(int j=0;j<8;++j) {
        const int32_t *p=b->book[j];
        if(j>=b->episodes) {
            for(int l=0;l<5;++l)if(p[l])return 0;
            continue;
        }
        int kind=p[0]&15,result=p[0]>>5&7;
        if((kind>SPACE && (result!=YES || p[0]>>8)) ||
           ((kind==BOUT && result==YES)!=!!(p[0]>>12)) || (result==MENDED && kind!=REPAIR))return 0;
        if(!kind || result<YES || result>MENDED || (p[0]>>8&15)>NEED_FOOD || p[0]>>12>2 ||
           !p[1] || (j && p[1]>=b->book[j-1][1]) || p[2]<1 || p[2]>2 || p[3]>>28 ||
           (p[4]&~b->paths))return 0;
        for(int l=0;l<4;++l)if((p[3]>>(7*l)&127)>96)return 0;
    }
    return 1;
}
int bond_valid(const Garden *s) {
    const Bond *a=&s->residents[0].bond,*b=&s->residents[1].bond;
    if(!!(a->trust || a->episodes)!=!!(b->trust || b->episodes))return 0;
    if(!a->trust && !a->episodes)return 1;
    if(!s->progress.version || s->flags || a->episodes>s->tick || a->last>s->tick ||
       (a->phase && (s->progress.mode || s->walk.site || s->progress.activity || s->progress.den_phase ||
        (s->phase!=FREE && s->phase!=SETTLED))) ||
       (a->phase>=INVITE && a->phase<=DOING && a->kind==SHARE && !s->progress.bag[0]))return 0;
    if(a->phase==SETTLE && (a->book[0][0]!=a->kind+16*a->actor+32*a->outcome+256*a->reason+4096*a->winner ||
       s->tick-a->last!=a->elapsed))return 0;
    if(a->offers+b->offers>a->episodes || a->wins+b->wins>a->episodes ||
       a->episodes!=b->episodes || a->repeat!=b->repeat || a->tandems!=b->tandems ||
       a->trips!=b->trips || a->taught!=b->lessons || a->lessons!=b->taught ||
       a->games!=b->games || a->rests!=b->rests || a->turn!=b->turn ||
       a->phase!=b->phase || a->elapsed!=b->elapsed || a->kind!=b->kind ||
       a->actor!=b->actor || a->outcome!=b->outcome || a->reason!=b->reason ||
       a->winner!=b->winner || a->pending!=b->pending)return 0;
    for(int j=0;j<8;++j) {
        for(int k=0;k<3;++k)if(a->book[j][k]!=b->book[j][k])return 0;
        if(a->book[j][2]>s->visit)return 0;
    }
    return 1;
}
