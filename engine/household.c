// A named pair lives at a survey address. Only the occupied farm needs
// a motor simulation. Its durable record stays in the same slot as its
// furniture. Returning to a place never creates a second pantry.
#include "trail.h"
#include "field.h"
#include <string.h>

enum { FRUIT_IDX=0, COIN_IDX=4, ROOM=18, COINS=200, MAX_REL=60 };
enum { MADE=1, ATE, SLEPT, SOLD, BOUGHT, HELLO, TALKED, DONATED, HELPED,
       THANKS, VISITOR_SALE, GREETING, DISSENT, REUNION, TRADER_SALE, VISITOR_HELP };
static int min(int a,int b){return a<b?a:b;}
static int max(int a,int b){return a>b?a:b;}
static int bound(int n,int lo,int hi){return max(lo,min(hi,n));}
static int mag(int a){return a<0?-a:a;}
static int dist(int x,int z,int u,int v){
    int a=mag(x-u),b=mag(z-v);
    return max(a,b)+min(a,b)*3/8;
}
static void bump(int32_t *p){if(*p<MAX_TICK)++*p;}
static void adjust(int32_t *p,int delta){*p=bound(*p+delta,-20,MAX_REL);}
static int side(int i){return i?1:-1;}
static unsigned identity(int x,int z,int i){
    // Distinct low bits also separate coats on neighbouring siblings.
    return 1+(seeded_draw(0xc071a9u,(unsigned)x,(unsigned)z)&0x3fffffffu)+i;
}
static int job(int x,int z,int i){
    static const int first[]={0,3,1,1,0,2};
    int a=first[garden_stead(x,z)];
    return i?(a+1+(int)(identity(x,z,1)/4%3))%4:a;
}
static int county(const Patch *p){
    int x=p->i+20*768,z=p->j+12*768;
    if((unsigned)x>=40*768u||(unsigned)z>=25*768u)return 0;
    return 1+x/768+40*(z/768);
}
static Homestead *local(void){return &g.homes.records[g.homes.active-1];}
static const Patch *site(void){return &g.atlas.records[g.homes.active-1];}
static int role(int i){return job(site()->i,site()->j,i);}
static unsigned seed(int i){return identity(site()->i,site()->j,i);}
// The siblings have successive appearance keys. Mix them before
// deriving pace, sociability and patience so they need not act in sync.
static unsigned traits(int i){return seeded_draw(0x73656c66u,seed(i),0);}
static int patience(int i){return (int)(traits(i)%100);}
static County *store(int n){return &g.caravan.county[n-1];}
static int reserve(int good){return good==FRUIT_IDX?2:1;}
static void revise(void){g.homes.serial=(g.homes.serial+1)&MAX_TICK;}
static void report(int event,int who,int other,int kind,int count){
    Households *h=&g.homes;
    h->speaker=who;h->partner=other;h->event=event;h->good=kind;h->qty=count;h->when=g.tick;
    bump(&h->calls);
    g.events|=CHANGE;
}
static void set(Host *p,int action,int span){
    p->action=action;p->age=0;p->span=span;p->vx=p->vz=p->stuck=0;
}
static void init(Homestead *f,const Patch *p){
    *f=(Homestead){.day=g.market.day,.cash=6+(int)(identity(p->i,p->j,0)%9)};
    f->stock[0]=3;
    for(int i=0;i<2;i++){
        unsigned v=identity(p->i,p->j,i)>>(4+7*i);
        f->stock[job(p->i,p->j,i)]+=2+(int)(v%3);
        f->kin[i]=(Kin){.hunger=190+(int)(v%348),.fatigue=65+(int)(v/13%260),
                         .peer=2+(int)(v/71%10)};
    }
}
static int active_slot(void){
    int n=g.atlas.active;
    if(!g.caravan.ready||!g.walk.site||!n||g.flags)return 0;
    const Patch *p=&g.atlas.records[n-1];
    return p->road||!county(p)?0:n;
}
static void enter(int slot){
    Households *h=&g.homes;
    h->active=slot;h->event=h->request=h->wait=h->address=0;
    memset(h->live,0,sizeof h->live);
    revise();
    if(!slot)return;
    h->ready=1;
    h->address=garden_address(slot-1);
    Homestead *f=local();
    if(!f->visits)init(f,site());
    bump(&f->visits);
    for(int i=0;i<2;i++){
        Host *p=h->live+i;
        p->x=side(i)*2100;p->z=6200;p->tx=0;p->tz=7580;
        p->focus=-1;p->commodity=role(i);
        p->company=200+(int)((traits(i)>>16)%230);
        set(p,H_IDLE,8+11*i);
    }
    if(f->visits>1){
        int b=0,who=0;
        for(int i=0;i<2;i++)for(int j=0;j<2;j++){
            if(f->kin[i].trust[j]>f->kin[b].trust[who]){b=i;who=j;}
        }
        if(f->kin[b].trust[who]>=4)report(REUNION,b,who+2,0,0);
    }
    g.events|=CHANGE;
}
// Farm-to-county trades use the same reserve, price bands, available
// credit and physical stores as visitor purchases. No promise of a sale.
static int transact(Homestead *f,County *c,int j,int sell){
    int unit=county_price(c,j);
    if(sell){
        unit=max(1,unit-1);
        if(f->stock[j]<=reserve(j)||c->cash<unit||c->stock[j]>=31||f->cash+unit>COINS)return 0;
        --f->stock[j];consign_debit((int)(f-g.homes.records)+1,j,-1);
        ++c->stock[j];c->cash-=unit;f->cash+=unit;
    }else{
        if(c->stock[j]<=2||f->cash<unit||f->stock[j]>=ROOM||c->cash+unit>220)return 0;
        --c->stock[j];++f->stock[j];c->cash+=unit;f->cash-=unit;
    }
    bump(&f->sales);
    return unit;
}
// A worker can give up a shift to glean windfalls. Cash and a stocked
// store make buying cheaper. An empty store makes the same labour vital.
// Use the same opportunity cost on a detailed visit and at a distant dawn.
static int gleaning(const Homestead *f,const County *c,int i){
    if(f->stock[0]>=2)return 0;
    const Kin *a=f->kin+i,*b=f->kin+1-i;
    int urgency=max(a->hunger,b->hunger)/10;
    int buy=c->stock[0]>2&&c->cash<216&&f->cash>=county_price(c,0);
    return urgency+(buy?0:42)+(f->stock[0]?0:22)-a->fatigue/32;
}
static int make(Homestead *f,County *c,int good,int skill){
    // Drought directly reduces fruit and reed yields. Assistance saves
    // the marginal lot. The best prepared hand is still limited by space.
    int n=1+(skill>=2)+(skill>=5)-(good<=1&&c->dry>=4);
    if(good==0&&c->dry==7&&skill<2)n=0;
    n=min(ROOM-f->stock[good],n);
    f->stock[good]+=n;
    f->yielded=min(MAX_TICK,f->yielded+n);
    return n;
}
// A yard hears one rotating local offer as well as its previous partner.
// No all-pairs search. Preferred suppliers can extend help when the
// buyer has nothing left, and a bad season can erode that confidence.
static void remember_partner(Homestead *f,int partner,int gain){
    if(f->link!=partner){f->link=partner;f->credit=0;}
    adjust(&f->credit,gain);bump(&f->swaps);
}
static void neighbours(int buyer,int candidate){
    Homestead *f=g.homes.records+buyer-1;
    int best=0,seller=0,good=0,cost=0;
    for(int k=0;k<2;k++){
        int who=k?candidate:f->link;
        if(!who||who==buyer)continue;
        Homestead *b=g.homes.records+who-1;
        for(int j=0;j<4;j++){
            int diff=b->stock[j]-f->stock[j],familiar=b->link==buyer&&b->credit>=4;
            if(diff<2||b->stock[j]<=reserve(j)||f->stock[j]>=4)continue;
            int price=1+(!familiar&&b->stock[j]<4);
            if(!j&&familiar&&!f->cash&&b->stock[j]>=4)price=0;
            if(price>f->cash||price+b->cash>COINS)continue;
            int score=diff+(!j&&f->stock[0]<2?12:0)+(who==f->link?f->credit/4:0);
            if(score>best){best=score;seller=who;good=j;cost=price;}
        }
    }
    if(seller){
        Homestead *b=g.homes.records+seller-1;
        --b->stock[good];consign_debit(seller,good,-1);
        ++f->stock[good];f->cash-=cost;b->cash+=cost;
        remember_partner(f,seller,cost?2:5);
        remember_partner(b,buyer,cost?2:1);
        bump(&g.homes.paid);
        if(g.homes.active==buyer||g.homes.active==seller)revise();
    }else if(f->link&&!f->stock[0])adjust(&f->credit,-1);
}
// A distant day settles in stable atlas order. Unvisited farms contribute
// through county totals. Remembered farms produce, feed and trade once
// per dawn. They cannot replay a year's harvest by crossing a threshold.
void household_dawn(void){
    Households *h=&g.homes;
    int partners[1000]={0};
    for(int q=0;q<g.atlas.count;q++){
        int n=(q+g.market.day)%g.atlas.count;
        Homestead *f=h->records+n;
        if(!f->visits||f->day>=g.market.day)continue;
        int cell=county(g.atlas.records+n)-1;
        neighbours(n+1,partners[cell]);
        partners[cell]=n+1;
    }
    for(int n=0;n<g.atlas.count;n++){
        Homestead *f=h->records+n;
        if(!f->visits||f->day>=g.market.day)continue;
        f->day=g.market.day;
        Patch *patch=g.atlas.records+n;
        // The previous day's standing crop settles exactly once, before
        // the next shift. No turn of the camera can repeat the harvest.
        int straw=min(ROOM-f->stock[3],straw_lots(county(patch)-1,f->day-1,patch->i,patch->j));
        f->stock[3]+=straw;
        f->yielded=min(MAX_TICK,f->yielded+straw);
        if(n+1==h->active&&straw){revise();g.events|=CHANGE;}
        // Charge only the part of the day the detailed motor did not run.
        // Each resident has one potential distant work block. A shift must
        // fit in the remaining time. Crossing the threshold just before
        // dawn cannot add another meal or a whole day's trade.
        int unseen=6000-g.consign.work[n];
        g.consign.work[n]=0;
        if(unseen<180)continue;
        County *c=store(county(patch));
        for(int k=0;k<2;k++){
            int i=(g.market.day+k)%2,j=job(patch->i,patch->j,i);
            Kin *a=f->kin+i,*b=f->kin+1-i;
            a->hunger=min(1000,a->hunger+340*unseen/6000);
            a->fatigue=max(0,a->fatigue-310*unseen/6000);
            unsigned shift=180+garden_draw(identity(patch->i,patch->j,i),g.market.day+174u)%5821;
            if(shift>(unsigned)unseen)continue;
            int food=gleaning(f,c,i)>84;
            if((a->hunger<940||food)&&a->fatigue<690){
                int help=a->peer>=10&&b->hunger<500;
                int skill=1+help+(int)(garden_draw(identity(patch->i,patch->j,i),g.market.day)%3);
                // A gleaner replaces normal production for the day.
                make(f,c,food?FRUIT_IDX:j,skill);
                a->fatigue+=food?260:190;
            }
            if(f->stock[j]>reserve(j)+1&&transact(f,c,j,1))bump(&h->offscreen);
            if(f->stock[0]<2&&transact(f,c,FRUIT_IDX,0))bump(&h->offscreen);
            if(f->stock[0]&&a->hunger>=370){
                --f->stock[0];consign_debit(n+1,0,i);
                a->hunger=max(0,a->hunger-480);
                if(j!=FRUIT_IDX&&job(patch->i,patch->j,1-i)==FRUIT_IDX)adjust(&a->peer,1);
            }else if(a->hunger>850)adjust(&a->peer,-1);
        }
    }
}
// An arriving traveller first gives this remembered farm an opportunity
// to supply its bid. Then the trader clears against the updated quote.
void household_delivery(int id){
    Trader *t=&g.caravan.trader[id];
    int address=0;
    for(int n=0;n<g.atlas.count;n++){
        Homestead *f=g.homes.records+n;
        if(!f->visits||county(g.atlas.records+n)!=t->county)continue;
        if(!address)address=caravan_get(TRADER_BASE+32*id+5);
        if(garden_address(n)!=address)continue;
        int j=t->target;
        if(transact(f,store(t->county),j,1)){
            bump(&g.homes.neighbour);
            if(g.homes.active==n+1){
                int who=role(1)==j;
                report(TRADER_SALE,who,4+id,j,1);
                revise();
            }
        }
        break;
    }
}

