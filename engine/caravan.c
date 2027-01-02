// A clearing house per county, shared by every yard in the survey.
// No camera, wall clock, JS randomness, or off-screen per-frame agents.
#include "trail.h"
#include "field.h"

enum { FOOD, STALKS, FUEL, FIBER_LOT, MONEY };
enum { CLERK, FITTER, RUNNER };
enum { MAX_STORE=31, RESERVE=2, MAX_CASH=220, MAX_NEED=1000, HOME_COUNTY=501 };
static const int inputs[3]={3,2,0};
static int smaller(int a,int b){return a<b?a:b;}
static int limit(int n,int max){return n<0?0:n>max?max:n;}
static int absolute(int x){return x<0?-x:x;}
static int distance(int a,int b){
    return absolute((a-1)%40-(b-1)%40)+absolute((a-1)/40-(b-1)/40);
}
static int specialty(int n){return (n/40+n%40*3)%4;}

// Neighbouring counties have a common front and different exposure.
// The dry counter carries a failed harvest into the next day.
int county_sky(int n,int day){
    int band=(n%40)/4+10*(n/40/3);
    unsigned w=garden_draw(1010+band,(unsigned)day)%12;
    return w<5?0:w<8?1:w<10?2:3;
}
static int sky(int n){return county_sky(n,g.market.day);}
int county_price(const County *c,int good){
    int q=c->stock[good];
    return 1+(q<11)+(q<6)+(q<3)+(good==FOOD && (c->dry>=5 || c->hardship>=4));
}
static int want(const County *c){
    if(c->stock[FOOD]<5||c->hardship>2)return FOOD;
    int k=0;
    for(int j=1;j<4;j++)if(c->stock[j]<c->stock[k])k=j;
    return k;
}
static int plenty(const County *c){
    int k=0;
    for(int j=1;j<4;j++)if(c->stock[j]>c->stock[k])k=j;
    return k;
}
int caravan_local(void){
    if(!g.walk.site || g.walk.path.phase==3 || g.walk.path.phase==5)return 0;
    FarmWalk local=g.walk;
    trail_origin(&local);
    int x=local.path.i+20*768,z=local.path.j+12*768;
    return (unsigned)x<40*768u && (unsigned)z<25*768u ? 1+x/768+40*(z/768) : 0;
}
int caravan_price_pressure(int good){
    if(!g.caravan.ready)return 0;
    const County *home=&g.caravan.county[HOME_COUNTY-1];
    return (home->stock[good]<=2 || (good==FOOD && g.caravan.hungry>=250));
}
static void phase(Trader *t,int kind,int ticks){
    t->phase=kind;t->age=0;t->span=ticks;
}
void caravan_start(void){
    Caravan *v=&g.caravan;
    if(v->ready)return;
    *v=(Caravan){.ready=1};
    for(int n=0;n<1000;n++){
        County *c=v->county+n;
        unsigned r=garden_draw(890,n);
        for(int j=0;j<4;j++)c->stock[j]=4+((r>>(4*j))&7)+(j==specialty(n)?8:0);
        c->cash=25+(r>>21)%24;
        c->dry=(r>>16)%4;
    }
    for(int i=0;i<3;i++){
        Trader *t=&v->trader[i];
        t->hunger=230+45*i;
        t->fatigue=130+35*i;
        t->risk=32+24*i;
        t->target=inputs[i];
        // A working morning starts at their respective counters.
        phase(t,AT_STALL,210+170*i+garden_draw(898,i)%84);
    }
}
// Both edges of a sale clear at the same time. A buyer without coin can
// run short even with a surplus just down the road.
static void relay(County *a,County *b){
    int best=-1,spread=0;
    for(int j=0;j<4;j++){
        int diff=a->stock[j]-b->stock[j];
        int score=absolute(diff)+(!j&&diff&&(diff>0?b:a)->hardship?7:0);
        if(score>spread){spread=score;best=j;}
    }
    if(spread<4)return;
    if(a->stock[best]<b->stock[best]){County *swap=b;b=a;a=swap;}
    int margin=a->stock[best]-b->stock[best];
    if(margin<2||a->stock[best]<=RESERVE)return;
    int cost=county_price(a,best),qty=smaller(3,margin/2);
    qty=smaller(qty,smaller(b->cash/cost,(MAX_CASH-a->cash)/cost));
    if(!qty)return;
    a->stock[best]-=qty;b->stock[best]+=qty;
    b->cash-=qty*cost;a->cash+=qty*cost;
    ++g.caravan.relays;
}
void caravan_dawn(void){
    Caravan *v=&g.caravan;
    int day=g.market.day;
    v->rain=v->storms=v->hungry=0;
    for(int n=0;n<1000;n++){
        County *c=v->county+n;
        int weather=sky(n),kind=specialty(n);
        v->rain+=weather==3;
        v->storms+=weather==2;
        c->dry=limit(c->dry+(weather==2?2:weather==1?1:weather==3?-3:-1),7);
        // Harvest, meals and wear. A lit depot and a working well
        // protect the home producers even in a run of failed seasons.
        int food=c->stock[FOOD]+2+(weather==3)+(kind==FOOD?3:0)
            -(c->dry>=4)-(weather==2)+(n==HOME_COUNTY-1&&g.market.pump);
        food-=2+(weather==2)+(n+day)%2;
        c->hardship=limit(c->hardship+(food<0?2:food<3?1:-1),12);
        c->stock[FOOD]=limit(food,MAX_STORE);
        v->hungry+=c->hardship>=4;
        for(int j=1;j<4;j++){
            int yield=(kind==j?3:0)+(day+n+j)%2-(weather==2)-
                (j==STALKS&&c->dry>=4)+(j==FUEL&&n==HOME_COUNTY-1&&g.market.signal);
            c->stock[j]=limit(c->stock[j]+yield-1,MAX_STORE);
        }
        if(c->cash<MAX_CASH && (c->cash<5 || weather==3))++c->cash;
    }
    if(g.homes.ready)household_dawn();
    // Four alternating sets of disjoint neighbours. Every horizontal
    // and vertical link opens once in four days. No row wraps at a border.
    int stride=day&1?1:40,start=(day>>1)&1;
    if(stride==1){
        for(int z=0;z<25;z++)for(int x=start;x<39;x+=2)
            relay(v->county+40*z+x,v->county+40*z+x+1);
    }else{
        for(int z=start;z<24;z+=2)for(int x=0;x<40;x++)
            relay(v->county+40*z+x,v->county+40*(z+1)+x);
    }
}

