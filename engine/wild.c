// Tracks open a local survey. A band belongs to its farm, not its drawing.
// The learned policy chooses an intention. Position, memory, timing and
// the same physical inventories as the family decide whether it succeeds.
#include "trail.h"
#include "wild_policy.h"
#include <string.h>
typedef struct {int id,model,attack,speed,reach,power,wind,cool,nerve,appetite,habitat,weight,range;} WildCard;
#include "wild_cards.inc"
enum { IDLE, RUN, WIND, STRIKE, RECOVER, HURT, EAT, TEND, FLEE, DIG };
enum { ROAM, CHALLENGE, RAID, RETREAT, ACCOMPANY, BAIT, ROUSE, CIRCLE, GLEAN, INTERCEPT, GIVE, MEDIATE };
enum { RUSH, POUNCE, STOMP, SPIT, HOOK, SHRIEK, WHEEL, BURROW, BUFFET, RICOCHET, SIPHON, RALLY, RAM, QUAKE, SNARE, FAN, ROLL, FEINT, HOWL, SKY_DIVE };
enum { EV_TRACKS=1, EV_OFFERED, EV_FED, EV_STOLEN, EV_BRACED, EV_CONTACT, EV_TURNED, EV_FRIEND, EV_SHOO, EV_DODGE, EV_EMPTY, EV_OUTRUN, EV_BINS, EV_ROUSE, EV_GLEAN, EV_CALL, EV_DRAIN, EV_CALM, EV_WARY,
       EV_COVER, EV_SHARE, EV_MEND, EV_JOIN, EV_DECLINE, EV_HOME, EV_SNARE, EV_HOWL, EV_ARRIVE, EV_BROKEN };