static int value(const Homestead *f,int i,int who){
    int j=role(i),qty=f->stock[j];
    return max(1,2+(qty<=2)+(qty<=4)-(f->kin[i].trust[who]>=6));
}
static int blocked(const Homestead *f,int i,int who){
    int j=role(i),cost=value(f,i,who);
    if(f->stock[j]<=reserve(j))return 1;
    if(g.progress.bag[COIN_IDX]<cost)return 2;
    if(g.progress.bag[j]>=999||f->cash+cost>COINS)return 3;
    return 0;
}
static void bond(Kin *a,int who,int esteem,int regard){
    adjust(a->trust+who,esteem);adjust(a->regard+who,regard);
}
// Greeting, offering a fruit, and buying from the worker's own stock.
// A visitor can make an approach, never dictate the next work decision.
int household_intent(int intent){
    if(intent<FIRST_HOUSEHOLD||intent>LAST_HOUSEHOLD)return 0;
    Households *h=&g.homes;
    if(!h->active||g.flags||gathering(g.walk.path.phase)||g.practice)return 1;
    int n=intent-FIRST_HOUSEHOLD,i=n/6,who=n/3%2,action=n%3;
    Homestead *f=local();
    Host *p=h->live+i;
    Kin *a=f->kin+i;
    int32_t *bag=g.progress.bag;
    int j=role(i);
    // An occupied doorway must never become a place to stop and talk.
    if(p->cool>0 || (p->z<4300&&p->z> -2150))return 1;
    if(action==2){
        if(blocked(f,i,who))return 1;
        int cost=value(f,i,who);
        --f->stock[j];consign_debit(h->active,j,-1);
        ++bag[j];f->cash+=cost;bag[COIN_IDX]-=cost;
        bump(&f->sales);bump(&p->trades);bond(a,who,1,2);
        report(VISITOR_SALE,i,2+who,j,cost);
        p->commodity=j;p->load=1;
        set(p,H_TRADE,43);
    }else if(action==1){
        if(!bag[FRUIT_IDX])return 1;
        int urgent=a->hunger>=500||f->stock[0]<2;
        if(f->stock[0]>=ROOM&&a->hunger<300)return 1;
        --bag[0];bump(&p->received);bump(&f->gifts);
        consign_gift(h->active,i,who,a->hunger>=300);
        if(a->hunger>=300){a->hunger=max(0,a->hunger-460);bump(&p->meals);}
        else ++f->stock[0];
        bond(a,who,urgent?9:6,2);
        report(THANKS,i,2+who,0,1);
        p->commodity=0;p->load=1;
        set(p,H_RECEIVE,55);
    }else{
        // Repeated calls to someone who is trying to rest have a cost.
        int tired=p->action==H_REST&&a->fatigue>510;
        bond(a,who,tired?-2:a->trust[who]<5?2:0,tired?0:1);
        report(tired?DISSENT:GREETING,i,2+who,0,0);
        p->load=0;set(p,tired?H_IDLE:H_GREET,44);
    }
    p->cool=52;p->company=0;p->focus=who+2;
    p->tx=g.walk.agent[who].x;p->tz=g.walk.agent[who].z;
    p->last=p->goal=p->action;
    revise();
    g.record^=(n+1)<<12;
    g.events|=ACCEPT|CHANGE|AWARD;
    return 1;
}
static void point(int target,int *x,int *z){
    if(target<2){*x=g.homes.live[target].x;*z=g.homes.live[target].z;}
    else {*x=g.walk.agent[target-2].x;*z=g.walk.agent[target-2].z;}
}
static int reach(const Host *p){
    if(p->focus<0)return 0;
    int x,z;point(p->focus,&x,&z);
    return dist(p->x,p->z,x,z);
}
static void direction(Host *p){
    int x,z;point(p->focus,&x,&z);
    // Keep a social distance. Only use the centre aisle in the house.
    int offset=p->x<=x?-1:1;
    if(z<4200){
        p->tx=side(p==g.homes.live+1)*1520;p->tz=5310;
        if(z< -2250&&mag(x)<1300){p->tx=bound(x+offset*960,-840,840);p->tz=-2570;}
    }else{
        p->tx=bound(x+offset*1040,-2760,2760);
        p->tz=min(10400,max(4550,z));
    }
}
typedef struct {int score,action,target,good;} Wish;
static void prefer(Wish *best,int score,int act,int who,int good){
    if(score>best->score)*best=(Wish){score,act,who,good};
}
static int span(int goal,int temperament){
    static const int steps[]={29,240,94,70,146,62,41,53,65,77,51};
    return steps[goal]+temperament%20;
}
// An offer is just one candidate in a utility comparison. A tired host
// may miss a profitable sale. A familiar guest can displace a chore.
static void choose(Homestead *f,int i){
    Host *p=g.homes.live+i,*other=g.homes.live+1-i;
    Kin *a=f->kin+i,*b=f->kin+1-i;
    County *c=store(county(site()));
    int j=role(i),stock=f->stock[j],temperament=patience(i);
    unsigned r=garden_draw(seed(i),f->visits*53u+(unsigned)p->choices*147u+g.market.day);
    int sociable=(int)(traits(i)>>11)%32;
    int tired=a->fatigue/20,craving=a->hunger/19;
    int need=county_price(c,j),surplus=stock-reserve(j);
    Wish w={8,H_IDLE,-1,j};
    if(stock<ROOM)prefer(&w,56+need*6-stock*5+tired/5+(int)(r%22)-
        (p->last==H_WORK?35:0)-(c->dry>=4&&j<2?18:0),H_WORK,-1,j);
    int food=gleaning(f,c,i);
    if(food>84)prefer(&w,food,H_WORK,-1,FRUIT_IDX);
    if(f->stock[0])prefer(&w,a->hunger/6-35+(int)(r>>4)%12,H_EAT,-1,0);
    prefer(&w,a->fatigue/6-39+(int)(r>>9)%14,H_REST,-1,j);
    if(surplus>0&&c->cash&&c->stock[j]<31&&f->cash<COINS-3)
        prefer(&w,6+min(8,surplus)*9+need*5+(int)((r>>5)%17)-(p->last==H_TRADE?28:0),H_TRADE,-1,j);
    if(f->stock[0]<2&&c->stock[0]>2&&f->cash>=county_price(c,0)&&c->cash<216)
        prefer(&w,82+craving-f->stock[0]*18,H_TRADE,-1,0);
    int friendScore=a->peer/2+sociable+min(41,p->company/12);
    if(b->hunger>490&&b->hunger>a->hunger+90&&f->stock[0])
        prefer(&w,friendScore+b->hunger/14,H_SHARE,1-i,0);
    if(other->action==H_WORK && a->peer>=0)
        prefer(&w,friendScore+24+b->fatigue/24+(int)(r%13),H_HELP,1-i,other->commodity);
    if(p->company>175&&other->action!=H_REST&&other->action!=H_WALK)
        prefer(&w,friendScore+min(30,p->company/23)-(p->last==H_CHAT?24:0),H_CHAT,1-i,j);
    for(int who=0;who<2;who++){
        const Walker *v=&g.walk.agent[who];
        int d=dist(p->x,p->z,v->x,v->z);
        if(v->z<4250||gathering(g.walk.path.phase)||p->company<145)continue;
        int warmth=a->trust[who],interest=12+sociable+min(37,p->company/10)+min(35,warmth*3)
            -d/340+(int)((r>>(6+who*4))%17)+consign_interest(g.homes.active,i,who);
        if(warmth>=5&&surplus>=2&&g.progress.bag[j]<999&&p->company>260&&a->hunger<690)
            prefer(&w,interest+13,H_SHARE,2+who,j);
        prefer(&w,interest,H_GREET,2+who,j);
    }
    bump(&p->choices);
    p->focus=w.target;p->goal=w.action;p->commodity=w.good;
    p->load=(w.action==H_TRADE&&w.good==j&&surplus>0)||w.action==H_SHARE;
    if(w.target>=0)direction(p);
    else if(w.action==H_WORK){p->tx=side(i)*2650;p->tz=8100;}
    else if(w.action==H_TRADE){p->tx=side(i)*1350;p->tz=5570;}
    else if(w.action==H_IDLE){p->tx=side(i)*(1320+(int)(r%1600));p->tz=4820+(int)(r%5000);}
    else {
        int indoors=(a->fatigue>580||c->dry>4||r%3==0)&&other->z>4200&&other->tz>4000;
        p->tx=side(i)*(indoors?660:2900);p->tz=indoors?-2650:5250;
        if(!farm_clear(p->tx,p->tz)){p->tx=side(i)*2900;p->tz=5250;}
    }
    if(dist(p->x,p->z,p->tx,p->tz)<135&&(w.target<0||reach(p)<1850))set(p,w.action,span(w.action,temperament));
    else set(p,H_WALK,240);
}
static void finish(Homestead *f,int i){
    Host *p=g.homes.live+i,*other=g.homes.live+1-i;
    Kin *a=f->kin+i,*b=f->kin+1-i;
    County *c=store(county(site()));
    int j=p->commodity,target=p->focus,who=target-2;
    p->last=p->action;
    int contact=target>=0&&reach(p)<1880;
    if(p->action==H_WORK){
        int n=make(f,c,j,1+(int)(garden_draw(seed(i),p->choices)%3)+(p->helped?2:0));
        p->helped=0;bump(&p->chores);
        a->fatigue=min(1000,a->fatigue+(j==FRUIT_IDX&&role(i)!=j?132:96));
        report(MADE,i,-1,j,n);
    }else if(p->action==H_EAT&&f->stock[0]){
        --f->stock[0];consign_debit(g.homes.active,0,i);
        a->hunger=max(0,a->hunger-570);bump(&p->meals);
        report(ATE,i,-1,0,1);
    }else if(p->action==H_REST){
        a->fatigue=max(0,a->fatigue-680);bump(&p->rests);
        report(SLEPT,i,-1,0,0);
    }else if(p->action==H_TRADE&&target==-1){
        int sell=p->load;
        int amount=transact(f,c,j,sell);
        if(amount){
            g.market.serial=(g.market.serial+1)&MAX_TICK;
            bump(&p->trades);
            report(sell?SOLD:BOUGHT,i,-1,j,amount);
        }
    }else if(p->action==H_SHARE&&contact&&f->stock[j]>(who<0?0:reserve(j))){
        if(who<0){
            --f->stock[0];consign_debit(g.homes.active,0,1-i);
            b->hunger=max(0,b->hunger-460);bump(&other->meals);
            adjust(&b->peer,5);adjust(&a->peer,1);
            p->company=other->company=0;
            bump(&f->gifts);report(DONATED,i,target,0,1);
        }else if(g.progress.bag[j]<999){
            --f->stock[j];consign_debit(g.homes.active,j,-1);
            ++g.progress.bag[j];bond(a,who,1,6);
            p->company=0;bump(&f->gifts);bump(&g.homes.encounters);
            report(DONATED,i,target,j,1);
        }
    }else if(p->action==H_CHAT&&contact){
        int tired=b->fatigue>=700;
        adjust(&a->peer,tired?-1:1);adjust(&b->peer,tired?-2:2);
        p->company=other->company=0;bump(&p->talks);
        report(tired?DISSENT:TALKED,i,target,j,0);
    }else if(p->action==H_HELP&&contact){
        // The assisting hand still completes one unit if the lead worker
        // has finished and hasn't left the bench yet.
        if(other->action==H_WORK&&other->commodity==j)other->helped=1;
        else make(f,c,j,1);
        a->fatigue=min(1000,a->fatigue+55);
        adjust(&a->peer,1);adjust(&b->peer,3);p->company=0;
        report(HELPED,i,target,j,0);
    }else if(p->action==H_GREET&&contact&&who>=0){
        bond(a,who,1,2);bump(&p->talks);bump(&g.homes.encounters);
        p->company=0;report(HELLO,i,target,j,0);
    }
    p->load=0;
    revise();
}

