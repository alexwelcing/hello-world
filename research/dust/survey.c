// Native observation only. All game inputs are public and no state is patched.
// See survey.md for definitions, row orientation and reproducibility checks.
#include "internal.h"
#include "field.h"
#include <stdio.h>
#include <stdlib.h>

enum { WIDTH=40, HEIGHT=25, COUNT=WIDTH*HEIGHT, DAYS=365, FOOD=0, BUFFER=2 };
static_assert(sizeof(g.caravan.county)/sizeof(County)==COUNT);
#define CHECK(x) do {if(!(x)){fprintf(stderr,"day %d, line %d: %s\n",g.market.day,__LINE__,#x);exit(1);}}while(0)
typedef struct {
    int fruitdays, above, low, empty, hungry, scarce, storms, rain;
    int adjacent, flags, streak, peakday, target, lead, near;
    int run, robust, linked;
} Survey;
static Survey rows[COUNT];
// Ask if a single further sale could clear *after* settlement, purely on cash.
static int blocked[2][2];
static const County *county(int n){return &g.caravan.county[n];}
static int spare(int n){
    int value=county(n)->stock[FOOD]-BUFFER;
    return value>0?value:0;
}
static int scarce(int n){
    const County *p=county(n);
    return p->stock[FOOD]<=BUFFER&&p->hardship>=4;
}
// Geometry only. Each pair is due once in four dawns, with no row wrap.
static int link(int a,int b,int d){
    int earlier=a<b?a:b;
    if(d&1)return a/WIDTH==b/WIDTH&&(earlier%WIDTH)%2==((d>>1)&1);
    return a%WIDTH==b%WIDTH&&(earlier/WIDTH)%2==((d>>1)&1);
}
static int neighbours(int n,int *out){
    int total=0;
    if(n>=WIDTH)out[total++]=n-WIDTH;
    if(n%WIDTH)out[total++]=n-1;
    if(n%WIDTH!=WIDTH-1)out[total++]=n+1;
    if(n<COUNT-WIDTH)out[total++]=n+WIDTH;
    return total;
}
// Prefer the least fruit, highest hardship, least cash, lowest county ID.
static int worse(int n,int old){
    if(old<0)return 1;
    const County *a=county(n),*b=county(old);
    if(a->stock[FOOD]!=b->stock[FOOD])return a->stock[FOOD]<b->stock[FOOD];
    if(a->hardship!=b->hardship)return a->hardship>b->hardship;
    if(a->cash!=b->cash)return a->cash<b->cash;
    return n<old;
}
static void visit(int n){
    Survey *r=rows+n;
    const County *c=county(n);
    int d=g.market.day, sky=county_sky(n,d), fruit=c->stock[FOOD], extra=spare(n);
    CHECK(fruit<=31&&c->cash<=220&&c->hardship<=12&&c->dry<=7);
    r->fruitdays+=fruit;r->above+=extra;
    r->low+=!extra;r->empty+=!fruit;r->hungry+=c->hardship>=4;
    r->scarce+=scarce(n);r->storms+=sky==2;r->rain+=sky==3;
    int nb[4],degree=neighbours(n,nb),supply=extra,chosen=-1,scheduled=-1;
    for(int j=0;j<degree;j++){
        int other=nb[j];
        supply+=spare(other);
        if(!scarce(other))continue;
        if(worse(other,chosen))chosen=other;
        if(link(n,other,d)){CHECK(scheduled<0);scheduled=other;}
    }
    r->adjacent+=chosen>=0;
    if(chosen<0||2*extra<=supply){r->run=0;return;}
    r->flags++;
    if(scheduled>=0){
        r->linked++;
        int price=county_price(c,FOOD);
        blocked[c->cash+price>220][county(scheduled)->cash<price]++;
    }
    // Require a full three-lot shipment without dipping below the buffer.
    r->robust+=extra>=3;
    if(++r->run>r->streak)r->streak=r->run;
    if(extra>r->lead){
        r->lead=extra;r->near=supply;r->peakday=d;r->target=chosen+1;
    }
}
int main(void){
    int edges=0;
    for(int n=0;n<COUNT;n++){
        int nb[4],degree=neighbours(n,nb);
        for(int j=0;j<degree;j++){
            int b=nb[j],times=0;
            CHECK(abs(n%WIDTH-b%WIDTH)+abs(n/WIDTH-b/WIDTH)==1);
            for(int d=2;d<=5;d++)times+=link(n,b,d);
            CHECK(times==1);
            edges++;
        }
    }
    CHECK(edges==2*((WIDTH-1)*HEIGHT+WIDTH*(HEIGHT-1)));
    garden_init(42,0);
    CHECK(garden_step(MERCY_OPEN)&ACCEPT);
    for(int day=2;day<=DAYS+1;day++){
        CHECK(garden_step(NEXT_DAWN)&ACCEPT);
        CHECK(g.market.day==day&&!g.atlas.count);
        int hungry=0,rain=0,storms=0;
        for(int n=0;n<COUNT;n++){
            visit(n);
            hungry+=county(n)->hardship>=4;
            rain+=county_sky(n,day)==3;
            storms+=county_sky(n,day)==2;
        }
        CHECK(hungry==g.caravan.hungry&&rain==g.caravan.rain&&storms==g.caravan.storms);
    }
    int flags=0,robust=0,linked=0,all=0;
    puts("county,x,y,fruit,cash,hardship,dry,fruitdays,above,low,empty,hungry,scarce,storms,rain,adjacent,flags,streak,peakday,target,lead,near");
    for(int n=0;n<COUNT;n++){
        const Survey *r=rows+n;
        const County *c=county(n);
        CHECK(r->flags<=r->adjacent&&r->streak<=r->flags&&r->scarce<=r->hungry);
        CHECK((r->flags>0)==(r->lead*2>r->near));
        printf("%d,%d,%d,%d,%d,%d,%d,",n+1,n%WIDTH,n/WIDTH,c->stock[FOOD],c->cash,c->hardship,c->dry);
        printf("%d,%d,%d,%d,%d,%d,%d,%d,",r->fruitdays,r->above,r->low,r->empty,r->hungry,r->scarce,r->storms,r->rain);
        printf("%d,%d,%d,%d,%d,%d,%d\n",r->adjacent,r->flags,r->streak,r->peakday,r->target,r->lead,r->near);
        flags+=r->flags;robust+=r->robust;linked+=r->linked;
        all+=r->robust==r->flags&&r->flags>0;
    }
    fprintf(stderr,"flags %d, with at least three spare %d, with a scheduled scarce neighbour %d, all robust in %d counties\n",flags,robust,linked,all);
    CHECK(linked==blocked[0][0]+blocked[0][1]+blocked[1][0]+blocked[1][1]);
    fprintf(stderr,"post-settlement cash for one further lot: neither blocked %d, buyer only %d, seller only %d, both %d\n",
            blocked[0][0],blocked[0][1],blocked[1][0],blocked[1][1]);
    return 0;
}
