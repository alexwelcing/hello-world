// Ordinary runs drive the public motors. Interventions below change just
// one state variable in a matched pair, then run the same C decisions.
#include "internal.h"
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#define CHECK(expr) do { if(!(expr)){ fprintf(stderr,"caravan-test %d: %s\n",__LINE__,#expr); exit(1); } } while(0)
static void start(void){
    garden_init(42,0);
    CHECK(garden_step(MERCY_OPEN)&ACCEPT);
}
static void write_word(uint32_t v){
    uint8_t bytes[4];
    put32(bytes,v);
    CHECK(fwrite(bytes,1,4,stdout)==4);
}
static void trace(void){
    garden_init(42,0);
    for(int i=0;i<19020;i++){
        int action=i?i>=19000?NEXT_DAWN:NONE:MERCY_OPEN;
        garden_step(action);
        write_word(action);write_word(garden_record());
        for(int k=MARKET_DAY;k<CARAVAN_END;k++)write_word(garden_get(k));
    }
}
static void timing(void){
    start();
    while(g.market.day<2)garden_step(NONE);
    Caravan real=g.caravan;
    Market m=g.market;
    start();
    CHECK(garden_step(NEXT_DAWN)&ACCEPT);
    CHECK(!memcmp(&real,&g.caravan,sizeof(real)));
    CHECK(!memcmp(&m,&g.market,sizeof(m)));
    printf("Natural and skipped dawn agree for all 1000 stores, traders and market fields\n");
}
static int neighbour(int stock){
    start();
    g.market.day=2;
    County *north=&g.caravan.county[460],*home=&g.caravan.county[500];
    *north=(County){.stock={12,9,9,0},.cash=10};
    *home=*north;
    north->stock[3]=stock;
    caravan_dawn();
    CHECK(north->cash+home->cash>=20&&north->cash+home->cash<=22);
    if(stock)CHECK(north->cash>=13);
    return home->stock[3];
}
static int decision(int distress){
    start();
    Trader *a=&g.caravan.trader[0];
    County *c=&g.caravan.county[499];
    g.caravan.last_county=500;
    *c=(County){.stock={8,6,6,5},.cash=10,.hardship=distress};
    caravan_tick(a->span);
    CHECK(a->phase==ROAD_OUT);
    printf("County 500 hardship %d -> Ada chose county %d (reason %d)\n",distress,a->county,a->reason);
    if(distress){
        CHECK(a->reason==RELIEF_RUN);
        while(a->phase!=ROAD_IN)caravan_tick(a->span-a->age);
        CHECK(a->relief==3 && c->hardship==distress-3 && c->stock[0]>=7);
        CHECK(a->memory[0]==500&&a->value[0]>0);
    }
    return a->county;
}
static void visitor(void){
    start();
    Trader *a=&g.caravan.trader[0];
    int n=g.progress.bag[0];
    CHECK(garden_step(FIRST_AID)&ACCEPT);
    CHECK(!(garden_step(FIRST_AID)&ACCEPT));
    CHECK(g.progress.bag[0]==n-1&&a->phase==SUPPER);
    while(a->phase==SUPPER)garden_step(NONE);
    CHECK(a->meals==1&&a->hunger<100);
    start();
    while(a->phase!=ROAD_OUT)garden_step(NONE);
    CHECK(!(garden_step(FIRST_AID)&ACCEPT));
    int lot=garden_get(TRADER_BASE+5);
    CHECK(lot==garden_farm(a->county,a->farm));
    CHECK(garden_step(lot)&ACCEPT);
    for(int i=0;i<1800&&g.walk.path.phase!=4;i++)garden_step(NONE);
    CHECK(g.walk.path.phase==4&&caravan_local()==a->county);
    County *c=&g.caravan.county[a->county-1];
    int units=c->stock[0]+g.progress.bag[0],money=c->cash+g.progress.bag[4];
    CHECK(garden_step(FIRST_FARM_ORDER+4)&ACCEPT);
    CHECK(garden_step(FIRST_FARM_ORDER)&ACCEPT);
    CHECK(units==c->stock[0]+g.progress.bag[0]&&money==c->cash+g.progress.bag[4]);
}
static void seasons(void){
    start();
    Caravan *v=&g.caravan;
    int worst=0,visited=0;
    for(int i=0;i<365;i++){
        CHECK(garden_step(NEXT_DAWN)&ACCEPT);
        CHECK(caravan_valid(&g));
        if(v->hungry>worst)worst=v->hungry;
    }
    for(int i=0;i<1000;i++)visited+=!!v->county[i].visits;
    printf("365 days: %d neighbour trades, %d counties visited, %d peak hungry, %d home relief units\n",v->relays,visited,worst,v->home_aid);
    CHECK(visited>=60 && worst>0 && v->relays>10000 && v->home_aid>0);
    for(int i=0;i<3;i++){
        Trader *t=v->trader+i;
        printf("%d: %d trips, %d deals, %d failed, %d meals, %d rests, %d aid\n",
            i,t->trips,t->trades,t->shortfall,t->meals,t->rests,t->aid);
        CHECK(t->trips>100 && t->trades>40 && t->meals && t->rests && t->memory[2]);
    }
}
int main(int argc,char **argv){
    if(argc==2&&!strcmp(argv[1],"--trace")){trace();return 0;}
    int low=neighbour(0),high=neighbour(30);
    printf("County 461 fiber 0 vs 30 -> County 501 fiber %d vs %d\n",low,high);
    CHECK(high==low+3);
    int normal=decision(0),stress=decision(7);
    CHECK(stress==500 && normal!=stress);
    timing();visitor();seasons();
    puts("PASS linked markets, adaptive route choice, public aid, live farm trade and timeline");
    return 0;
}