static const int duration[]={11,14,6,6,7,9,12,16,8,6,7,10,12,16,8,6,14,14,10,16};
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
// A single home record owns each animal. While away the traveller is
// appended after all locals. Returning home reuses its original body slot.
static int guest(const Wildlife *w){
    if(!w->road.home||!w->pack.slot)return -1;
    return w->road.home==w->pack.slot?w->road.member:w->pack.count-1;
}
static void remember(const Pack *p){
    Journey *r=&g.wild.road;
    int visitor=guest(&g.wild);
    for(int i=0;i<p->count;i++){
        const Critter *b=p->b+i;
        uint32_t m=wild_memory(b->id,b->trust,b->hunger,b->fear);
        if(i==visitor){
            r->tired=b->tired;r->rest=b->rest;r->provision=b->provision;
            g.wild.memory[r->home-1][r->member]=m;
        }else g.wild.memory[p->slot-1][i]=m;
    }
}
static void assist(Pack *p,int i,int event){
    Journey *r=&g.wild.road;
    if(i==guest(&g.wild)&&r->assists<MAX_TICK)++r->assists;
    show(p,event,i);g.events|=CHANGE;
}
static void invite(Pack *p,int i,int who){
    Critter *b=&p->b[i];
    Journey *r=&g.wild.road;
    if(b->trust<30||r->home){show(p,EV_CALM,i);return;}
    int readiness=b->trust+card(b->id)->nerve/6-b->fear-b->tired/4-b->hunger/5;
    if(p->threat||readiness<25){show(p,EV_DECLINE,i);return;}
    *r=(Journey){.home=p->slot,.member=i,.keeper=who};
    show(p,EV_JOIN,i);revise();
}
// The same 40 x 25 county grid as commerce, grouped into twelve ranges.
// The railway visits neighbouring ranges in a loop. Each stop is a real
// survey address. Revisits keep the farm's previous band.
static int province(const Patch *a){
    int x=(a->i+20*768)/768,z=(a->j+12*768)/768;
    return 1+x/10+4*(z*3/25);
}
// Weighted sampling without replacement. Adding or reordering a shard
// never changes the occupants or individual pelts of an explored farm.
static int pick(const Pack *p,int n,int habitat,int region,unsigned roll){
    int total=0,weights[WILD_COUNT];
    const WildCard *chosen[WILD_LIMIT];
    for(int k=0;k<n;k++)chosen[k]=card(p->b[k].id);
    for(int j=0;j<WILD_COUNT;j++){
        const WildCard *c=wild_cards+j;
        int w=c->weight*(c->habitat==habitat?8:c->habitat==6?3:1);
        // A local species is strongly favoured. Wanderers and strays
        // still mix, especially around a suitable working farm.
        w*=c->range==region?35:c->range?1:5;
        for(int k=0;k<n;k++){
            const WildCard *a=chosen[k];
            if(a==c)w=0;
            else if(a->model==c->model||a->attack==c->attack)w=(w+3)/4;
        }
        weights[j]=w;total+=w;
    }
    int v=(int)(roll%(unsigned)high(total,1));
    for(int j=0;j<WILD_COUNT;j++)if((v-=weights[j])<0)return wild_cards[j].id;
    return wild_cards[0].id;
}
static void draw_band(Pack *p,int i,int j,int region){
    unsigned seed=seeded_draw(g.seed,i,j);
    int habitat=garden_stead(i,j);
    p->count=low(WILD_COUNT,3+(int)(seed%4));
    for(int k=0;k<p->count;k++)
        p->b[k].id=pick(p,k,habitat,region,seeded_draw(seed,91,k));
}
void wild_index(void){
    Wildlife *w=&g.wild;
    if(!w->pack.slot)return;
    static const int circuit[]={1,2,3,4,8,12,11,7,6,10,9,5,1};
    const Patch *a=&g.atlas.records[w->pack.slot-1];
    w->region=province(a);
    w->next=1;
    for(int k=0;k<12;k++)if(circuit[k]==w->region)w->next=circuit[k+1];
    int x=(w->next-1)%4,z=(w->next-1)/4;
    unsigned roll=seeded_draw(g.seed,a->i,a->j);
    // Rotate the next stop as the atlas fills. Returning to the first
    // stop can take the pair on a different circuit through the same belt.
    roll=seeded_draw(roll,711,g.atlas.count);
    int row=z==0?roll%9u:1+8*z+roll%8u;
    w->county=1+10*x+(int)(roll/13%10)+40*row;
    w->farm=1+(int)(roll/137%4096);
    w->seen=w->first=0;
    uint32_t found[128]={0};
    for(int j=0;j<g.atlas.count;j++)for(int i=0;i<WILD_LIMIT;i++){
        unsigned id=w->memory[j][i]&4095;
        if(!id)break;
        if(!w->first)w->first=garden_address(j);
        unsigned mask=1u<<(id%32);
        if(!(found[id/32]&mask)){found[id/32]|=mask;w->seen++;}
    }
    // When a range is familiar, follow less common tracks. Look ahead
    // along one 64-farm section, without creating a farm or rerolling
    // anyone who lives there. A full survey keeps the ordinary route.
    if(w->seen>=WILD_COUNT||g.atlas.count<12)return;
    int page=((w->farm-1)/64)*64,offset=w->farm-1-page;
    for(int t=0;t<16;t++){
        int number=page+1+(offset+19*t)%64;
        int address=garden_farm(w->county,number);
        if(!address)continue;
        int known=0;
        for(int j=0;j<g.atlas.count;j++)if(w->memory[j][0]&&garden_address(j)==address){
            known=1;break;
        }
        if(known)continue;
        int i=((address>>15)&32767)-16384,j=(address&32767)-16384;
        Pack scout={0};
        draw_band(&scout,i,j,w->next);
        for(int b=0;b<scout.count;b++){
            unsigned id=scout.b[b].id;
            if(!(found[id/32]&(1u<<(id%32)))){w->farm=number;return;}
        }
    }
}
static void arrive(int slot){
    Pack *p=&g.wild.pack;
    Journey *r=&g.wild.road;
    if(r->depart)*r=(Journey){0};
    memset(p,0,sizeof *p);
    if(!slot)return;
    p->slot=slot;
    const Patch *a=g.atlas.records+slot-1;
    unsigned seed=seeded_draw((unsigned)g.seed,(unsigned)a->i,(unsigned)a->j);
    uint32_t *memory=g.wild.memory[slot-1];
    int n=0;
    while(n<WILD_LIMIT&&memory[n])++n;
    if(n)p->count=n;else draw_band(p,a->i,a->j,province(a));
    // First two flank the path. Subsequent bodies fan out by the gates.
    static const int xs[]={-1530,1510,-2520,2340,-3480,3470};
    static const int zs[]={5070,4990,8710,9180,10110,6660};
    for(int i=0;i<p->count;i++){
        Critter *b=p->b+i;
        uint32_t m=memory[i],traits=m>>12;
        unsigned h=seeded_draw(seed,811,i);
        if(n)b->id=m&4095;
        const WildCard *c=card(b->id);
        b->x=xs[i]+(int)(h%355)-177;b->z=zs[i]+(int)(h/389%371)-185;
        b->variant=(int)(seeded_draw(seed,564,i)%1000);
        b->trust=traits%101;b->fear=n?(int)(traits/10201):(100-c->nerve)/5;
        b->hunger=n?(int)(traits/101%101):c->appetite;
        b->tired=b->variant%16;b->cool=32+i*5;
        b->intent=ROAM;b->choose=i*2;
    }
    p->pressure=38;
    show(p,EV_TRACKS,0);
    if(r->home){
        if(slot!=r->home){
            const Patch *origin=&g.atlas.records[r->home-1];
            unsigned birth=seeded_draw(g.seed,origin->i,origin->j);
            uint32_t m=g.wild.memory[r->home-1][r->member],traits=m>>12;
            Critter *b=&p->b[p->count++];
            b->id=m&4095;b->variant=seeded_draw(birth,564,r->member)%1000;
            b->trust=traits%101;b->hunger=traits/101%101;b->fear=traits/10201;
            b->x=r->keeper?1000:-1000;b->z=7740;b->cool=32;
        }
        int i=guest(&g.wild);
        Critter *b=&p->b[i];
        b->rest=r->rest;b->tired=r->tired;b->provision=r->provision;
        if(r->legs<MAX_TICK)++r->legs;
        show(p,EV_ARRIVE,i);
    }
    remember(p);wild_index();revise();
}
static int open_yard(void){
    return g.homes.active&&!gathering(g.walk.path.phase)&&!travelling(g.walk.path.phase)&&!g.yard.state;
}
int wild_intent(int intent){
    if((intent<WILD_TRACK||intent>WILD_FAREWELL)&&(intent<WILD_TARGET||intent>=WILD_SEVENTH+10))return 0;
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
        if(intent==WILD_FAREWELL){
            int k=guest(&g.wild);
            if(k<0)return 1;
            // Depart together to the gate. Home memory and the old band
            // are intact, including when the player changes their mind.
            g.wild.road.depart=!g.wild.road.depart;
            show(p,g.wild.road.depart?EV_HOME:EV_JOIN,k);
            g.events|=ACCEPT;revise();return 1;
        }
        int code=intent-WILD_TARGET;
        int i=code<0?0:code%6,who=code<0?0:code/6%2,action=code<0?(intent==WILD_FEED?4:3):1+code/12;
        if(intent>=WILD_SEVENTH){i=6;who=code%2;action=1+(intent-WILD_SEVENTH)/2;}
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
            if(i==guest(&g.wild))interest-=2800;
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
static int submerged(const Critter *b){
    return b->phase==STRIKE&&b->age>=2&&b->age<12&&card(b->id)->attack==BURROW;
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
    if(c->attack==SNARE){
        p->snare[who]=42;
        show(p,EV_SNARE,i);return;
    }
    if(c->attack==HOWL){
        p->hit[who]=24;
        p->pushx[who]=p->pushz[who]=0;
        show(p,EV_HOWL,i);return;
    }
    if(c->attack==RAM)p->hit[who]=19;
    if(c->attack==WHEEL){
        int x=p->pushx[who],side=b->variant&1?1:-1;
        p->pushx[who]=side*p->pushz[who];p->pushz[who]=-side*x;
    }
    if(c->attack==SIPHON){
        // An actual bite can restore the attacker. A block yields nothing.
        b->hunger=high(0,b->hunger-c->power);
        b->tired=high(0,b->tired-c->power/2);
        b->choose=0;show(p,EV_DRAIN,i);return;
    }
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
    if(i==guest(&g.wild)&&b->trust<22)g.wild.road.depart=1;
    walk(b,(b->x-a->x)*320/d,(b->z-a->z)*320/d);
    p->threat=100;
    for(int j=0;j<p->count;j++)p->b[j].choose=0;
    show(p,i==guest(&g.wild)&&g.wild.road.depart?EV_BROKEN:EV_TURNED,i);
}
static void response(Pack *p){
    for(int i=0;i<2;i++)if(p->hit[i])--p->hit[i];
    for(int i=0;i<2;i++)if(p->snare[i])--p->snare[i];
    if(p->cool)--p->cool;
    if(p->threat)--p->threat;
    if(p->swing){
        --p->swing;
        int vault=p->move==2;
        if(p->move==4&&p->swing==5){
            // An open paw leaves the resident exposed. A blow already
            // committed cannot be cancelled with a last-instant gesture.
            Critter *b=p->b+p->aim;
            const Walker *a=g.walk.agent+p->who;
            if(p->hit[p->who]||range(b,a)>2250||b->phase==WIND||b->phase==STRIKE||b->phase==HURT)
                show(p,EV_WARY,p->aim);
            else{
                int old=b->fear;
                b->fear=high(0,old-27);
                if(!p->threat&&old<36&&b->hunger<85&&b->trust<42)
                    b->trust=low(42,b->trust+9);
                b->choose=0;
                invite(p,p->aim,p->who);g.events|=CHANGE;
            }
        }
        if((vault&&p->swing==5)||(p->move==1&&p->swing==10)){
            int hits=0;
            const Walker *a=g.walk.agent+p->who;
            for(int i=0;i<p->count;i++){
                Critter *b=p->b+i;
                if(submerged(b)||!within(b->x-a->x,b->z-a->z,vault?2110:1730)||b->phase==HURT)continue;
                if(!vault&&p->aim!=i)continue;
                if(b->phase==STRIKE&&((card(b->id)->attack==ROLL&&!vault)||
                   (card(b->id)->attack==SKY_DIVE&&b->age<12)))continue;
                if(vault&&p->aim!=i&&i==guest(&g.wild))continue;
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
            if(b->phase!=WIND||card(b->id)->attack==RALLY||card(b->id)->wind-b->age>4)continue;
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
    if(p->hit[who]||a->z<4300||(p->order!=3&&range(b,a)>(p->order==5||vault?1820:1440)))return;
    p->move=p->order==5?4:vault&&practice_level(who)<3?1:p->order;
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
// The two outside seeds share their origin and time of flight. Rebuild
// their positions from the launch vector so a save midway through a volley
// needs no floating point, per-frame trajectories or detached emitters.
static int pellet(const Critter *b,int side,int *x,int *z){
    int remaining=b->fan&31;
    if(!remaining||!(b->fan&(side<0?32:64)))return 0;
    *x=b->fanX+(16-remaining)*(9*b->dx-4*side*b->dz)/10;
    *z=b->fanZ+(16-remaining)*(9*b->dz+4*side*b->dx)/10;
    return remaining;
}
static void scatter_shot(Pack *p,int i){
    Critter *b=&p->b[i];
    int life=b->fan&31;
    if(life<=1){b->fan=0;return;}
    --b->fan;
    for(int side=-1;side<=1;side+=2){
        int x,z,bit=side<0?32:64;
        if(!pellet(b,side,&x,&z))continue;
        if(abs_i(x)>5100||z<4250||z>11800||obstruct(x,z,(9*b->dx-4*side*b->dz)/40,(9*b->dz+4*side*b->dx)/40,105)){
            b->fan&=~bit;continue;
        }
        for(int j=0;j<2;j++){
            const Walker *a=&g.walk.agent[j];
            if(a->z>4200&&within(a->x-x,a->z-z,440)){
                b->fan&=~bit;impact(p,i,j);break;
            }
        }
    }
    if(!(b->fan&96))b->fan=0;
}
static void missile(Pack *p,int i){
    Critter *b=p->b+i;
    int ricochet=card(b->id)->attack==RICOCHET;
    int x=b->sx+b->dx,z=b->sz+b->dz;
    --b->life;
    if(ricochet){
        // Bank shots lose speed at the rails. A struck movable body
        // receives the impulse before the seed recoils.
        if(abs_i(x)>4030)b->dx=-b->dx*7/8;
        if(z<4400||z>10800)b->dz=-b->dz*7/8;
        if(obstruct(b->sx+b->dx,b->sz+b->dz,b->dx/4,b->dz/4,130)){
            b->dx=-b->dx*3/4;b->dz=-b->dz*3/4;
        }
        b->sx=clip(b->sx+b->dx,-4030,4030);b->sz=clip(b->sz+b->dz,4400,10800);
    }else{
        b->sx=x;b->sz=z;
        if(z<4250||z>11800||abs_i(x)>5100||
           obstruct(x,z,b->dx/4,b->dz/4,130)){b->life=0;return;}
    }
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
    if(kind==SPIT||kind==RICOCHET||kind==FAN){
        if(kind==FAN){b->fanX=b->x;b->fanZ=b->z;b->fan=32+64+16;}
        b->life=kind==RICOCHET?27:16;b->sx=b->x;b->sz=b->z;
        b->dx=340*x/d;b->dz=340*z/d;
    }else if(kind==RAM||kind==ROLL||kind==SKY_DIVE){
        int v=kind==RAM?410:kind==ROLL?315:low(410,(d+65)/12);
        b->dx=v*x/d;b->dz=v*z/d;
    }else if(kind==FEINT){
        int sign=b->variant%2?1:-1;
        b->dx=-sign*215*z/d;b->dz=sign*215*x/d;
    }else if(kind==BURROW){
        b->dx=clip(x/11,-410,410);b->dz=clip(z/11,-410,410);
    }else if(kind==WHEEL){
        b->dx=135*x/d;b->dz=135*z/d;
    }else if(kind<=POUNCE){
        int v=low(kind==RUSH?410:330,(d+100)/duration[kind]);
        b->dx=v*x/d;b->dz=v*z/d;
    }
    b->struck=0;
    b->cool=c->cool;
    b->tired=low(100,b->tired+13+c->power/2);
}
// A buffet has a blind spot. Test the cone against the direction at
// wind-up rather than retargeting the nearest resident after release.
static int cone(const Critter *b,int x,int z,int reach){
    int u=b->ax-b->x,v=b->az-b->z;
    return within(x,z,reach)&&x*u+z*v>=abs_i(x*v-z*u);
}
static void gust(Pack *p,const Critter *b,int reach){
    int x=b->ax-b->x,z=b->az-b->z,d=high(1,span(x,z));
    int u=184*x/d,v=184*z/d;
    if(p->food&&cone(b,p->fx-b->x,p->fz-b->z,reach)){
        p->fx=clip(p->fx+u*6,-3650,3650);
        p->fz=clip(p->fz+v*6,4570,10500);
        for(int k=0;k<p->count;k++)p->b[k].choose=0;
    }
    Patch *a=g.atlas.records+p->slot-1;
    for(int k=0;k<PIECES;k++){
        Compound *o=a->piece+k;
        if(!(a->mask&(1<<(ITEMS+k)))||o->z<4200||!cone(b,o->x-b->x,o->z-b->z,reach))continue;
        int mass=high(1900,compound_mass(o->kind));
        o->vx=clip(o->vx+u*12700/mass,-4800,4800);
        o->vz=clip(o->vz+v*12700/mass,-4800,4800);
    }
}
static void attack(Pack *p,int i,const WildCard *c){
    Critter *b=p->b+i;
    int kind=c->attack;
    if(kind<=POUNCE||kind==WHEEL||(kind==BURROW&&b->age<=11)){
        walk(b,b->dx,b->dz);
        if((kind==RUSH||kind==WHEEL)&&obstruct(b->x,b->z,b->dx,b->dz,265)){
            if(kind==RUSH){change(b,RECOVER);return;}
            int u=b->dx;b->dx=-b->dz;b->dz=u;
        }
    }
    if(kind==FEINT&&b->age==6){
        // A false step, then commit to a line. A late dodge still works.
        const Walker *prey=&g.walk.agent[b->target];
        int x=prey->x-b->x,z=prey->z-b->z,d=high(1,span(x,z));
        b->dx=376*x/d;b->dz=376*z/d;
    }
    if(kind==FEINT||kind==ROLL||kind==RAM||(kind==SKY_DIVE&&b->age<=12)){
        int x=b->x,z=b->z;
        walk(b,b->dx,b->dz);
        if(kind==ROLL){
            // Glance off the boundary and bleed momentum on each rebound.
            if(b->x-x!=b->dx)b->dx=-b->dx*3/4;
            if(b->z-z!=b->dz)b->dz=-b->dz*3/4;
        }
        if(kind!=SKY_DIVE&&obstruct(b->x,b->z,b->dx,b->dz,kind==ROLL?385:295)){
            if(kind==ROLL){
                b->dx=-b->dx*3/4;b->dz=-b->dz*3/4;
            }else{change(b,RECOVER);return;}
        }
        if(kind==SKY_DIVE&&b->age==12)obstruct(b->x,b->z,b->dx,b->dz,660);
    }
    if(kind==QUAKE&&b->age==9)b->struck=0;
    if(kind==RALLY&&b->age==5){
        for(int k=0;k<p->count;k++)if(k!=i){
            Critter *a=p->b+k;
            if(!within(a->x-b->x,a->z-b->z,c->reach))continue;
            a->fear=high(0,a->fear-c->power);
            a->cool=high(0,a->cool-2*c->power);
            a->choose=0;
        }
        show(p,EV_CALL,i);
    }
    if(kind==BUFFET&&b->age==3)gust(p,b,c->reach);
    for(int j=0;j<2&&kind!=SPIT&&kind!=RICOCHET&&kind!=FAN&&kind!=RALLY;j++){
        const Walker *a=g.walk.agent+j;
        if(a->z<4200)continue;
        int x=a->x-b->x,z=a->z-b->z;
        if((kind==POUNCE&&b->age<11)||(kind==BURROW&&b->age<12))continue;
        if((kind==SKY_DIVE&&b->age<12)||(kind==FEINT&&b->age<=5)||(kind==HOWL&&b->age!=6))continue;
        if(kind==SNARE&&(b->age!=5||!cone(b,x,z,c->reach)||
           !within(a->x-b->ax,a->z-b->az,970)))continue;
        if(kind==HOOK&&(!within(x,z,c->reach)||!within(a->x-b->ax,a->z-b->az,860)))continue;
        if(kind==BUFFET&&(b->age!=3||!cone(b,x,z,c->reach)))continue;
        if(kind==SIPHON&&(b->age!=4||j!=b->target||!cone(b,x,z,c->reach)))continue;
        int radius=kind==RUSH?785:kind==POUNCE?1180:c->reach;
        if(kind==QUAKE){
            radius=c->reach*(1+(b->age-1)%8)/8;
            if(radius>700&&within(x,z,radius-700))continue;
        }
        if(kind==SKY_DIVE)radius=980+(b->age-12)*155;
        if(kind==FEINT)radius=740;
        if(kind==RAM)radius=995;
        if(kind==ROLL)radius=870;
        if(kind==BURROW)radius=low(1460,c->reach/2+240);
        if(kind==WHEEL)radius=low(1780,c->reach);
        if(kind==STOMP)radius=radius*b->age/duration[kind];
        if(within(x,z,radius))impact(p,i,j);
        if(b->phase!=STRIKE)return;
    }
    if(b->age>=duration[kind])change(b,RECOVER);
}
// Helpers notice fatigue as well as fear. Prefer the more distressed
// neighbour, breaking ties by distance, then by stable band order.
static int distressed(const Pack *p,int i,int *level){
    const Critter *b=p->b+i;
    int best=-1,nearest=3951;
    *level=0;
    for(int k=0;k<p->count;k++)if(k!=i){
        const Critter *a=p->b+k;
        int d=span(a->x-b->x,a->z-b->z),v=high(a->fear,a->tired);
        if(d>3950||v<*level||(v==*level&&d>=nearest))continue;
        best=k;*level=v;nearest=d;
    }
    return best;
}
// A call can encourage the group but it cannot strike a resident.
// Only an actual hostile wind-up offers a chance to intervene.
static int aggressor(const Pack *p,int i,int *proximity){
    const Critter *b=&p->b[i];
    int best=-1,closest=7000;
    for(int k=0;k<p->count;k++)if(k!=i){
        const Critter *a=&p->b[k];
        if(a->phase!=WIND||card(a->id)->attack==RALLY)continue;
        int d=span(a->x-b->x,a->z-b->z);
        if(d<closest){closest=d;best=k;}
    }
    *proximity=best<0?0:high(1,100-closest/70);
    return best;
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
    int distress=0;
    int peer=distressed(p,i,&distress);
    int pantry=span(abs_i(b->x)-2780,b->z-7470);
    int danger;
    aggressor(p,i,&danger);
    const Resident *near=g.residents+b->target;
    int bonded=guest(&g.wild)==i&&!g.wild.road.depart;
    int features[]={b->hunger,b->fear,b->trust,high(0,100-closest/80),low(100,support),
        p->raided?0:clip((f->stock[0]-2)*19,0,100),offer,b->tired,p->threat,market_get(WEATHER)*50,
        distress,closest==99999?0:g.residents[b->target].fatigue/10,
        high(0,100-b->cool),100-clip((pantry-620)/80,0,100),
        bonded*100,danger,closest==99999?0:high(near->hunger,near->fatigue)/10,b->provision*100};
#ifdef WILD_PAIRS
    // Offline ablation. All contact rules, including protection against
    // targeting a keeper, see the same bond in both conditions.
    extern int wild_hide_bond;
    if(wild_hide_bond)features[14]=0;
#endif
    int intent=wild_choose(c->model,features);
    // No one can reach through a door, a missing meal or an empty bin.
    if((intent==ROUSE&&(peer<0||distress<10))||
       ((intent==ROUSE||intent==GLEAN)&&b->rest))intent=ROAM;
    if((intent==CHALLENGE||intent==ACCOMPANY||intent==CIRCLE)&&closest==99999)intent=ROAM;
    if((intent==BAIT&&!offer)||(intent==RAID&&!features[5]))intent=ROAM;
    if((intent==INTERCEPT||intent==MEDIATE)&&(!danger||b->tired>=85))intent=ROAM;
    if(intent==GIVE&&(!b->provision||closest==99999))intent=ROAM;
    // The animal can change sides if mistreated. While travelling it
    // directs a challenge at threats to the party rather than its keeper.
    if(bonded&&intent==CHALLENGE)intent=danger?INTERCEPT:ACCOMPANY;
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
    if(b->fan)scatter_shot(p,i);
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
        int row=5010+2160*((i/2)%3)+(int)(seeded_draw(b->variant,91,p->age/120)%910);
        travel(p,i,flank*(2910+b->variant%720),row,speed/2);return;
    }
    if(b->intent==INTERCEPT||b->intent==MEDIATE){
        int proximity;
        int k=aggressor(p,i,&proximity);
        if(k>=0){
            Critter *foe=&p->b[k];
            int parley=b->intent==MEDIATE;
            if(!within(foe->x-b->x,foe->z-b->z,parley?2430:1470)){
                travel(p,i,foe->x,foe->z,speed+(parley?23:72));return;
            }
            // A physical check is costly. Mediation can happen at a
            // distance, provided the other animal is willing to listen.
            int temper=foe->hunger/2+card(foe->id)->nerve/2;
            int rapport=foe->trust/2+b->trust/2+c->nerve/3+20;
            if(!parley||rapport>=temper){
                int rescued=foe->target;
                b->target=rescued;
                b->ax=foe->x;b->az=foe->z;
                b->tired=low(100,b->tired+(parley?8:18));
                if(parley){
                    foe->fear=high(0,foe->fear-18);foe->trust=low(100,foe->trust+4);
                    change(foe,TEND);
                }else{
                    foe->fear=low(100,foe->fear+12);
                    int d=high(1,span(foe->x-b->x,foe->z-b->z));
                    walk(foe,(foe->x-b->x)*320/d,(foe->z-b->z)*320/d);
                    change(foe,HURT);
                }
                foe->cool=high(foe->cool,parley?80:54);
                foe->choose=0;
                b->trust=low(100,b->trust+2);
                change(b,TEND);assist(p,i,parley?EV_MEND:EV_COVER);return;
            }
        }
        b->choose=0;
    }
    if(b->intent==GIVE&&b->provision&&a->z>4250){
        if(d>1580){travel(p,i,a->x,a->z,speed);return;}
        Resident *pal=g.residents+b->target;
        if(pal->hunger||pal->fatigue){
            b->provision=0;
            pal->hunger=high(0,pal->hunger-90);
            pal->fatigue=high(0,pal->fatigue-24);
            b->trust=low(100,b->trust+5);
            b->ax=a->x;b->az=a->z;
            b->tired=low(100,b->tired+4);
            change(b,TEND);assist(p,i,EV_SHARE);return;
        }
        b->choose=0;
    }
    if(b->intent==ROUSE&&!b->rest){
        int level,peer=distressed(p,i,&level);
        if(peer>=0&&level>=10){
            Critter *other=p->b+peer;
            if(!within(other->x-b->x,other->z-b->z,1520)){
                travel(p,i,other->x,other->z,speed);return;
            }
            other->fear=high(0,other->fear-22);
            other->tired=high(0,other->tired-13);
            other->choose=0;
            b->ax=other->x;b->az=other->z;
            b->tired=low(100,b->tired+6);b->rest=185;
            change(b,TEND);show(p,EV_ROUSE,i);g.events|=CHANGE;return;
        }
        b->choose=0;
    }
    if(b->intent==CIRCLE&&a->z>4250){
        // Approach tangentially. Change hands at the edges of the lot.
        int x=b->x-a->x,z=b->z-a->z;
        int sign=(b->variant&1)?1:-1;
        if(abs_i(b->x)>3200||b->z<4950||b->z>10200)sign=-sign;
        int gap=clip(c->reach*3/4,1500,2680);
        int tx=a->x+(x-sign*z)*gap/high(1,d)*7/10;
        int tz=a->z+(z+sign*x)*gap/high(1,d)*7/10;
        travel(p,i,clip(tx,-3420,3420),clip(tz,4960,10300),speed);return;
    }
    if(b->intent==GLEAN&&!b->rest){
        // Chaff at the margins is distinct from the family's counted food.
        int tx=b->x<0?-2230:2230,tz=b->z<7300?4900:9940;
        if(!within(tx-b->x,tz-b->z,810)){
            travel(p,i,tx,tz,speed);return;
        }
        // Save part of the find only after meeting an immediate need.
        if(!b->provision&&b->hunger<13){b->provision=1;b->hunger=0;}
        else b->hunger=high(0,b->hunger-19);
        b->tired=low(100,b->tired+8);b->rest=240;
        b->ax=tx;b->az=tz;
        change(b,EAT);show(p,EV_GLEAN,i);g.events|=CHANGE;return;
    }
    if(b->intent==BAIT&&p->food){
        if(within(p->fx-b->x,p->fz-b->z,630)){
            p->food=0;b->trust=low(100,b->trust+35);b->fear=0;
            if(!b->provision&&b->hunger<65){
                b->provision=1;b->hunger=high(0,b->hunger-46);
            }else b->hunger=high(0,b->hunger-66);
            change(b,EAT);show(p,EV_FED,i);g.events|=CHANGE;return;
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
            change(b,EAT);show(p,EV_STOLEN,i);g.events|=CHANGE;return;
        }
        travel(p,i,x,7470,speed);return;
    }
    if(b->intent==CHALLENGE&&a->z>4250){
        if(!b->cool&&!p->pressure&&d<c->reach&&b->tired<84){
            change(b,WIND);b->ax=a->x;b->az=a->z;
            p->pressure=c->wind+9;
            for(int j=0;j<p->count;j++)if(i!=j)p->b[j].choose=0;
            return;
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
            change(b,TEND);assist(p,i,EV_FRIEND);return;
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
    if(field>=WILD_SHOTS){
        int n=field-WILD_SHOTS;
        if(n/6>=p->count)return 0;
        int x,z,life=pellet(p->b+n/6,n%6<3?-1:1,&x,&z);
        return !life?0:n%3==0?x:n%3==1?z:life;
    }
    if(field>=WILD_GUEST)field=WILD_ROUTE+field-WILD_GUEST;
    else if(field>=WILD_ROUTE){
        const Wildlife *w=&g.wild;
        const Journey *r=&w->road;
        const int route[20]={w->region,w->next,w->county,w->farm,w->seen,WILD_COUNT,w->first,
            guest(w)+1,r->home?garden_address(r->home-1):0,r->legs,r->assists,r->keeper,r->depart,
            r->provision,p->snare[0],p->snare[1]};
        return p->slot?route[field-WILD_ROUTE]:0;
    }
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
    h^=g.wild.road.home*43u+g.wild.road.member*307u+g.wild.road.assists*937u+g.wild.road.depart*81u;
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
    const Journey *r=&w->road;
    if(!r->home){
        static const Journey empty;
        if(memcmp(r,&empty,sizeof *r))return 0;
    }else if(!between(r->home,1,s->atlas.count)||(unsigned)r->member>=WILD_LIMIT||
             !w->memory[r->home-1][r->member]||(unsigned)r->keeper>1||(unsigned)r->legs>MAX_TICK||
             (unsigned)r->assists>MAX_TICK||(unsigned)r->depart>1||(unsigned)r->provision>1||
             (unsigned)r->tired>100||(unsigned)r->rest>570)return 0;
    for(int j=0;j<s->atlas.count;j++){
        int n=0;
        for(int i=0;i<WILD_LIMIT;i++){
            uint32_t m=w->memory[j][i];
            if(!m)continue;
            if(n!=i||!s->homes.records[j].visits||!card(m&4095)||(m>>12)>=101u*101u*101u)return 0;
            if(j+1==slot){
                const Critter *b=p->b+i;
                if((unsigned)b->id>4095||(unsigned)b->trust>100||(unsigned)b->hunger>100||
                   (unsigned)b->fear>100||wild_memory(b->id,b->trust,b->hunger,b->fear)!=m)return 0;
            }
            ++n;
        }
        if(j+1==slot&&(!n||p->count!=n+(r->home&&r->home!=slot)))return 0;
    }
    if(!slot){static const Pack empty;return !memcmp(p,&empty,sizeof *p);}
    if(r->home){
        const Critter *b=&p->b[guest(w)];
        const Patch *home=&s->atlas.records[r->home-1];
        unsigned birth=seeded_draw(s->seed,home->i,home->j);
        if((unsigned)b->id>4095||(unsigned)b->trust>100||(unsigned)b->hunger>100||
           (unsigned)b->fear>100||wild_memory(b->id,b->trust,b->hunger,b->fear)!=w->memory[r->home-1][r->member]||
           b->tired!=r->tired||b->rest!=r->rest||b->provision!=r->provision||
           (unsigned)b->variant!=seeded_draw(birth,564,r->member)%1000)return 0;
    }
    if(!between(p->count,1,WILD_CAPACITY)||(unsigned)p->age>(unsigned)s->tick||
       (unsigned)p->food>195||!between(p->fx,-4000,4000)||!between(p->fz,0,11000)||
       (unsigned)p->swing>14||(unsigned)p->who>1||(unsigned)p->move>4||
       (unsigned)p->aim>=(unsigned)p->count||(unsigned)p->actor>=(unsigned)p->count||
       (unsigned)p->event>EV_BROKEN||(unsigned)p->when>(unsigned)p->age||
       (unsigned)p->threat>100||(unsigned)p->cool>46||p->order==4||(unsigned)p->order>5||
       (unsigned)p->wait>102||!!p->order!=!!p->wait||(unsigned)p->raided>520||
       (unsigned)p->pressure>40)return 0;
    for(int k=0;k<2;k++)if((unsigned)p->snare[k]>42||(unsigned)p->hit[k]>24||!between(p->pushx[k],-1150,1150)||
        !between(p->pushz[k],-1150,1150))return 0;
    for(int i=0;i<WILD_CAPACITY;i++){
        const Critter *b=p->b+i;
        if(i>=p->count){static const Critter empty;if(memcmp(b,&empty,sizeof *b))return 0;continue;}
        if(!between(b->x,-3950,3950)||!between(b->z,4510,10790)||
           !between(b->vx,-2000,2000)||!between(b->vz,-2000,2000)||
           (unsigned)b->phase>DIG||(unsigned)b->age>(unsigned)p->age||(unsigned)b->target>1||
           !between(b->ax,-4000,4000)||!between(b->az,0,11000)||(unsigned)b->tired>100||
           (unsigned)b->cool>130||(unsigned)b->life>27||!between(b->sx,-6000,6000)||
           !between(b->sz,0,12500)||(unsigned)b->provision>1||!between(b->fanX,-3950,3950)||
           !between(b->fanZ,0,10790)||(unsigned)b->fan>112||(b->fan&&(!(b->fan&96)||!(b->fan&31)||(b->fan&31)>16||
           card(b->id)->attack!=FAN))||
           (unsigned)b->intent>MEDIATE||(unsigned)b->variant>999||
           !between(b->dx,-410,410)||!between(b->dz,-410,410)||(unsigned)b->struck>3||
           (unsigned)b->choose>12||(unsigned)b->rest>570||(unsigned)b->dig>=44)return 0;
    }
    return 1;
}