// Costed route search. Each decision hears a new group of offers, nearby
// yards, the player's most recent exchange, and three personal memories.
// Neither a crop failure nor a familiar stop forces a predetermined trip.
typedef struct {int score,county,sell,buy,amount,reason;} Route;
static void consider(Route *best,const Trader *t,int id,int number){
    if(number<1||number>1000)return;
    const County *c=&g.caravan.county[number-1];
    const int32_t *s=g.market.stock[id];
    int d=distance(HOME_COUNTY,number),w=sky(number-1);
    int risk=(w==2?58:w==1?15:0)*(115-t->risk)/75;
    int sell=id,buy=inputs[id],profit=-100,need=-100,reason=SEEK_STOCK;
    for(int j=0;j<4;j++){
        int surplus=limit(s[j]-(j==id?4:1),6);
        int premium=surplus?county_price(c,j)*8+surplus+(j==id?6:0):-60;
        if(!c->cash)premium-=16;
        if(j==FOOD && c->hardship>=3 && s[j]>3)premium+=id==CLERK?36:12;
        if(premium>profit){sell=j;profit=premium;}
        int shortage=limit((j==id?10:j==inputs[id]?6:2)-s[j],10);
        int hunger=j==FOOD?limit((t->hunger-400)/16,38):0;
        int motivation=shortage*5+hunger+smaller(c->stock[j],14)-county_price(c,j)*6;
        if(j==FOOD && id==CLERK)motivation+=g.market.shortage*12;
        if(c->stock[j]<=RESERVE)motivation-=90;
        if(j==inputs[id])motivation+=8;
        if(motivation>need){buy=j;need=motivation;}
    }
    int amount=limit(s[sell]-(sell==id?3:1),6);
    if(buy==sell)amount=0;
    if(amount&&sell==FOOD&&c->hardship>=3)reason=RELIEF_RUN;
    else if(buy==FOOD && t->hunger>620)reason=SEEK_MEAL;
    else if(amount && profit>need)reason=SELL_SURPLUS;
    int score=need+(amount?profit:0)-risk-d*(120-t->risk+t->fatigue/10)/80;
    // A finite attention bonus draws traders to business along a trail.
    if(number==g.caravan.last_county)score+=22;
    score+=consign_bias(id,number);
    if(number==t->county)score-=17;
    for(int m=0;m<3;m++)if(t->memory[m]==number){
        score+=t->value[m];
        if(t->value[m]>5&&reason==SEEK_STOCK)reason=REVISIT;
    }
    if(score>best->score)*best=(Route){score,number,sell,buy,amount,reason};
}
static void dispatch(Trader *t,int id){
    Market *m=&g.market;
    int32_t *s=m->stock[id];
    if(t->fatigue>690){
        t->reason=KEEP_WATCH;
        phase(t,BEDDOWN,165+t->fatigue/3);
        return;
    }
    if(t->hunger>=620 && s[FOOD]){
        --s[FOOD];++g.caravan.sent;
        t->reason=SEEK_MEAL;
        phase(t,SUPPER,107);
        return;
    }
    Route route={.score=-100000};
    unsigned r=garden_draw(920+id,t->trips+17u*m->day);
    for(int j=0;j<14;j++){
        unsigned v=garden_draw(944+j,r);
        int n=j<8?1+(int)(v%1000):HOME_COUNTY+(int)(v%7)-3+40*((int)(v/7%7)-3);
        consider(&route,t,id,n);
    }
    consider(&route,t,id,g.caravan.last_county);
    consider(&route,t,id,consign_stop(id));
    for(int j=0;j<3;j++)consider(&route,t,id,t->memory[j]);
    // Waiting conserves coin when every road is dangerous.
    if(route.score<0 && t->risk<60 && m->till[id]<4 && t->hunger<680){
        t->reason=AVOID_STORM;phase(t,BEDDOWN,310);return;
    }
    t->county=route.county;
    t->farm=1+(int)(garden_draw(961+id,r)%4096);
    t->good=route.sell;t->target=route.buy;t->load=route.amount;
    t->distance=distance(HOME_COUNTY,t->county);
    t->reason=route.reason;
    t->purse=smaller(m->till[id],10);
    s[t->good]-=t->load;m->till[id]-=t->purse;
    g.caravan.sent+=t->load;
    t->cost=t->gain=t->merchant=t->relief=0;
    t->observed=county_price(g.caravan.county+t->county-1,t->target);
    ++t->trips;
    phase(t,ROAD_OUT,283+10*t->distance+t->fatigue/9+32*sky(t->county-1));
}
static void remember(Trader *t,int value){
    int pos=0;
    while(pos<3&&t->memory[pos]!=t->county)++pos;
    int old=pos<3?t->value[pos]:0;
    for(int j=smaller(2,pos);j>0;--j){
        t->memory[j]=t->memory[j-1];t->value[j]=t->value[j-1];
    }
    t->memory[0]=t->county;
    t->value[0]=limit(24+old/2+value,48)-24;
}
// Quote again on arrival. Keep unsold goods, pay the buyer and seller
// from actual purses, and never duplicate a load to make room for a deal.
static void barter(Trader *t,int id){
    County *c=g.caravan.county+t->county-1;
    if(c->visits<255)++c->visits;
    int n=t->good;
    if(t->load && n==FOOD && c->hardship>=3 && (id==CLERK||c->cash<3)){
        t->relief=smaller(t->load,smaller(3,MAX_STORE-c->stock[n]));
        t->load-=t->relief;c->stock[n]+=t->relief;
        c->hardship=limit(c->hardship-t->relief,12);t->aid+=t->relief;
    }
    int unit=county_price(c,n);
    if(unit>1){
        int sold=smaller(t->load,smaller(c->cash/unit,MAX_STORE-c->stock[n]));
        t->merchant=sold;t->gain=sold*unit;t->purse+=t->gain;
        c->cash-=t->gain;c->stock[n]+=sold;t->load-=sold;
    }
    // The return contract is optional. A lost crop can make a different
    // return load more useful than one at twice the price they heard.
    n=t->target;
    if(c->stock[n]<=RESERVE || county_price(c,n)>t->observed+1)n=plenty(c);
    if(t->hunger>620 && c->stock[FOOD]>RESERVE)n=FOOD;
    unit=county_price(c,n);
    int bought=0;
    if(!t->load&&(!t->merchant||n!=t->good)){
        bought=smaller(limit(c->stock[n]-RESERVE,6),smaller(t->purse/unit,(MAX_CASH-c->cash)/unit));
        t->good=n;t->load=bought;t->cost=bought*unit;
        t->purse-=t->cost;c->stock[n]-=bought;c->cash+=t->cost;
    }
    if(bought||t->merchant||t->relief){
        ++t->trades;
        remember(t,2*bought+t->merchant+2*t->relief-2*unit);
        t->risk=smaller(95,t->risk+3);
    }else{
        ++t->shortfall;t->reason=RETURN_EMPTY;
        remember(t,-21);t->risk=limit(t->risk-11,95);
    }
    if(t->hunger>=680 && t->load&&t->good==FOOD){
        --t->load;++t->meals;t->hunger-=480;
    }
}
static void deposit(Trader *t,int id){
    Market *m=&g.market;
    Caravan *v=&g.caravan;
    County *home=v->county+HOME_COUNTY-1;
    int n=t->good;
    int amount=smaller(60-m->stock[id][n],t->load);
    m->stock[id][n]+=amount;v->received+=amount;t->last=amount;
    int left=t->load-amount,overflow=smaller(left,MAX_STORE-home->stock[n]);
    home->stock[n]+=overflow;v->discarded+=left-overflow;
    m->till[id]=smaller(999,m->till[id]+t->purse);
    t->load=t->purse=0;++t->returned;
    // In lean seasons each trader can sacrifice a sale for a public need.
    if(id==CLERK&&m->shortage&&m->pantry<4&&m->stock[id][FOOD]>2){
        m->stock[id][FOOD]-=2;m->pantry+=2;
        t->aid+=2;v->home_aid+=2;
    }else if(id==FITTER&&!m->pump&&m->stock[id][STALKS]>2&&m->stock[id][FIBER_LOT]){
        m->stock[id][STALKS]-=2;--m->stock[id][FIBER_LOT];m->pump=2;
        v->sent+=3;v->home_aid+=3;t->aid+=3;
    }else if(id==RUNNER&&!m->signal&&m->day>3&&m->stock[id][FUEL]>2){
        --m->stock[id][FUEL];m->signal=1;
        ++v->sent;++v->home_aid;++t->aid;
    }
}
static void transition(Trader *t,int id){
    switch(t->phase){
    case AT_STALL:dispatch(t,id);break;
    case ROAD_OUT:
        if(t->fatigue>730 || (sky(t->county-1)==2 && t->risk<70)){
            t->reason=AVOID_STORM;phase(t,LAYOVER,170);
        }else phase(t,BARGAIN,168);
        break;
    case LAYOVER:t->fatigue/=2;++t->rests;phase(t,BARGAIN,138);break;
    case BARGAIN:
        if(g.homes.ready)household_delivery(id);
        barter(t,id);
        phase(t,ROAD_IN,296+10*t->distance+t->load*12+32*sky(t->county-1));
        break;
    case ROAD_IN:phase(t,UNLOAD,109);break;
    case UNLOAD:
        deposit(t,id);
        phase(t,AT_STALL,257+(int)(garden_draw(970+id,t->returned)%250));
        break;
    case BEDDOWN:
        t->fatigue/=5;++t->rests;
        phase(t,AT_STALL,140);
        break;
    case SUPPER:
        ++t->meals;t->hunger=limit(t->hunger-505,MAX_NEED);
        phase(t,AT_STALL,109);
        break;
    }
}
// Process time in event order even when the keeper sleeps to dawn.
// Ordinary render rate never changes who gets to spend a coin first.
void caravan_tick(int ticks){
    Caravan *v=&g.caravan;
    if(!v->ready)caravan_start();
    int here=caravan_local();
    if(here && g.walk.path.phase==4)v->last_county=here;
    while(ticks>0){
        int elapsed=ticks;
        for(int i=0;i<3;i++){
            Trader *t=v->trader+i;
            elapsed=smaller(elapsed,t->span-t->age);
        }
        for(int i=0;i<3;i++){
            Trader *t=v->trader+i;
            int road=t->phase==ROAD_OUT||t->phase==ROAD_IN;
            int wear=road?(i==FITTER?3:2):8, appetite=road?5+i:11-i;
            t->fatigue=smaller(MAX_NEED,t->fatigue+(t->age+elapsed)/wear-t->age/wear);
            t->hunger=smaller(MAX_NEED,t->hunger+(t->age+elapsed)/appetite-t->age/appetite);
            t->age+=elapsed;
            if(t->age==t->span){
                int old=t->phase;
                transition(t,i);
                // Only economic changes invalidate posted terms. Blinking
                // or resting at a booth cannot cancel a pending purchase.
                if(old==UNLOAD||old==BARGAIN||t->phase==ROAD_OUT||t->phase==SUPPER){
                    g.market.serial=(g.market.serial+1)&MAX_TICK;
                    g.events|=CHANGE;
                }
            }
        }
        ticks-=elapsed;
    }
}
static int order_quote(int order){
    int number=caravan_local();
    if(!number||!g.caravan.ready||g.flags||g.walk.path.phase!=4)return 11*256;
    County *c=g.caravan.county+number-1;
    int sell=order>=4,j=order%4,unit=county_price(c,j);
    const int32_t *bag=g.progress.bag;
    int reason=0;
    if(sell){
        unit=unit>1?unit-1:1;
        if(!bag[j])reason=1;
        else if(c->cash<unit)reason=3;
        else if(bag[MONEY]+unit>999||c->stock[j]==MAX_STORE)reason=4;
    }else{
        if(c->stock[j]<=RESERVE)reason=2;
        else if(bag[MONEY]<unit)reason=1;
        else if(bag[j]==999||c->cash+unit>MAX_CASH)reason=4;
    }
    return unit+256*reason;
}
int caravan_action(int intent){
    if(!g.caravan.ready||g.flags)return 0;
    int32_t *bag=g.progress.bag;
    if(intent>=FIRST_AID&&intent<=LAST_AID){
        int id=intent-FIRST_AID;
        Trader *t=g.caravan.trader+id;
        // Leave a meal on the counter. A full traveller won't take it.
        if(t->phase!=AT_STALL||!bag[FOOD]||t->hunger<200)return 0;
        --bag[FOOD];++t->gifts;
        int who=g.progress.selected;
        int32_t *trust=&g.market.standing[id][who];
        *trust=smaller(12,*trust+1);
        t->reason=SEEK_MEAL;phase(t,SUPPER,107);
        return 1;
    }
    if(intent<FIRST_FARM_ORDER||intent>LAST_FARM_ORDER)return 0;
    int order=intent-FIRST_FARM_ORDER,quote=order_quote(order);
    if(quote>>8)return 0;
    int number=caravan_local(),j=order%4,qty=order>=4?-1:1;
    County *c=g.caravan.county+number-1;
    bag[j]+=qty;c->stock[j]-=qty;
    bag[MONEY]-=qty*quote;c->cash+=qty*quote;
    g.caravan.last_county=number;
    return 1;
}
// Resolving a surveyed address requires a 64-lot census page. Rebuild it
// only when the key changes. This cache never affects decisions or saves.
static int address(int id,const Trader *t){
    static int key[3],lot[3];
    if(!t->county)return 0;
    int n=(t->county-1)*4096+t->farm;
    if(n!=key[id]){key[id]=n;lot[id]=garden_farm(t->county,t->farm);}
    return lot[id];
}
int caravan_get(int field){
    Caravan *v=&g.caravan;
    if(!v->ready || field>=CARAVAN_END)return 0;
    if(field==CARAVAN_READY)return 1;
    if(field==719)return v->relays;
    if(field<COUNTY_BASE){
        int id=(field-TRADER_BASE)/32;
        Trader *t=v->trader+id;
        const County *c=v->county+(t->county?t->county:HOME_COUNTY)-1;
        switch((field-TRADER_BASE)%32){
        case 0:return t->phase;
        case 1:return t->age;
        case 2:return t->span;
        case 3:return t->county;
        case 4:return t->farm;
        case 5:return address(id,t);
        case 6:return t->good;
        case 7:return t->load;
        case 8:return t->hunger;
        case 9:return t->fatigue;
        case 10:return t->reason;
        case 11:return sky((t->county?t->county:HOME_COUNTY)-1);
        case 12:return t->distance;
        case 13:return t->trades;
        case 14:return t->trips;
        case 15:return t->purse;
        case 16:return t->target;
        case 17:return t->cost;
        case 18:return t->gain;
        case 19:return t->meals;
        case 20:return t->rests;
        case 21:return t->aid;
        case 22:return t->gifts;
        case 23:return t->returned;
        case 24:return t->last;
        case 25:return t->risk;
        case 26:return t->merchant;
        case 27:return t->observed;
        case 28:return t->shortfall;
        case 29:return t->relief;
        case 30:return c->hardship;
        case 31:return t->value[0];
        }
    }
    int local=caravan_local(),j=field-COUNTY_BASE;
    int n=(local?local:HOME_COUNTY)-1;
    County *c=v->county+n;
    if(j>=1 && j<=4)return c->stock[j-1];
    if(j>=5 && j<=12)return order_quote(j-5);
    switch(j){
    case 0:return local;
    case 13:return c->cash;
    case 14:return c->dry;
    case 15:return c->hardship;
    case 16:return sky(n);
    case 17:return specialty(n);
    case 18:return want(c);
    case 19:return plenty(c);
    case 20:return c->visits;
    case 21:return v->hungry;
    case 22:return v->rain;
    case 23:return v->storms;
    case 24:return v->last_county;
    case 25:return v->home_aid;
    case 26:return v->received;
    case 27:return v->sent;
    case 28:return ((g.market.day-1)%2)*6000+g.market.clock;
    case 29:return field_soil(n,g.market.day).water;
    case 30:return field_soil(n,g.market.day).stress;
    case 31:return field_soil(n,g.market.day).lift;
    default:return 0;
    }
}
uint32_t caravan_record(void){
    if(!g.caravan.ready)return 0;
    uint32_t h=(uint32_t)g.market.serial^((uint32_t)g.caravan.relays*313u);
    for(int i=0;i<3;i++){
        const Trader *t=g.caravan.trader+i;
        h=h*16777619u+(uint32_t)(t->phase+8*t->age+65536*t->county);
        h=h*16777619u+(uint32_t)(t->hunger+1024*t->fatigue+1048576*t->load);
    }
    return (h^(h>>14))&0xfffffu;
}
int caravan_valid(const Garden *s){
    const Caravan *v=&s->caravan;
    if(v->ready!=1||!s->market.day)return 0;
    unsigned days=(unsigned)s->market.day;
    if((unsigned)v->relays>500u*(days-1)||(unsigned)v->sent>240*days||
       (unsigned)v->received>180*days||(unsigned)v->hungry>1000||
       (unsigned)v->storms>1000||(unsigned)v->rain>1000||v->rain+v->storms>1000||
       (unsigned)v->last_county>1000||(unsigned)v->discarded>180*days||
       (unsigned)v->home_aid>60*days)return 0;
    for(int i=0;i<3;i++){
        const Trader *t=v->trader+i;
        if((unsigned)t->phase>LAYOVER||t->age<0||t->span<1||t->span>1500||t->age>=t->span||
           (unsigned)t->county>1000||(unsigned)t->farm>4096||(unsigned)t->good>3||
           (unsigned)t->load>6||(unsigned)t->hunger>1000||(unsigned)t->fatigue>1000||
           (unsigned)t->reason>REVISIT||(unsigned)t->trips>8*days||
           (unsigned)t->returned>(unsigned)t->trips||(unsigned)t->trades>(unsigned)t->trips||
           (unsigned)t->purse>40||(unsigned)t->target>3||(unsigned)t->cost>30||
           (unsigned)t->gain>30||(unsigned)t->meals>50*days||(unsigned)t->rests>20*days||
           (unsigned)t->aid>48*days||(unsigned)t->gifts>40*days||
           (unsigned)t->last>6||(unsigned)t->risk>95||(unsigned)t->merchant>6||
           (unsigned)t->observed>5||(unsigned)t->shortfall>(unsigned)t->trips||
           (unsigned)t->relief>3||t->relief+t->merchant>6)return 0;
        int away=t->phase==ROAD_OUT||t->phase==ROAD_IN||t->phase==BARGAIN||
            t->phase==LAYOVER||t->phase==UNLOAD;
        if(t->trips-t->returned!=away || (!away&&(t->load||t->purse)) ||
           (!!t->county!=!!t->trips)|| (!!t->county!=!!t->farm)||
           t->distance!=(t->county?distance(HOME_COUNTY,t->county):0)||
           t->trades+t->shortfall!=t->returned+(t->phase==ROAD_IN||t->phase==UNLOAD))return 0;
        for(int j=0;j<3;j++){
            if((unsigned)t->memory[j]>1000||t->value[j]<-24||t->value[j]>24||
               (!t->memory[j]&&t->value[j])||(j&&!t->memory[j-1]&&t->memory[j]))return 0;
            for(int k=0;k<j;k++)if(t->memory[j]&&t->memory[k]==t->memory[j])return 0;
        }
    }
    for(int i=0;i<1000;i++){
        const County *c=v->county+i;
        if(c->cash>MAX_CASH||c->dry>7||c->hardship>12)return 0;
        for(int j=0;j<4;j++)if(c->stock[j]>MAX_STORE)return 0;
    }
    return 1;
}