// Pip and Brin also choose whom to seek. Help received is remembered
// separately from each worker's opinion of the guest.
void household_yard(int who,int *x,int *z){
    if(!g.homes.active||g.homes.active!=active_slot())return;
    Homestead *f=local();
    int pick=-1,best=2;
    for(int i=0;i<2;i++){
        Host *p=&g.homes.live[i];
        int score=f->kin[i].regard[who]+(p->focus==2+who?6:0);
        if(p->z>=4400&&score>best){best=score;pick=i;}
    }
    if(pick<0)return;
    Host *p=&g.homes.live[pick];
    *x=bound(p->x+(p->x>0?-1100:1100),-2800,2800);*z=bound(p->z,4520,10250);
}
int household_door(void){
    if(!g.homes.active||g.homes.active!=active_slot())return 0;
    for(int i=0;i<2;i++){
        Host *p=&g.homes.live[i];
        if(p->z>=-2110&&p->z<615)return 1;
        if(p->action==H_WALK&&((p->z>=0&&p->tz<0&&p->z<2800)||(p->z<0&&p->tz>0)))return 1;
    }
    return 0;
}
static int gap(int x,int z){
    for(int j=0;j<2;j++){
        const Walker *q=&g.walk.agent[j];
        int dx=x-q->x,dz=z-q->z;
        if(dx*dx+dz*dz<755*755)return 0;
    }
    return 1;
}
static void move(Host *p,Host *other,int i){
    if(p->focus>=0)direction(p);
    int x=p->tx,z=p->tz;
    int inside=p->z> -2150&&p->z<4250;
    if(!inside && (p->focus<0?dist(p->x,p->z,x,z)<145:reach(p)<1340)){
        set(p,p->goal,span(p->goal,patience(i)));return;
    }
    if(!inside && (p->age>=p->span||p->stuck>=28||(p->focus>=0&&dist(p->x,p->z,x,z)<145&&reach(p)>=1850))){
        p->load=0;p->focus=-1;set(p,H_IDLE,14);return;
    }
    if(g.walk.open<1000){
        if(z<0&&p->z>0){z=980;x=0;}
        if(z>0&&p->z<0){z=-2350;x=0;}
    }
    // Give the stair to a resident who is already using it. A worker
    // under the lintel can retreat rather than trap two opposing queues.
    if(!inside&&((p->z>=4250&&z<0)||(p->z<=-2150&&z>0))){
        for(int j=0;j<2;j++){
            const Walker *v=&g.walk.agent[j];
            if(v->z<4470&&v->z> -2220){
                x=side(i)*1480;z=p->z>0?5310:-3370;
            }
        }
    }
    if(inside&&p->stuck>18){
        p->tz=p->tz>0?-2840:4960;p->tx=p->tz<0?side(i)*825:side(i)*1410;
        p->focus=-1;p->goal=H_IDLE;p->stuck=0;
    }
    int vx=0,vz=0;
    if(farm_route(p,other,&x,&z)){
        int speed=59+(int)(traits(i)>>7)%16-(p->load?8:0);
        int d=max(2*speed,dist(p->x,p->z,x,z));
        vx=(x-p->x)*speed/d;vz=(z-p->z)*speed/d;
    }
    vx=bound(vx,p->vx-18,p->vx+18);vz=bound(vz,p->vz-18,p->vz+18);
    for(int axis=0;axis<2;axis++){
        int u=p->x+(axis?0:vx),v=p->z+(axis?vz:0);
        if(!(mag(u)>2860&&v>7230&&v<8970)&&farm_clear(u,v)&&dist(u,v,other->x,other->z)>=949&&gap(u,v)&&
           (g.walk.open==1000||v>=620||v<=-2120)){p->x=u;p->z=v;}
        else if(axis)vz=0;
        else vx=0;
    }
    p->vx=vx;p->vz=vz;
    p->stuck=mag(vx)+mag(vz)<5?min(255,p->stuck+1):0;
}
void household_step(void){
    int slot=active_slot();
    Households *h=&g.homes;
    if(slot!=h->active)enter(slot);
    if(!slot||g.substep)return;
    g.consign.ready=1;
    if(g.consign.work[slot-1]<6000)++g.consign.work[slot-1];
    Homestead *f=local();
    for(int i=0;i<2;i++){
        Host *p=h->live+i;
        Kin *a=f->kin+i;
        if(p->cool)--p->cool;
        p->company=min(1000,p->company+1);
        p->age=min(999,p->age+1);
        if(!(g.tick%(i?4:5)))a->hunger=min(1000,a->hunger+1);
        if(!(g.tick%6)&&p->action!=H_REST)a->fatigue=min(1000,a->fatigue+1);
        if(p->action==H_WALK)move(p,h->live+1-i,i);
        else if(p->age>=p->span){
            finish(f,i);
            choose(f,i);
        }
        if(p->action==H_WORK&&!p->helped)for(int j=0;j<2;j++){
            const Walker *v=&g.walk.agent[j];
            if(v->goal==LOOK_AROUND&&a->regard[j]>=3&&dist(p->x,p->z,v->x,v->z)<1450){
                p->helped=1;bond(a,j,3,1);bump(&h->encounters);report(VISITOR_HELP,i,j+2,p->commodity,0);
                break;
            }
        }
    }
}

