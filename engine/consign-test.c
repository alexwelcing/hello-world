// Exercise the same commands as the player. Read-only inspections of
// household, stock and receipt state. No fixture writes to the world.
#include "internal.h"
#include <stdint.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#define CHECK(x) do { if(!(x)){fprintf(stderr,"consign-test %d, tick %d: %s\n",__LINE__,g.tick,#x);exit(1);} } while(0)
static uint8_t copy[MAX_SNAPSHOT];
static void accept(int command){CHECK(garden_step(command)&ACCEPT);}
static int restart(void){
    int n=garden_save();
    CHECK(snapshot_schema(n)==9);
    memcpy(copy,garden_buffer(),n);
    garden_init(77,SCREENED);
    memcpy(garden_buffer(),copy,n);
    CHECK(garden_load(n)&&garden_save()==n&&!memcmp(copy,garden_buffer(),n));
    return n;
}
static void malformed(int n,int offset,int value){
    uint8_t *bytes=garden_buffer();
    put32(bytes+offset,value);put32(bytes+12,digest(bytes+16,n-16));
    CHECK(!garden_load(n));
    CHECK(garden_save()==n&&!memcmp(copy,bytes,n));
}
static int stock(const Homestead *f,const County *c,int good){
    return f->stock[good]+c->stock[good];
}
static void haul(int job,int help,int close){
    garden_init(42,0);
    accept(MERCY_OPEN);accept(job);
    int address=garden_get(JOB_ADDRESS),courier=g.market.courier;
    int issuer=g.market.consignor-1,number=g.market.county;
    accept(address);
    const Homestead *home=g.homes.records+g.homes.active-1;
    const County *county=g.caravan.county+number-1;
    int before=0,money=0;
    for(int n=0;n<3000&&!g.market.loaded;n++){
        before=stock(home,county,issuer);
        money=g.market.till[issuer]+county->cash+home->cash;
        garden_step(0);
    }
    const Claim *p=g.consign.lot;
    CHECK(g.market.loaded&&p->state==LOT_TRANSIT&&p->courier==courier);
    CHECK(p->good==issuer&&stock(home,county,issuer)==before-1);
    CHECK(g.market.till[issuer]+county->cash+home->cash==money);
    CHECK(!p->assisted);
    int len=restart();
    enum { FIRST=YARD_SNAPSHOT+16+12 };
    malformed(len,FIRST+4,g.atlas.count+1);
    malformed(len,FIRST+8*4,1-courier);
    malformed(len,FIRST+5*4,FROM_GUEST);
    if(help){
        for(int t=0;t<2100&&!p->assisted;t++)garden_step(0);
        CHECK(p->assisted&&help_get(1352)==HELP_FREIGHT&&help_get(1349)==2-courier);
        CHECK(help_get(1351)==(0x40000000|p->serial));
    }
    restart();
    accept(END_WALK);
    int coin=g.progress.bag[4],received=g.market.incoming;
    if(close==0){
        accept(job);
        CHECK(g.progress.bag[4]==coin+4+issuer&&g.market.incoming==received+1);
        CHECK(p->state==AT_DEPOT&&consign_stop(issuer)==number);
        CHECK(!(garden_step(job)&ACCEPT));
    }else{
        if(close==1)accept(ABANDON_FREIGHT);
        else for(int d=0;d<3;d++)accept(NEXT_DAWN);
        CHECK(p->state==WRITTEN_OFF&&g.progress.bag[4]==coin);
        CHECK(!g.market.loaded&&!g.market.consignor&&consign_watch(number)>0);
    }
    restart();
    accept(address);
    CHECK(consign_get(1370)==p->serial&&consign_get(1378)==1);
    CHECK(consign_get(1377)==number&&consign_get(1374)==courier);
    CHECK((consign_interest(p->slot,p->kin,courier)>0)==(close==0));
    CHECK(!consign_interest(p->slot,p->kin,1-courier));
    restart();
}
static void gift(void){
    garden_init(42,0);accept(MERCY_OPEN);
    int remembered=garden_farm(379,3965);
    accept(remembered);accept(FIRST_HOUSEHOLD+1);
    int receipt=consign_get(1370);
    CHECK(receipt&&!consign_get(1378));
    accept(END_WALK);accept(garden_farm(379,3966));
    CHECK(!consign_get(1370));
    accept(END_WALK);restart();accept(remembered);
    CHECK(consign_get(1370)==receipt&&consign_get(1378));
    CHECK(consign_interest(g.homes.active,0,0)>0);
    CHECK(!consign_interest(g.homes.active,1,0));
    for(int d=0;d<20&&consign_get(1371)==IN_BIN;d++){
        accept(END_WALK);accept(NEXT_DAWN);accept(remembered);
    }
    CHECK(consign_get(1371)==PASSED_ON||consign_get(1371)==FAMILY_MEAL);
    if(consign_get(1371)==FAMILY_MEAL)CHECK((unsigned)consign_get(1381)<=1);
    restart();
}
// Cross exactly the same dawn, changing only the exit motor by 33 ms.
// Catch an accidental extra trading shift outside the detailed simulation.
static int exit_at(int address,int exit_motor){
    garden_init(42,0);accept(MERCY_OPEN);accept(address);
    for(int n=3;n<=18001;n++){
        if(n==exit_motor)accept(END_WALK);
        else garden_step(0);
        if(n==15874)restart();
    }
    accept(address);
    CHECK(g.market.day==2&&g.homes.offscreen==0);
    return garden_get(HOUSEHOLD_SALES);
}
int main(void){
    haul(103,1,0);haul(108,1,0);haul(128,0,1);haul(113,0,2);
    gift();
    int cases[]={garden_farm(921,4),garden_farm(379,3973)};
    for(int i=0;i<2;i++){
        int first=exit_at(cases[i],17999);
        CHECK(first==exit_at(cases[i],18001));
    }
    puts("PASS marked freight, both carriers, expired and abandoned lots, pantry, return and dawn boundary");
    return 0;
}
