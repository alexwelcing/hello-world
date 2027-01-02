// Public action tests and paired economic interventions. The latter only
// change the variable under test before resuming ordinary motor decisions.
#include "internal.h"
#include "field.h"
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

#define CHECK(expr) do { if(!(expr)){ fprintf(stderr,"household-test %d, tick %d: %s\n",__LINE__,g.tick,#expr);exit(1); } } while(0)
static int tracing;
static void word(uint32_t n){
    uint8_t bytes[4];put32(bytes,n);CHECK(fwrite(bytes,1,4,stdout)==4);
}
static int step(int command){
    int events=garden_step(command);
    if(tracing){
        word(command);word(garden_record());
        for(int j=MARKET_DAY;j<HOUSEHOLD_END;j++)word(garden_get(j));
    }
    return events;
}
static void accept(int command){CHECK(step(command)&ACCEPT);}
static void run(int n){for(int j=0;j<n;j++)step(0);}
static void open_farm(int farm){
    garden_init(42,0);accept(MERCY_OPEN);accept(farm);
    CHECK(garden_get(HOUSEHOLD_ACTIVE)==1);
}
static void trace(void){
    tracing=1;
    open_farm(START_WALK);
    accept(141);accept(149);run(3600);
    accept(END_WALK);accept(NEXT_DAWN);
    for(int i=0;i<3;i++){
        accept(garden_farm(379,3965+(i%2)));
        step(142+i*3);run(2100);
        accept(END_WALK);accept(NEXT_DAWN);
    }
}
static Homestead *farm(void){return g.homes.records+g.homes.active-1;}
static void guests(void){
    int address=garden_farm(379,3965);
    open_farm(address);
    int who=garden_get(HOST_BASE),bags=g.progress.bag[0];
    CHECK(garden_get(HOUSEHOLD_ADDRESS)==address);
    CHECK(garden_get(HOST_BASE)!=garden_get(HOST_BASE+32));
    CHECK(garden_get(HOST_BASE+1)!=garden_get(HOST_BASE+33));
    int trust=farm()->kin[0].trust[0];
    accept(141);
    CHECK(!(step(141)&ACCEPT));
    CHECK(g.progress.bag[0]==bags-1&&farm()->kin[0].trust[0]>=trust+6);
    CHECK(!farm()->kin[0].trust[1]&&!farm()->kin[1].trust[0]);
    CHECK(garden_get(HOST_BASE+25)<garden_get(HOST_BASE+26));
    accept(149);
    CHECK(farm()->kin[1].trust[1]>0);
    run(168);
    int before=farm()->cash+g.progress.bag[4],j=garden_get(HOST_BASE+1);
    int units=farm()->stock[j]+g.progress.bag[j];
    accept(142);
    CHECK(farm()->cash+g.progress.bag[4]==before&&farm()->stock[j]+g.progress.bag[j]==units);
    int a=farm()->kin[0].trust[0],b=farm()->kin[1].trust[1];
    accept(END_WALK);
    CHECK(!(step(141)&ACCEPT));
    accept(garden_farm(379,3966));
    CHECK(garden_get(HOST_BASE)!=who&&farm()->visits==1&&!farm()->kin[0].trust[0]);
    accept(END_WALK);
    for(int n=0;n<12;n++)accept(NEXT_DAWN);
    CHECK(g.homes.offscreen>0&&g.homes.paid>0);
    accept(address);
    CHECK(garden_get(HOST_BASE)==who&&farm()->visits==2&&farm()->kin[0].trust[0]==a&&farm()->kin[1].trust[1]==b);
    CHECK(garden_get(958)>0&&farm()->link==2&&farm()->credit>0);
    CHECK(garden_get(HOUSEHOLD_EVENT)==14);
    printf("Reunion after 12 dawns: %d direct neighbour sales, %d county trades, supplier trust %d\n",
        g.homes.paid,g.homes.offscreen,farm()->credit);
}
static int pair(int change){
    open_farm(garden_farm(379,3965));
    Kin *a=&farm()->kin[0];
    if(change==1)a->fatigue=980;
    if(change==2)a->hunger=980;
    run(24);
    return g.homes.live[0].goal;
}
static int attention(int warmth){
    open_farm(garden_farm(379,3965));
    farm()->kin[0].trust[0]=warmth;
    g.homes.live[0].company=450;
    run(24);
    return g.homes.live[0].focus;
}
static void controls(void){
    int ordinary=pair(0),tired=pair(1),hungry=pair(2);
    printf("Same farm, ordinary goal %d, high fatigue %d, high hunger %d\n",ordinary,tired,hungry);
    CHECK(tired==H_REST&&hungry==H_EAT&&ordinary!=tired&&ordinary!=hungry);
    int low=attention(-15),high=attention(20);
    printf("Change Pip trust alone: focus %d to %d\n",low,high);
    CHECK(low!=high&&high==2);
}
static void individuals(void){
    int different=0;
    for(int n=1;n<=32;n++){
        int address=garden_farm(379,n);
        open_farm(address);
        int a=garden_get(HOST_BASE+31),b=garden_get(HOST_BASE+32+31);
        different+=a!=b;
        accept(END_WALK);accept(address);
        CHECK(a==garden_get(HOST_BASE+31)&&b==garden_get(HOST_BASE+32+31));
    }
    CHECK(different>=28);
    printf("Independent pacing: %d of 32 pairs have different temperaments, all 64 remembered\n",different);
}
// A crisis may cost a shift, but it cannot permanently prevent a
// hungry non-orchard household from finding food on its own land.
static void recovery(void){
    for(int away=0;away<2;away++){
        open_farm(garden_farm(573,3967));
        CHECK(garden_get(HOST_BASE+1)==1);
        Homestead *f=farm();
        f->stock[0]=0;f->cash=0;
        for(int i=0;i<2;i++)f->kin[i].hunger=1000;
        County *store=g.caravan.county+572;
        store->stock[0]=0;store->dry=0;store->cash=0;
        if(away){
            accept(END_WALK);
            accept(NEXT_DAWN);
            CHECK(f->yielded>0&&f->kin[0].hunger<1000);
        }else{
            run(24);
            CHECK(g.homes.live[0].goal==H_WORK&&g.homes.live[0].commodity==0);
            run(1800);
            CHECK(f->yielded>0&&f->kin[0].hunger<1000);
        }
    }
    puts("PASS hungry, broke reed cutter recovers on site and at a distant dawn");
}
static void watch(void){
    unsigned acts=0;int distance=100000000;
    int work=0,trade=0,meet=0,shared=0,rest=0,assist=0,inside=0;
    for(int n=0;n<12;n++){
        open_farm(garden_farm(379,3965+n));
        for(int k=0;k<3600;k++){
            int prev=g.homes.calls;
            run(3);
            CHECK(g.homes.active&&household_valid(&g));
            for(int j=0;j<2;j++){
                const Host *p=g.homes.live+j;
                CHECK(farm_clear(p->x,p->z));
                for(int guest=0;guest<2;guest++){
                    const Walker *v=g.walk.agent+guest;
                    int x=p->x-v->x,z=p->z-v->z;
                    if(x*x+z*z<distance)distance=x*x+z*z;
                    CHECK(x*x+z*z>=755*755);
                }
                CHECK(p->age<600);
                acts|=1u<<p->action;
                if(p->z<0)++inside;
            }
            if(prev!=g.homes.calls){
                int e=g.homes.event;
                work+=e==1;trade+=e==4||e==5;meet+=e==6;shared+=e==8;
                rest+=e==3;assist+=e==9;
            }
            if(k%509==0){
                int size=garden_save();CHECK(snapshot_schema(size)==9&&garden_load(size));
            }
        }
    }
    printf("12 unprompted three-minute farm visits: %d work completions, %d sales or purchases, %d guest greetings, %d shares, %d assists, %d rests, %d interior ticks\n",
        work,trade,meet,shared,assist,rest,inside);
    CHECK(work&&trade&&meet&&shared&&assist&&rest&&inside);
    CHECK((acts&1023)==1023);
    printf("Four-way navigation: 172800 worker/visitor clearance checks, minimum squared distance %d mm^2\n",distance);
}
static void fields(void){
    open_farm(garden_farm(379,3965));
    int counts[3]={0},recovering=0,loose=0;
    for(int n=0;n<1000;n++)for(int d=1;d<=32;d++){
        Soil s=field_soil(n,d);
        CHECK((unsigned)s.water<=1000&&(unsigned)s.stress<=1000&&(unsigned)s.lift<=1000);
        if(county_sky(n,d)==3){
            CHECK(!s.lift);
            if(s.stress>=500&&s.water>field_soil(n,d-1).water)recovering++;
        }else if(s.lift>600)loose++;
        int yield=straw_lots(n,d,1,2);
        CHECK((unsigned)yield<=2);
        counts[yield]++;
    }
    CHECK(counts[0]&&counts[1]&&counts[2]&&recovering&&loose);
    CHECK(garden_get(COUNTY_BASE)==379);
    Patch *p=g.atlas.records+g.homes.active-1;
    for(int d=1;d<=40;d++){
        Soil s=field_soil(378,d);
        CHECK(garden_get(FIELD_WATER)==s.water&&garden_get(FIELD_STRESS)==s.stress);
        CHECK(garden_get(FIELD_LIFT)==s.lift&&garden_get(FIELD_CLOCK)/6000==(d-1)%2);
        int initial=d%4?0:17;
        farm()->stock[3]=initial;
        int expected=initial+straw_lots(378,d,p->i,p->j);
        if(expected>18)expected=18;
        g.market.day++;
        household_dawn();
        CHECK(farm()->stock[3]==expected);
        household_dawn();
        CHECK(farm()->stock[3]==expected);
    }
    printf("PASS 32000 soil histories, %d wet but stressed, %d high lift, bounded once-only straw\n",recovering,loose);
}
int main(int argc,char **argv){
    if(argc==2&&!strcmp(argv[1],"--trace")){trace();return 0;}
    fields();controls();guests();individuals();recovery();watch();
    puts("PASS household agency, reciprocal relationships, inventory, reunions and time away");
    return 0;
}