static int host_field(int i,int key){
    Host *p=&g.homes.live[i];
    Homestead *f=local();
    Kin *a=f->kin+i;
    int x=p->tx,z=p->tz;
    if(p->action!=H_WALK){
        if(p->focus>=0)point(p->focus,&x,&z);
        else if(p->action==H_WORK){x=side(i)*3420;z=8100;}
        else {x=0;z=p->z+970;}
    }
    switch(key){
    case 0:return seed(i);case 1:return role(i);case 2:return p->action;
    case 3:return p->x;case 4:return p->z;case 5:return p->vx;case 6:return p->vz;
    case 7:return x;case 8:return z;case 9:return p->age;case 10:return p->span;
    case 11:return p->focus;case 12:return p->commodity;case 13:return p->load;
    case 14:return a->hunger;case 15:return a->fatigue;case 16:return a->peer;
    case 17:case 18:return a->trust[key-17];case 19:case 20:return a->regard[key-19];
    case 21:return p->chores;case 22:return p->talks;case 23:return p->trades;case 24:return p->meals;
    case 25:case 26:return value(f,i,key-25)+256*blocked(f,i,key-25);
    case 27:return p->goal;case 28:return p->rests;case 29:return p->helped;
    case 30:return p->cool?p->cool:p->z<4300&&p->z> -2150?1:0;
    case 31:return patience(i);
    default:return 0;
    }
}
static int distant(int id,int key){
    const Trader *t=g.caravan.trader+id;
    if(!g.caravan.ready||(t->phase!=BARGAIN&&t->phase!=LAYOVER&&t->phase!=ROAD_OUT&&t->phase!=ROAD_IN))return 0;
    int packed=caravan_get(TRADER_BASE+32*id+5);
    if(!packed)return 0;
    int x=((packed>>15)&32767)-16384,z=(packed&32767)-16384;
    int i=job(x,z,1)==t->target;
    switch(key){
    case 0:case 1:return identity(x,z,key);
    case 2:case 3:return job(x,z,key-2);
    case 4:return side(i)*1350;
    case 5:return 5570;
    case 6:return i;
    case 7:return t->phase==BARGAIN?H_TRADE:H_IDLE;
    default:return 0;
    }
}
int household_get(int field){
    Households *h=&g.homes;
    if(field>=FAR_HOST_BASE&&field<HOUSEHOLD_READY)
        return distant((field-FAR_HOST_BASE)/8,(field-FAR_HOST_BASE)%8);
    if(!h->ready)return 0;
    if(field>=HOUSEHOLD_READY){
        switch(field){
        case HOUSEHOLD_READY:return 1;case HOUSEHOLD_SERIAL:return h->serial;
        case 954:return h->offscreen;case 955:return h->neighbour;case 956:return h->encounters;
        case 957:return h->calls;
        case 958:if(h->active&&local()->link){
            const Patch *p=g.atlas.records+local()->link-1;
            return identity(p->i,p->j,0);
        }return 0;
        case 959:return h->active?local()->credit:h->paid;
        default:return 0;
        }
    }
    if(!h->active)return 0;
    if(field>=HOST_BASE)return host_field((field-HOST_BASE)/32,(field-HOST_BASE)%32);
    Homestead *f=local();
    switch(field){
    case HOUSEHOLD_ACTIVE:return 1;case HOUSEHOLD_ADDRESS:return h->address;
    case HOUSEHOLD_COUNTY:return county(site());case HOUSEHOLD_VISITS:return f->visits;
    case 852:case 853:case 854:case 855:return f->stock[field-852];
    case HOUSEHOLD_CASH:return f->cash;case HOUSEHOLD_SALES:return f->sales;
    case HOUSEHOLD_EVENT:return h->event;case HOUSEHOLD_ACTOR:return h->speaker;
    case HOUSEHOLD_PARTNER:return h->partner;case HOUSEHOLD_GOOD:return h->good;
    case HOUSEHOLD_AMOUNT:return h->qty;case HOUSEHOLD_WHEN:return h->when;
    default:return 0;
    }
}
uint32_t household_record(void){
    Households *h=&g.homes;
    if(!h->ready)return 0;
    unsigned v=(unsigned)h->serial*251u+(unsigned)h->offscreen*17u+(unsigned)h->paid*257u+h->active;
    if(h->active){
        const Homestead *f=local();
        for(int i=0;i<2;i++){
            const Host *p=&h->live[i];
            v=(v^(unsigned)(p->x+8192*p->z+31*p->action+89*p->goal+17*p->age))*16777619u;
            v^=(unsigned)(f->kin[i].peer+73*f->kin[i].trust[0]+631*f->kin[i].trust[1]);
        }
        v^=(unsigned)(f->cash+256*f->stock[0]+8192*f->stock[1]+262144*f->stock[2]+8388608*f->stock[3]);
    }
    return (v^(v>>12))&0xfffffu;
}
int household_valid(const Garden *s){
    const Households *h=&s->homes;
    if(h->ready!=1||!s->caravan.ready||!s->atlas.count||s->flags||
       (unsigned)h->active>(unsigned)s->atlas.count||(unsigned)h->serial>MAX_TICK||
       (unsigned)h->event>VISITOR_HELP||(unsigned)h->speaker>1||h->partner< -1||h->partner>6||
       (unsigned)h->good>3||(unsigned)h->qty>6||(unsigned)h->when>(unsigned)s->tick||
       (unsigned)h->calls>MAX_TICK||(unsigned)h->encounters>MAX_TICK||
       (unsigned)h->offscreen>MAX_TICK||(unsigned)h->neighbour>MAX_TICK||(unsigned)h->paid>MAX_TICK||h->request||h->wait)return 0;
    int n=s->atlas.active;
    if(!s->walk.site||!n||s->atlas.records[n-1].road||!county(s->atlas.records+n-1))n=0;
    if(h->active!=n)return 0;
    if(!n){
        Host empty={0};
        if(h->address||h->event||memcmp(h->live,&empty,sizeof empty)||memcmp(h->live+1,&empty,sizeof empty))return 0;
    }else{
        const Patch *p=s->atlas.records+n-1;
        if(h->address!=(0x40000000|((p->i+16384)<<15)|(p->j+16384)))return 0;
        for(int i=0;i<2;i++){
            const Host *a=h->live+i;
            if(a->x< -4000||a->x>4000||a->z< -6000||a->z>11000||
               a->tx< -4000||a->tx>4000||a->tz< -6000||a->tz>12000||
               a->vx< -75||a->vx>75||a->vz< -75||a->vz>75||
               (unsigned)a->action>H_RECEIVE||(unsigned)a->age>999||a->span<1||a->span>240||
               (a->action!=H_WALK&&a->age>=a->span)||(unsigned)a->goal>H_RECEIVE||
               a->focus< -1||a->focus>3||a->focus==i||(unsigned)a->commodity>=4||
               (unsigned)a->load>1||(unsigned)a->stuck>255||(unsigned)a->last>H_RECEIVE||
               (unsigned)a->cool>52||(unsigned)a->company>1000||(unsigned)a->helped>1||
               (unsigned)a->choices>MAX_TICK||(unsigned)a->chores>MAX_TICK||
               (unsigned)a->talks>MAX_TICK||(unsigned)a->trades>MAX_TICK||
               (unsigned)a->meals>MAX_TICK||(unsigned)a->received>MAX_TICK||(unsigned)a->rests>MAX_TICK)return 0;
        }
    }
    int total=0;
    for(int j=0;j<s->atlas.count;j++){
        const Homestead *f=h->records+j;
        if(!f->visits){
            const Homestead blank={0};
            if(j+1==n||memcmp(f,&blank,sizeof blank))return 0;
            continue;
        }
        ++total;
        const Patch *p=s->atlas.records+j;
        if((unsigned)f->link>(unsigned)s->atlas.count||f->link==j+1||f->credit< -20||f->credit>60||
           (!f->link&&f->credit)||!!f->link!=!!f->swaps||(unsigned)f->swaps>MAX_TICK||
           (f->link&&(!h->records[f->link-1].visits||county(p)!=county(s->atlas.records+f->link-1))))return 0;
        if(p->road||!county(p)||(unsigned)f->visits>MAX_TICK||f->day!=s->market.day||
           (unsigned)f->cash>COINS||(unsigned)f->sales>MAX_TICK||
           (unsigned)f->yielded>MAX_TICK||(unsigned)f->gifts>MAX_TICK)return 0;
        for(int q=0;q<4;q++)if((unsigned)f->stock[q]>ROOM)return 0;
        for(int q=0;q<2;q++){
            const Kin *k=f->kin+q;
            if((unsigned)k->hunger>1000||(unsigned)k->fatigue>1000||k->peer< -20||k->peer>MAX_REL)return 0;
            for(int r=0;r<2;r++)if(k->trust[r]< -20||k->trust[r]>MAX_REL||k->regard[r]< -20||k->regard[r]>MAX_REL)return 0;
        }
    }
    return total>0;
}
