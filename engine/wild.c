// Tracks open a local survey. A band belongs to its farm, not its drawing.
// The learned policy chooses an intention. Position, memory, timing and
// the same physical inventories as the family decide whether it succeeds.
#include "trail.h"
#include "wild_policy.h"
#include <string.h>
typedef struct {int id,model,attack,speed,reach,power,wind,cool,nerve,appetite,habitat,weight;} WildCard;
#include "wild_cards.inc"
enum { IDLE, RUN, WIND, STRIKE, RECOVER, HURT, EAT, TEND, FLEE, DIG };
enum { ROAM, CHALLENGE, RAID, RETREAT, ACCOMPANY, BAIT };
enum { RUSH, POUNCE, STOMP, SPIT, HOOK, SHRIEK };
enum { EV_TRACKS=1, EV_OFFERED, EV_FED, EV_STOLEN, EV_BRACED, EV_CONTACT, EV_TURNED, EV_FRIEND, EV_SHOO, EV_DODGE, EV_EMPTY, EV_OUTRUN, EV_BINS };
static const int duration[]={11,14,6,6,7,9};
static int low(int a,int b){return a<b?a:b;}
static int high(int a,int b){return a>b?a:b;}
static int clip(int a,int l,int h){return low(h,high(a,l));}
static int abs_i(int v){return v<0?-v:v;}
static int span(int x,int z){
    int a=abs_i(x),b=abs_i(z);
    return high(a,b)+3*low(a,b)/8;
}
static int within(int x,int z,int r){
    return abs_i(x)<=r && abs_i(z)<=r && x*x+z*z<=r*r;
}
static int range(const Critter *b,const Walker *p){return span(p->x-b->x,p->z-b->z);}
static const WildCard *card(int id){
    int lo=0,hi=WILD_COUNT;
    while(lo<hi){
        int mid=(lo+hi)/2;
        if(wild_cards[mid].id<id)lo=mid+1;
        else hi=mid;
    }
    return lo<WILD_COUNT&&wild_cards[lo].id==id?wild_cards+lo:NULL;
}
static void show(Pack *p,int event,int i){
    p->event=event;p->actor=i;p->when=p->age;
}
static void change(Critter *b,int phase){
    b->phase=phase;b->age=0;b->vx=b->vz=0;
}
static void revise(void){g.wild.revision=(g.wild.revision+1)&MAX_TICK;g.events|=CHANGE;}
static void remember(const Pack *p){
    for(int i=0;i<p->count;i++){
        const Critter *b=p->b+i;
        uint8_t *m=g.wild.memory[p->slot-1][i];
        m[0]=b->id;m[1]=b->trust;m[2]=b->hunger;m[3]=b->fear;
    }
}
// Weighted sampling without replacement. Adding or reordering a shard
// never changes the occupants or individual pelts of an explored farm.
static int pick(const Pack *p,int n,int habitat,unsigned roll){
    int total=0,weights[WILD_COUNT];
    for(int j=0;j<WILD_COUNT;j++){
        const WildCard *c=wild_cards+j;
        int w=c->weight*(c->habitat==habitat?8:c->habitat==6?3:1);
        for(int k=0;k<n;k++){
            const WildCard *a=card(p->b[k].id);
            if(a==c)w=0;
            else if(a->model==c->model||a->attack==c->attack)w=(w+3)/4;
        }
        weights[j]=w;total+=w;
    }
    int v=(int)(roll%(unsigned)high(total,1));
    for(int j=0;j<WILD_COUNT;j++)if((v-=weights[j])<0)return wild_cards[j].id;
    return wild_cards[0].id;
}
static void arrive(int slot){
    Pack *p=&g.wild.pack;
    memset(p,0,sizeof *p);
    if(!slot)return;
    p->slot=slot;
    const Patch *a=g.atlas.records+slot-1;
    unsigned seed=seeded_draw((unsigned)g.seed,(unsigned)a->i,(unsigned)a->j);
    int habitat=garden_stead(a->i,a->j);
    uint8_t (*memory)[4]=g.wild.memory[slot-1];
    int n=0;
    while(n<WILD_LIMIT&&memory[n][0])++n;
    p->count=n?n:low(WILD_COUNT,3+(int)(seed%4));
    // First two flank the path. Subsequent bodies fan out by the gates.
    static const int xs[]={-1530,1510,-2520,2340,-3480,3470};
    static const int zs[]={5070,4990,8710,9180,10110,6660};
    for(int i=0;i<p->count;i++){
        Critter *b=p->b+i;
        uint8_t *m=memory[i];
        unsigned h=seeded_draw(seed,811,i);
        b->id=n?m[0]:pick(p,i,habitat,seeded_draw(seed,91,i));
        const WildCard *c=card(b->id);
        b->x=xs[i]+(int)(h%355)-177;b->z=zs[i]+(int)(h/389%371)-185;
        b->variant=(int)(seeded_draw(seed,564,i)%1000);
        b->trust=m[1];b->fear=n?m[3]:(100-c->nerve)/5;
        b->hunger=n?m[2]:c->appetite;
        b->tired=b->variant%16;b->cool=32+i*5;
        b->intent=ROAM;b->choose=i*2;
    }
    p->pressure=38;
    show(p,EV_TRACKS,0);remember(p);revise();
}
static int open_yard(void){
    return g.homes.active&&!gathering(g.walk.path.phase)&&!travelling(g.walk.path.phase)&&!g.yard.state;
}
int wild_intent(int intent){
    if((intent<WILD_TRACK||intent>WILD_GUARD)&&(intent<WILD_TARGET||intent>=WILD_TARGET+48))return 0;
    if(!open_yard())return 1;
    Pack *p=&g.wild.pack;
    if(intent==WILD_TRACK){
        if(g.wild.following)return 1;
        g.consign.ready=g.wild.ready=g.wild.following=1;
        if(!p->slot)arrive(g.homes.active);
        if(g.walk.path.phase==EXPLORE)g.walk.path.phase=STAY;
    }else if(intent==WILD_LEAVE){
        if(!g.wild.following)return 1;
        g.wild.following=0;p->order=p->wait=0;
    }else{
        if(!g.wild.following||!p->slot||p->slot!=g.homes.active)return 1;
        int code=intent-WILD_TARGET;
        int i=code<0?0:code%6,who=code<0?0:code/6%2,action=code<0?(intent==WILD_FEED?4:3):1+code/12;
        if(i>=p->count)return 1;
        Critter *b=p->b+i;
        if(action==4){
            if(!g.progress.bag[0]){show(p,EV_EMPTY,i);return 1;}
            if(p->food)return 1;
            --g.progress.bag[0];
            // Toss short of the animal. Whoever physically gets there
            // first eats, and the morsel is never reimbursed on departure.
            p->food=195;p->fx=b->x*3/4;p->fz=(b->z*3+7100)/4;
            show(p,EV_OFFERED,i);
            for(int j=0;j<p->count;j++)p->b[j].choose=0;
        }else{
            if(p->swing||p->cool||p->order||p->hit[who])return 1;
            p->order=action;p->aim=i;p->who=who;p->wait=102;
        }
    }
    g.events|=ACCEPT;
    revise();
    return 1;
}
// Use the farm pathfinder and its collision limits. A gesture supplies a
// target and a stance. It cannot move an actor through the other walker.
int wild_steer(int who,int *x,int *z){
    const Pack *p=&g.wild.pack;
    if(!g.wild.following||!p->count||!open_yard()||g.practice||g.walk.path.phase!=STAY)return 0;
    const Walker *a=g.walk.agent+who;
    if(a->z<=4200)return 0;
    if(p->hit[who]){
        *x=clip(a->x+p->pushx[who],-2700,2700);*z=clip(a->z+p->pushz[who],4710,10450);
    }else if(p->swing&&p->who==who){
        *x=a->x;*z=a->z;
    }else{
        int nearest=0,score=-20000;
        for(int i=0;i<p->count;i++){
            const Critter *b=p->b+i;
            int interest=(b->phase==WIND?3900:b->intent==RAID?2500:0)-range(b,a);
            if(who!=b->target)interest-=900;
            if(interest>score){nearest=i;score=interest;}
        }
        int order=p->order&&p->who==who;
        const Critter *b=p->b+(order?p->aim:nearest);
        int d=high(1,range(b,a)),gap=order?870:2130;
        if(!order&&p->food){*x=who?1570:-1540;*z=8230;}
        else if(!order&&b->phase==WIND&&p->who!=who&&d<2400){
            *x=a->x+(a->x>=b->x?1380:-1380);*z=a->z+440;
        }else{
            *x=b->x+(a->x-b->x)*gap/d;
            *z=b->z+(a->z-b->z)*gap/d;
        }
        *x=clip(*x,-2740,2740);*z=clip(*z,4880,10400);
    }
    return 1;
}
static void walk(Critter *b,int x,int z){
    int u=clip(b->x+x,-3950,3950),v=clip(b->z+z,4510,10790);
    if(abs_i(u)>2860&&v>7230&&v<8970)u=u<0?-2860:2860;
    b->vx=u-b->x;b->vz=v-b->z;b->x=u;b->z=v;
}
static void hurt(Critter *b,int force){
    b->fear=low(100,b->fear+force);
    b->trust=high(0,b->trust-force/2);
    b->cool=high(56,b->cool);b->choose=0;
    b->dig=0;change(b,HURT);
}
static void impact(Pack *p,int i,int who){
    Critter *b=p->b+i;
    const WildCard *c=card(b->id);
    if((b->struck&(1<<who))||p->hit[who])return;
    b->struck|=1<<who;
    if(p->swing&&p->move==3){
        const Walker *a=g.walk.agent+p->who,*t=g.walk.agent+who;
        if(within(a->x-t->x,a->z-t->z,2350)){
            hurt(b,32);show(p,EV_BRACED,i);
            if(who!=p->who)help_contact(p->who,0x50000000+p->slot*8+i,1,help_motive(p->who)>0);
            return;
        }
    }
    if((p->swing&&p->move==2&&p->who==who&&p->swing>5&&p->swing<13)||g.atlas.actor[who].y>510){
        show(p,EV_DODGE,i);return;
    }
    Resident *r=g.residents+who;
    r->fatigue=low(1000,r->fatigue+c->power*2);
    Walker *a=g.walk.agent+who;
    int d=high(1,range(b,a)),force=c->attack==HOOK?-1150:1040;
    p->hit[who]=12;
    p->pushx[who]=force*(a->x-b->x)/d;p->pushz[who]=force*(a->z-b->z)/d;
    if(c->attack==SHRIEK){
        for(int k=0;k<p->count;k++)if(k!=i&&within(p->b[k].x-b->x,p->b[k].z-b->z,c->reach)){
            p->b[k].fear=low(100,30+p->b[k].fear);p->b[k].choose=0;
        }
    }
    show(p,EV_CONTACT,i);
}
static void scare(Pack *p,int i,int who,int force){
    Critter *b=p->b+i;
    const Walker *a=g.walk.agent+who;
    int d=high(1,range(b,a));
    hurt(b,force);
    walk(b,(b->x-a->x)*320/d,(b->z-a->z)*320/d);
    p->threat=100;
    for(int j=0;j<p->count;j++)p->b[j].choose=0;
    show(p,EV_TURNED,i);
}
static void response(Pack *p){
    for(int i=0;i<2;i++)if(p->hit[i])--p->hit[i];
    if(p->cool)--p->cool;
    if(p->threat)--p->threat;
    if(p->swing){
        --p->swing;
        int vault=p->move==2;
        if((vault&&p->swing==5)||(p->move==1&&p->swing==10)){
            int hits=0;
            const Walker *a=g.walk.agent+p->who;
            for(int i=0;i<p->count;i++){
                Critter *b=p->b+i;
                if(!within(b->x-a->x,b->z-a->z,vault?2110:1730)||b->phase==HURT)continue;
                if(!vault&&p->aim!=i)continue;
                scare(p,i,p->who,vault?44:62);hits++;
            }
            if(hits)practice_reward(p->who,vault?3:2,low(3,hits));
            else show(p,EV_DODGE,p->aim);
        }
        return;
    }
    if(p->cool)return;
    if(!p->order){
        // No input needed for self-defence. Read a nearby tell and guard
        // when able. Hunters can still engage during the recovery window.
        for(int j=0;j<p->count;j++){
            Critter *b=p->b+j;
            if(b->phase!=WIND||card(b->id)->wind-b->age>4)continue;
            int who=b->target;
            if(p->hit[who]||range(b,g.walk.agent+who)>2620||g.residents[who].fatigue>780)continue;
            if((b->variant+p->age/20)%4)continue;
            p->who=who;p->aim=j;p->order=3;p->wait=14;break;
        }
        if(!p->order)return;
    }
    int who=p->who;
    if(!--p->wait){p->order=0;show(p,EV_OUTRUN,p->aim);return;}
    Critter *b=p->b+p->aim;
    Walker *a=g.walk.agent+who;
    int vault=p->order==2;
    if(p->hit[who]||a->z<4300||(p->order!=3&&range(b,a)>(vault?1820:1440)))return;
    p->move=vault&&practice_level(who)<3?1:p->order;
    p->swing=14;p->cool=p->move==2?46:31;p->order=0;p->wait=0;
    Resident *r=g.residents+who;
    r->fatigue=low(1000,r->fatigue+(p->move==2?21:9));
}
// A low prop can physically stop a charge. Its momentum goes into the
// same compound body that can later be picked up, overturned or climbed.
static int obstruct(int x,int z,int dx,int dz,int radius){
    Patch *a=g.atlas.records+g.homes.active-1;
    for(int k=0;k<PIECES;k++){
        Compound *o=a->piece+k;
        if(!(a->mask&(1<<(ITEMS+k)))||!within(x-o->x,z-o->z,radius+1220))continue;
        if(!compound_hit(o,x,z,radius,220,680))continue;
        int mass=high(1900,compound_mass(o->kind));
        o->vx=clip(o->vx+dx*23800/mass,-4800,4800);
        o->vz=clip(o->vz+dz*23800/mass,-4800,4800);
        o->wz=clip(o->wz-dx*2,-5000,5000);
        o->wx=clip(o->wx+dz*2,-5000,5000);
        return 1;
    }
    return 0;
}
static void missile(Pack *p,int i){
    Critter *b=p->b+i;
    b->sx+=b->dx;b->sz+=b->dz;--b->life;
    if(b->sz<4250||b->sz>11800||abs_i(b->sx)>5100||
       obstruct(b->sx,b->sz,b->dx/4,b->dz/4,130)){b->life=0;return;}
    for(int j=0;j<2;j++){
        const Walker *a=g.walk.agent+j;
        if(a->z>4200&&within(a->x-b->sx,a->z-b->sz,520)){
            b->life=0;impact(p,i,j);break;
        }
    }
}
static void launch(Critter *b,const WildCard *c){
    change(b,STRIKE);
    int kind=c->attack;
    int x=b->ax-b->x,z=b->az-b->z,d=high(1,span(x,z));
    if(kind==SPIT){
        b->life=16;b->sx=b->x;b->sz=b->z;
        b->dx=340*x/d;b->dz=340*z/d;
    }else if(kind<=POUNCE){
        int v=low(kind==RUSH?410:330,(d+100)/duration[kind]);
        b->dx=v*x/d;b->dz=v*z/d;
    }
    b->struck=0;
    b->cool=c->cool;
    b->tired=low(100,b->tired+13+c->power/2);
}
static void attack(Pack *p,int i,const WildCard *c){
    Critter *b=p->b+i;
    int kind=c->attack;
    if(kind<=POUNCE){
        walk(b,b->dx,b->dz);
        if(kind==RUSH&&obstruct(b->x,b->z,b->dx,b->dz,265)){
            change(b,RECOVER);return;
        }
    }
    for(int j=0;j<2&&kind!=SPIT;j++){
        const Walker *a=g.walk.agent+j;
        if(a->z<4200)continue;
        int x=a->x-b->x,z=a->z-b->z;
        if(kind==POUNCE&&b->age<11)continue;
        if(kind==HOOK&&(!within(x,z,c->reach)||!within(a->x-b->ax,a->z-b->az,860)))continue;
        int radius=kind==RUSH?785:kind==POUNCE?1180:c->reach;
        if(kind==STOMP)radius=radius*b->age/duration[kind];
        if(within(x,z,radius))impact(p,i,j);
        if(b->phase!=STRIKE)return;
    }
    if(b->age>=duration[kind])change(b,RECOVER);
}
static void decide(Pack *p,int i,const WildCard *c){
    Critter *b=p->b+i;
    int support=0,closest=99999;
    for(int j=0;j<p->count;j++)if(j!=i){
        Critter *a=p->b+j;
        if(a->fear<50&&within(a->x-b->x,a->z-b->z,3950))support+=25;
    }
    for(int j=0;j<2;j++){
        Walker *a=g.walk.agent+j;
        if(a->z<4250)continue;
        int d=range(b,a);
        if(d<closest){b->target=j;closest=d;}
    }
    const Homestead *f=g.homes.records+p->slot-1;
    int offer=p->food?high(1,100-span(b->x-p->fx,b->z-p->fz)/95):0;
    int features[]={b->hunger,b->fear,b->trust,high(0,100-closest/80),low(100,support),
        p->raided?0:clip((f->stock[0]-2)*19,0,100),offer,b->tired,p->threat,market_get(WEATHER)*50};
    int intent=wild_choose(c->model,features);
    // No one can reach through a door, a missing meal or an empty bin.
    if((intent==CHALLENGE||intent==ACCOMPANY)&&closest==99999)intent=ROAM;
    if((intent==BAIT&&!offer)||(intent==RAID&&!features[5]))intent=ROAM;
    b->intent=intent;
#ifdef WILD_CAPTURE
    wild_capture(i,c->model,features,b->intent);
#endif
    b->choose=7+b->variant%6;
}
static void travel(Pack *p,int i,int x,int z,int speed){
    Critter *b=p->b+i;
    int dx=x-b->x,dz=z-b->z;
    int d=high(1,span(dx,dz));
    speed=low(d,speed);
    int u=dx*speed/d,v=dz*speed/d;
    for(int j=0;j<p->count+4;j++){
        int ax,az,space;
        if(j<p->count){
            if(j==i)continue;
            ax=p->b[j].x;az=p->b[j].z;space=1340;
        }else if(j<p->count+2){
            Walker *other=g.walk.agent+(j-p->count);
            ax=other->x;az=other->z;space=1180;
        }else{
            Host *h=g.homes.live+(j-p->count-2);
            ax=h->x;az=h->z;space=1150;
        }
        int a=b->x-ax,k=b->z-az;
        int distance=high(1,span(a,k));
        if(distance<space){
            int push=low(215,(space-distance)*2/3);
            u+=a*push/distance;v+=k*push/distance;
        }
    }
    int phase=b->intent==RETREAT?FLEE:span(u,v)<10?IDLE:RUN;
    if(b->phase!=phase){b->phase=phase;b->age=0;}
    walk(b,clip(u,b->vx-43,b->vx+43),clip(v,b->vz-43,b->vz+43));
}
static void act(Pack *p,int i){
    Critter *b=p->b+i;
    const WildCard *c=card(b->id);
    ++b->age;
    if(b->life)missile(p,i);
    if(b->cool)--b->cool;
    if(b->rest)--b->rest;
    if(p->age%47==0)b->hunger=low(100,b->hunger+1);
    if(p->age%12==0&&b->fear)--b->fear;
    if(p->age%8==0&&b->tired)--b->tired;
    if(b->phase==WIND){
        if(b->age>=c->wind)launch(b,c);
        return;
    }
    if(b->phase==STRIKE){attack(p,i,c);return;}
    if(b->phase>=RECOVER&&b->phase<=TEND){
        if(b->age<(b->phase==EAT?35:b->phase==HURT?10:17))return;
        b->choose=0;change(b,IDLE);
    }
    if(!b->choose)decide(p,i,c);else --b->choose;
    Walker *a=g.walk.agent+b->target;
    int d=range(b,a);
    int speed=c->speed*(135-b->tired/2)/145;
    if(b->intent!=RAID||p->raided||!g.wild.following)b->dig=0;
    if(!g.wild.following&&b->intent!=BAIT){
        // Standing down releases the companions. The band stays in view
        // foraging along the edge. An already committed attack can finish.
        int flank=(i&1)?1:-1;
        int row=5010+2160*(i/2)+(int)(seeded_draw(b->variant,91,p->age/120)%910);
        travel(p,i,flank*(2910+b->variant%720),row,speed/2);return;
    }
    if(b->intent==BAIT&&p->food){
        if(within(p->fx-b->x,p->fz-b->z,630)){
            p->food=0;b->trust=low(100,b->trust+35);b->fear=0;
            b->hunger=high(0,b->hunger-66);
            change(b,EAT);show(p,EV_FED,i);revise();return;
        }
        travel(p,i,p->fx,p->fz,speed+25);return;
    }
    if(b->intent==RAID&&!p->raided){
        Homestead *h=g.homes.records+p->slot-1;
        int x=b->x<0?-2780:2780;
        if(within(x-b->x,7470-b->z,620)&&h->stock[0]>2){
            // Give the household time to react to scratching at the bins.
            if(!b->dig)show(p,EV_BINS,i);
            if(++b->dig<44){
                if(b->phase!=DIG)change(b,DIG);
                b->ax=x;b->az=7470;return;
            }
            b->dig=0;
            --h->stock[0];consign_debit(p->slot,0,-1);
            g.homes.serial=(g.homes.serial+1)&MAX_TICK;
            p->raided=520;b->hunger=high(0,b->hunger-62);
            change(b,EAT);show(p,EV_STOLEN,i);revise();return;
        }
        travel(p,i,x,7470,speed);return;
    }
    if(b->intent==CHALLENGE&&a->z>4250){
        if(!b->cool&&!p->pressure&&d<c->reach&&b->tired<84){
            change(b,WIND);b->ax=a->x;b->az=a->z;
            p->pressure=c->wind+9;return;
        }
        if(d>1250&&!b->cool){travel(p,i,a->x,a->z,speed);return;}
    }
    if(b->intent==RETREAT){
        int x=b->x-a->x,z=b->z-a->z;
        travel(p,i,b->x+x,b->z+z,speed+32);return;
    }
    if(b->intent==ACCOMPANY&&a->z>4250){
        if(b->trust>=35&&d<1590&&!b->rest&&g.residents[b->target].fatigue>32){
            g.residents[b->target].fatigue-=32;
            b->tired=low(100,b->tired+11);b->rest=570;
            change(b,TEND);show(p,EV_FRIEND,i);revise();return;
        }
        int sign=b->variant%2?1:-1;
        travel(p,i,a->x+1050*sign,a->z+510,speed);return;
    }
    // Drifting landmarks change on an individual clock. Preserve a soft
    // separation force even when two animals choose the same opening.
    unsigned k=seeded_draw(b->variant,b->id,(p->age+b->variant)/90);
    travel(p,i,(int)(k%6900)-3450,4870+(int)(k/6900%5110),speed/2);
}
void wild_step(void){
    Pack *p=&g.wild.pack;
    int slot=open_yard()?g.homes.active:0;
    if(p->slot!=slot)arrive(slot);
    if(!slot||g.substep)return;
    ++p->age;
    if(p->pressure)--p->pressure;
    if(p->raided)--p->raided;
    if(p->food)--p->food;
    response(p);
    for(int i=0;i<p->count;i++)act(p,i);
    remember(p);
}
int wild_get(int field){
    const Pack *p=&g.wild.pack;
    if(field>=WILD_BODY){
        int n=field-WILD_BODY;
        if(n/20>=p->count)return 0;
        const Critter *b=p->b+n/20;
        const int a[]={b->id,b->x,b->z,b->vx,b->vz,b->phase,b->age,b->target,b->ax,b->az,
            b->fear,b->trust,b->hunger,b->tired,b->cool,b->sx,b->sz,b->life,b->intent,b->variant};
        return a[n%20];
    }
    const int a[]={p->count,p->age,p->food,p->fx,p->fz,p->swing,p->who,p->move,p->aim,
        p->hit[0],p->hit[1],p->event,p->actor,p->age-p->when,p->cool,p->order,g.wild.revision,g.wild.following};
    return a[field-WILD_FIRST];
}
uint32_t wild_record(void){
    if(!g.wild.ready)return 0;
    const Pack *p=&g.wild.pack;
    uint32_t h=g.wild.revision*239u+p->event*31u+p->swing;
    for(int j=0;j<p->count;j++){
        const Critter *b=p->b+j;
        h=h*16777619u^(b->id*53u+b->x*17u+b->z*751u+b->phase*769u+b->intent*1349u+b->trust);
    }
    return (h^(h>>16))&0xfffffu;
}
static int between(int n,int lo,int hi){return n>=lo&&n<=hi;}
int wild_valid(const Garden *s){
    const Wildlife *w=&s->wild;
    const Pack *p=&w->pack;
    if(w->ready!=1||(unsigned)w->following>1||(unsigned)w->revision>MAX_TICK)return 0;
    int slot=(!gathering(s->walk.path.phase)&&!travelling(s->walk.path.phase)&&!s->yard.state)?s->homes.active:0;
    if(p->slot!=slot)return 0;
    for(int j=0;j<s->atlas.count;j++){
        int n=0;
        for(int i=0;i<WILD_LIMIT;i++){
            const uint8_t *m=w->memory[j][i];
            if(!m[0]){
                if(m[1]||m[2]||m[3])return 0;
                continue;
            }
            if(n!=i||!s->homes.records[j].visits||!card(m[0])||m[1]>100||m[2]>100||m[3]>100)return 0;
            if(j+1==slot){
                const Critter *b=p->b+i;
                if(b->id!=m[0]||b->trust!=m[1]||b->hunger!=m[2]||b->fear!=m[3])return 0;
            }
            ++n;
        }
        if(j+1==slot&&p->count!=n)return 0;
    }
    if(!slot){static const Pack empty;return !memcmp(p,&empty,sizeof *p);}
    if(!between(p->count,1,WILD_LIMIT)||(unsigned)p->age>(unsigned)s->tick||
       (unsigned)p->food>195||!between(p->fx,-4000,4000)||!between(p->fz,0,11000)||
       (unsigned)p->swing>14||(unsigned)p->who>1||(unsigned)p->move>3||
       (unsigned)p->aim>=(unsigned)p->count||(unsigned)p->actor>=(unsigned)p->count||
       (unsigned)p->event>EV_BINS||(unsigned)p->when>(unsigned)p->age||
       (unsigned)p->threat>100||(unsigned)p->cool>46||(unsigned)p->order>3||
       (unsigned)p->wait>102||!!p->order!=!!p->wait||(unsigned)p->raided>520||
       (unsigned)p->pressure>40)return 0;
    for(int k=0;k<2;k++)if((unsigned)p->hit[k]>12||!between(p->pushx[k],-1150,1150)||
        !between(p->pushz[k],-1150,1150))return 0;
    for(int i=0;i<WILD_LIMIT;i++){
        const Critter *b=p->b+i;
        if(i>=p->count){static const Critter empty;if(memcmp(b,&empty,sizeof *b))return 0;continue;}
        if(!between(b->x,-3950,3950)||!between(b->z,4510,10790)||
           !between(b->vx,-2000,2000)||!between(b->vz,-2000,2000)||
           (unsigned)b->phase>DIG||(unsigned)b->age>(unsigned)p->age||(unsigned)b->target>1||
           !between(b->ax,-4000,4000)||!between(b->az,0,11000)||(unsigned)b->tired>100||
           (unsigned)b->cool>130||(unsigned)b->life>16||!between(b->sx,-6000,6000)||
           !between(b->sz,0,12500)||(unsigned)b->intent>BAIT||(unsigned)b->variant>999||
           !between(b->dx,-410,410)||!between(b->dz,-410,410)||(unsigned)b->struck>3||
           (unsigned)b->choose>12||(unsigned)b->rest>570||(unsigned)b->dig>=44)return 0;
    }
    return 1;
}
