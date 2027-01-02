// Exercise the public motor boundary and actual survey addresses. No direct
// writes to the authoritative garden, even for cargo or credit scenarios.
#include "internal.h"
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

#define CHECK(test) do { if (!(test)) { \
    fprintf(stderr,"market-test line %d, tick %d day %d: %s\n", __LINE__, \
        garden_get(TICK),garden_get(MARKET_DAY),#test); exit(1); \
} } while (0)

#define WORD(field) +1
enum { FIELDS=0 LEDGER(WORD), PAYLOAD=ATLAS_SNAPSHOT+12, CAP=CONSIGN_SNAPSHOT+4*HOME_STRIDE,
       ADA=100, ORRIS=110, MOTH=120, BRIN_ORDER=5, BUY=0, SELL_LOT=1,
       HELP=2, HAUL=3, SPECIAL=4 };
#undef WORD
static_assert(FIELDS==84 && PAYLOAD+FIELDS*4<MARKET_SNAPSHOT);
static uint8_t before[CAP],packet[CAP];
static int trace,steps,rejections;

static void word(uint32_t x) {
    uint8_t bytes[4];
    put32(bytes,x);
    CHECK(fwrite(bytes,1,4,stdout)==4);
}
static int save(uint8_t *copy) {
    int n=garden_save();
    CHECK(n>=SNAPSHOT && n<=CAP);
    memcpy(copy,garden_buffer(),n);
    return n;
}
static void restore(const uint8_t *copy,int n) {
    memcpy(garden_buffer(),copy,n);
    CHECK(garden_load(n));
    CHECK(garden_save()==n && !memcmp(garden_buffer(),copy,n));
}
static void checkpoint(void) {
    int n=save(packet);
    CHECK(snapshot_schema(n)==(g.consign.ready?9:g.homes.ready?7:6));
    restore(packet,n);
}
static int step(int input) {
    int events=garden_step(input);
    if(trace) {
        word((uint32_t)input);word((uint32_t)events);word(garden_record());
        for(int k=MARKET_DAY;k<CARAVAN_END;k++)word(garden_get(k));
        int n=(input || ++steps%180==0 || (events&AWARD))?garden_save():0;
        word(n);
        if(n)CHECK(fwrite(garden_buffer(),1,n,stdout)==(size_t)n);
    }
    return events;
}
static void accept(int input) { CHECK(step(input)&ACCEPT); }
static void refuse(int input) { CHECK(!(step(input)&ACCEPT)); }
static void begin(void) {
    garden_init(42,0);
    accept(MERCY_OPEN);
    CHECK(garden_get(MARKET_DAY)==1 && garden_get(MARKET_SECONDS)==300);
}
static int quote(int code) { return garden_get(QUOTE_BASE+code-FIRST_ORDER); }
static void rejected(int n,int offset,uint32_t value,int prior) {
    uint8_t *p=garden_buffer();
    memcpy(p,packet,n);
    put32(p+offset,value);
    // Defeat accidental-corruption checks so the *semantic* check must run.
    put32(p+12,digest(p+16,n-16));
    CHECK(!garden_load(n));
    CHECK(garden_save()==prior && !memcmp(p,before,prior));
    ++rejections;
}
static void codec(void) {
    garden_init(42,0);
    int prior=save(before);
    CHECK(prior==SNAPSHOT);
    // The untouched release has the same v1 bytes before or after an
    // unrelated ledger. Verify a real v2 creek save and the old v3 room
    // format as well, including a return to v6 after each import.
    CHECK(digest(before+16,prior-16)==0x5f26f963u);
    accept(PLAY);
    CHECK(save(packet)==PHYSICAL_SNAPSHOT);
    begin();
    restore(packet,PHYSICAL_SNAPSHOT);
    CHECK(!garden_get(MARKET_DAY) && garden_get(ACTIVITY)==PLAY);
    restore(before,prior);
    accept(FIND_HOUSE);for(int k=1;k<180*3;k++)step(NONE);
    accept(OPEN_DOOR);for(int k=1;k<46*3;k++)step(NONE);
    accept(MOVE_IN);for(int k=1;k<138*3;k++)step(NONE);
    CHECK(save(packet)==ATLAS_SNAPSHOT && garden_get(DEN_PHASE)==IN_DEN);
    put32(packet+4,3);
    put32(packet+8,HANDLING_SNAPSHOT);
    put32(packet+12,digest(packet+16,HANDLING_SNAPSHOT-16));
    begin();
    restore(packet,HANDLING_SNAPSHOT);
    CHECK(!garden_get(MARKET_DAY) && garden_get(DEN_PHASE)==IN_DEN);
    restore(before,prior);
    accept(START_WALK);accept(END_WALK);
    int previous=save(packet);
    CHECK(snapshot_schema(previous)==4 && previous>ATLAS_SNAPSHOT);
    accept(MERCY_OPEN);
    CHECK(garden_save()==previous+CARAVAN_SNAPSHOT-ATLAS_SNAPSHOT);
    CHECK(!memcmp(garden_buffer()+CARAVAN_SNAPSHOT,packet+ATLAS_SNAPSHOT,previous-ATLAS_SNAPSHOT));
    restore(packet,previous);
    CHECK(!garden_get(MARKET_DAY));
    accept(MERCY_OPEN);
    accept(MOTH+SPECIAL);
    accept(ORRIS+BRIN_ORDER+HAUL);
    int county=garden_get(JOB_COUNTY),number=garden_get(JOB_NUMBER);
    int n=save(packet);
    CHECK(snapshot_schema(n)==6 && !memcmp(packet+ATLAS_SNAPSHOT,"MCRY",4));
    CHECK(!memcmp(packet+MARKET_SNAPSHOT,"ROAD",4));
    CHECK(snapshot_schema(MARKET_SNAPSHOT+PATCH_LIMIT*PATCH_BYTES)==5);
    CHECK(!snapshot_schema(MARKET_SNAPSHOT+(PATCH_LIMIT+1)*PATCH_BYTES));
    CHECK(!snapshot_schema(ATLAS_SNAPSHOT+(PATCH_LIMIT+1)*PATCH_BYTES));
    CHECK(snapshot_schema(CARAVAN_SNAPSHOT+PATCH_LIMIT*PATCH_BYTES)==6);
    CHECK(!snapshot_schema(CARAVAN_SNAPSHOT+(PATCH_LIMIT+1)*PATCH_BYTES));
    CHECK(snapshot_schema(HOME_MAX)==7 && !snapshot_schema(HOME_MAX+HOME_STRIDE));
    CHECK(snapshot_schema(YARD_MAX)==8 && !snapshot_schema(YARD_MAX+HOME_STRIDE));
    CHECK(snapshot_schema(MAX_SNAPSHOT)==10 && !snapshot_schema(MAX_SNAPSHOT+HOME_STRIDE));
    restore(before,prior);
    CHECK(!garden_get(MARKET_DAY) && !garden_get(DEBT) && !garden_get(CONSIGNOR));
    rejected(n,4,4,prior);
    rejected(n,ATLAS_SNAPSHOT,0,prior);
    rejected(n,ATLAS_SNAPSHOT+4,2,prior);
    rejected(n,ATLAS_SNAPSHOT+8,FIELDS-1,prior);
    rejected(n,MARKET_SNAPSHOT-4,1,prior);
    for(int word=0;word<7;word++)rejected(n,MARKET_SNAPSHOT+4*word,0,prior);
    rejected(n,CARAVAN_SNAPSHOT-4,1,prior);
    rejected(n,PAYLOAD+4,6000,prior);
    rejected(n,PAYLOAD+8,7,prior);
    rejected(n,PAYLOAD+4*8,4,prior);
    rejected(n,PAYLOAD+4*13,1001,prior);
    // Even numbers within bounds must match this issuer's actual route.
    // A patch for another location is not evidence of a pickup.
    rejected(n,PAYLOAD+4*13,1+county%1000,prior);
    rejected(n,PAYLOAD+4*14,1+number%4096,prior);
    rejected(n,PAYLOAD+4*15,1,prior);
    rejected(n,PAYLOAD+4*16,4,prior);
    rejected(n,PAYLOAD+4*24,5,prior);
    for(int j=0;j<FIELDS;j++)rejected(n,PAYLOAD+4*j,0x80000000u,prior);
    restore(packet,n);
    CHECK(garden_get(DEBT)==5 && garden_get(CONSIGNOR)==2 && garden_get(COURIER)==1);
}
static void freight(void) {
    begin();
    accept(ADA+HELP);
    refuse(ADA+BRIN_ORDER+HELP);
    accept(ORRIS+BRIN_ORDER+HELP);
    accept(MOTH+HELP);
    accept(MOTH+SPECIAL);
    CHECK(garden_get(DEBT)==5 && garden_get(DUE)==4);
    const int job=MOTH+BRIN_ORDER+HAUL;
    int coin=garden_get(SHELLS),xp=garden_get(BRIN_STATS+AGILITY);
    accept(job);
    refuse(job);
    refuse(ORRIS+HAUL);
    int addr=garden_get(JOB_ADDRESS);
    CHECK(addr && addr==garden_farm(garden_get(JOB_COUNTY),garden_get(JOB_NUMBER)));
    // A different farm with a real atlas patch cannot supply this manifest.
    accept(garden_farm(1,1));
    for(int i=0;i<720;i++)step(NONE);
    CHECK(!garden_get(JOB_LOADED));
    accept(END_WALK);
    refuse(job);
    accept(addr);
    CHECK(garden_get(WALK_SITE) && !garden_get(JOB_LOADED));
    refuse(NEXT_DAWN);
    for(int i=0;i<3600 && !garden_get(JOB_LOADED);i++)step(NONE);
    CHECK(garden_get(JOB_LOADED)==1 && (garden_get(BRIN_ROOMS)&1));
    refuse(job);
    accept(END_WALK);
    refuse(MOTH+HAUL);
    CHECK(garden_get(SHELLS)==coin && quote(job)==6);
    accept(job);
    CHECK(garden_get(SHELLS)==coin+6 && garden_get(BRIN_STATS+AGILITY)==xp+1);
    CHECK(!garden_get(CONSIGNOR) && !garden_get(JOB_ADDRESS) && !garden_get(JOB_LOADED));
    CHECK(garden_get(STALL_BASE+2*12+8)==1 && garden_get(STALL_BASE+2*12+6)==4);
    refuse(job);
    CHECK(garden_get(SHELLS)==coin+6);
    for(int d=0;d<3;d++)accept(NEXT_DAWN);
    CHECK(!garden_get(DEFAULTED));
    accept(NEXT_DAWN);
    CHECK(garden_get(DEFAULTED) && garden_get(STALL_BASE+2*12+6)==1);
    refuse(job);
    accept(MOTH+BRIN_ORDER+SPECIAL);
    CHECK(!garden_get(DEBT) && !garden_get(DEFAULTED) && garden_get(SHELLS)==coin+1);
    accept(ADA+HAUL);
    accept(ABANDON_FREIGHT);
    refuse(ABANDON_FREIGHT);
    accept(ORRIS+HAUL);
    for(int d=0;d<3;d++)accept(NEXT_DAWN);
    CHECK(garden_get(FREIGHT_LOST)==1 && !garden_get(CONSIGNOR));
    if(!trace)checkpoint();
}
static void provisions(void) {
    for(int flag=SCREENED;flag<=NO_DEMO;flag*=2) {
        garden_init(42,flag);
        refuse(MERCY_OPEN);
        CHECK(!garden_get(MARKET_DAY));
    }
    begin();
    int cash=garden_get(SHELLS),fruit=garden_get(FRUIT),till=garden_get(STALL_BASE+4);
    int price=quote(ADA+BUY);
    CHECK(price==2);
    accept(ADA+BUY);
    CHECK(garden_get(SHELLS)==cash-price && garden_get(STALL_BASE+4)==till+price);
    CHECK(garden_get(FRUIT)==fruit+2 && garden_get(STALL_BASE)==7);
    CHECK(garden_get(STALL_BASE+5)==1 && !garden_get(STALL_BASE+6));
    int fiber=garden_get(FIBER);
    accept(ADA+BRIN_ORDER+SELL_LOT);
    CHECK(garden_get(FIBER)==fiber-1 && garden_get(STALL_BASE+3)==3);
    CHECK(garden_get(SHELLS)+garden_get(STALL_BASE+4)==cash+till);
    accept(ADA+HELP);
    CHECK(quote(ADA+BUY)==1 && quote(ADA+BRIN_ORDER+BUY)==2);
    refuse(ADA+BRIN_ORDER+SPECIAL);
    accept(ADA+SPECIAL);
    refuse(ADA+SPECIAL);
    checkpoint();
    // Same weather and demand, different maintenance and meal contributions.
    for(int help=0;help<=1;help++){
        begin();
        if(help){accept(ADA+HELP);accept(ORRIS+BRIN_ORDER+HELP);accept(MOTH+HELP);}
        accept(NEXT_DAWN);
        CHECK(garden_get(FORECAST)==1 && garden_get(NEXT_DELIVERY)==4*help);
        accept(NEXT_DAWN);
        CHECK(garden_get(WEATHER)==1 && garden_get(MEALS_SERVED)==6+help &&
              garden_get(MISSED_MEALS)==1-help && garden_get(LOCAL_TRADES)>0);
        CHECK(garden_get(PUMP)==2+3*help);
    }
    // A full five-minute active clock including a checkpoint one motor before dawn.
    begin();
    for(int t=1;t<17999;t++)step(NONE);
    CHECK(garden_get(MARKET_DAY)==1 && garden_get(MARKET_SECONDS)==1);
    checkpoint();
    CHECK(step(NONE)&AWARD);
    CHECK(garden_get(MARKET_DAY)==2 && garden_get(MARKET_SECONDS)==300);
}
static int stores(void) {
    int n=garden_get(PANTRY);
    for(int i=0;i<3;i++)for(int j=0;j<4;j++)n+=garden_get(STALL_BASE+12*i+j);
    return n;
}
// Across a changing market, the quoted reason must predict the result,
// including cap failures, work locks, debt and dispatch conflicts.
static void quotes(void) {
    unsigned random=17,accepted=0,denied=0;
    // Replenish the starter bag by beginning independent careers so
    // successful orders continue to be represented alongside refusals.
    for(int day=1;day<=2500;day++) {
        if(day%25==1){garden_init(42u+day/25,0);accept(MERCY_OPEN);}
        for(int k=0;k<8;k++) {
            random=random*1664525u+1013904223u;
            int order=FIRST_ORDER+(int)((random>>8)%30),q=quote(order);
            int action=(order-FIRST_ORDER)%5,serial=garden_get(MARKET_SERIAL);
            int money=garden_get(SHELLS),debt=garden_get(DEBT),deals=garden_get(DEALS);
            // A simultaneous trader transition can independently invalidate
            // a quote. Only the keeper order can add a sales receipt here.
            int changes=0;
            for(int i=0;i<3;i++){
                const Trader *t=g.caravan.trader+i;
                if(g.substep==2&&t->age+1==t->span&&(t->phase==UNLOAD||t->phase==BARGAIN||
                    t->phase==AT_STALL))++changes;
            }
            if(q>>8) {
                refuse(order);++denied;
                CHECK(garden_get(DEALS)==deals && garden_get(SHELLS)==money);
            }else {
                accept(order);++accepted;
                CHECK(garden_get(DEALS)==deals+1 && garden_get(LEDGER_BASE+1)==order);
                int delta=action==BUY?-q:action==SELL_LOT?q:
                    action==SPECIAL && order>=MOTH?(debt?-q:q):0;
                CHECK(garden_get(SHELLS)==money+delta && garden_get(LEDGER_BASE+2)==delta);
            }
            int after=garden_get(MARKET_SERIAL)-serial-!(q>>8);
            CHECK(after>=0 && after<=changes);
        }
        if(day%25==0)checkpoint();
        accept(NEXT_DAWN);
    }
    CHECK(accepted>1000 && denied>1000);
}
static void horizon(void) {
    begin();
    int initial=stores(),meals=0;
    for(int day=2;day<=1000000;day++) {
        int forecast=garden_get(FORECAST);
        meals+=forecast==2?5:forecast==1?4:3;
        accept(NEXT_DAWN);
        CHECK(garden_get(WEATHER)==forecast && garden_get(MARKET_DAY)==day);
        CHECK(garden_get(MEALS_SERVED)+garden_get(MISSED_MEALS)==meals);
        // A shipment feeding a worker can become supplies again, and must
        // appear exactly once in the producer and consumer columns.
        CHECK(initial+g.market.incoming+g.caravan.received-g.caravan.sent==
              stores()+g.market.consumed+g.market.served);
        if(!(day%25000))checkpoint();
    }
    refuse(NEXT_DAWN);
    refuse(MOTH+SPECIAL);
    refuse(ORRIS+HAUL);
    checkpoint();
}
int main(int argc,char **argv) {
    if(argc==2 && !strcmp(argv[1],"--trace")){
        trace=1;
        freight();
        word(UINT32_MAX);
        return 0;
    }
    codec();provisions();freight();quotes();horizon();
    printf("PASS Mercy Switch v6, %d atomic rejections, schemas 1-4, 20,000 quotes, actual freight, "
           "default and repair, 1,000,000 days of meal and stock conservation\n",rejections);
    return 0;
}
