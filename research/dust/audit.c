// Research only. No writes to a player's world. Build instructions in audit.md.
#include "internal.h"
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

#define REQUIRE(x) do { if(!(x)){fprintf(stderr,"line %d day %d: %s\n",__LINE__,g.market.day,#x); exit(1);} } while(0)
enum { DAYS=365, TICKS=6000, FOOD=0, ADA=0, TRADERS=3, STATION_COUNTY=501 };
typedef struct {
    int bins[TRADERS], excess[TRADERS], days[TRADERS], cargo[TRADERS], tills[TRADERS];
    int release[TRADERS], grants[TRADERS], at_stall[TRADERS], end_cash[TRADERS];
    int days_short, possible, days_possible, pantry, county, household, blocked;
    int reeds[TRADERS], oil[TRADERS], fiber[TRADERS];
    int county_grant, home_hardship, county_hardship, hungry, hunger[TRADERS];
    int served, missed, demand, actual_short_days, mandatory;
} Sample;
static int lo(int x,int y){return x<y?x:y;}
static int nonneg(int x){return x<0?0:x;}
static void send(int c){REQUIRE(garden_step(c)&ACCEPT);}
static void setup(int seed,int visited){
    garden_init(seed,0);send(MERCY_OPEN);
    for(int i=1;i<=visited;i++){
        send(garden_farm(STATION_COUNTY,i));
        REQUIRE(garden_get(HOUSEHOLD_COUNTY)==STATION_COUNTY);
        send(END_WALK);
    }
    REQUIRE(g.market.day==1&&g.atlas.count==visited);
}
static int total_food(void){
    int value=g.market.pantry+g.caravan.county[STATION_COUNTY-1].stock[FOOD];
    for(int i=0;i<TRADERS;i++)value+=g.market.stock[i][FOOD];
    return value;
}
// Hold trade timing constant up to the instant of clearance. An unchanged
// split run must give the same world as 365 ordinary NEXT_DAWN calls.
// The pre-step replay word changes with the position of the split.
static unsigned char reference[MAX_SNAPSHOT];
static int control(int seed,int farms){
    setup(seed,farms);
    for(int d=0;d<DAYS;d++)send(NEXT_DAWN);
    int n=garden_save();REQUIRE(n>0);
    memcpy(reference,garden_buffer(),n);
    return n;
}
static Sample run(int seed,int farms,int reserve,int mask,int bytes){
    setup(seed,farms);
    Sample a={0};
    Market *m=&g.market;
    County *home=&g.caravan.county[STATION_COUNTY-1];
    for(int day=0;day<DAYS;day++){
        caravan_tick(TICKS-m->clock);
        m->clock=TICKS; // NEXT_DAWN now has zero remaining travel ticks.
        int sky=garden_get(FORECAST);
        int demand=3+(sky==1)+2*(sky==2);
        int fresh=m->pump?(sky==2?1:3)+(sky==3?2:0):0;
        int draw=lo(lo(m->stock[ADA][FOOD]+fresh,60),lo(2,nonneg(demand-m->pantry)));
        int need=nonneg(demand-m->pantry-draw);
        a.demand+=demand;
        a.mandatory+=draw;
        int remaining=need,before=total_food();
        if(need){
            a.days_short++;
            a.pantry+=m->pantry;
            a.county+=home->stock[FOOD];
            for(int n=0;n<farms;n++)a.household+=g.homes.records[n].stock[FOOD];
            int possible=0,held[TRADERS];
            for(int i=0;i<TRADERS;i++){
                Trader *t=g.caravan.trader+i;
                // Protect the normal draw from existing stock first. Keep
                // committed fresh deliveries and all travelling cargo out.
                int bins=nonneg(m->stock[i][FOOD]-(i==ADA?draw:0));
                int excess=nonneg(bins-reserve);
                if(i==ADA&&m->stock[i][FOOD]+fresh>60){
                    excess=0;a.blocked++;
                }
                a.bins[i]+=bins;a.excess[i]+=excess;a.days[i]+=(excess>0);
                a.cargo[i]+=t->good==FOOD?t->load:0;
                a.tills[i]+=m->till[i];a.reeds[i]+=m->stock[i][1];
                a.oil[i]+=m->stock[i][2];a.fiber[i]+=m->stock[i][3];
                a.at_stall[i]+=(t->phase==AT_STALL&&excess>0);
                possible+=excess;
                // Standing authorization. Rotate first donor by day. No
                // assumption that a traveller can personally open a gate.
                held[i]=excess;
            }
            a.possible+=lo(need,possible);a.days_possible+=(possible>0);
            if(mask&8){
                int n=lo(remaining,nonneg(home->stock[FOOD]-reserve));
                home->stock[FOOD]-=n;m->pantry+=n;remaining-=n;
                a.county_grant+=n;
            }
            for(int j=0;j<TRADERS;j++){
                int i=(day+j)%TRADERS;
                if(!(mask&(1<<i)))continue;
                if((mask&16)&&g.caravan.trader[i].phase!=AT_STALL)continue;
                int n=lo(remaining,held[i]);
                m->stock[i][FOOD]-=n;m->pantry+=n;remaining-=n;
                a.release[i]+=n;a.grants[i]+=(n>0);
            }
        }
        REQUIRE(total_food()==before);
        send(NEXT_DAWN);
        REQUIRE(m->shortage==remaining);
        a.actual_short_days+=remaining>0;
        a.home_hardship+=home->hardship>=4;
        a.county_hardship+=g.caravan.hungry;
        for(int n=0;n<farms;n++)for(int i=0;i<2;i++)
            a.hungry+=g.homes.records[n].kin[i].hunger>=850;
        for(int i=0;i<TRADERS;i++)a.hunger[i]+=g.caravan.trader[i].hunger>=850;
    }
    a.served=m->served;a.missed=m->missed;
    REQUIRE(m->day==DAYS+1&&a.served+a.missed==a.demand);
    for(int i=0;i<TRADERS;i++)a.end_cash[i]=m->till[i]+g.caravan.trader[i].purse;
    int n=garden_save();REQUIRE(n>0);
    if(!mask){
        REQUIRE(n==bytes);
        for(int j=0;j<n;j++)if(reference[j]!=garden_buffer()[j]){
            REQUIRE((j>=12&&j<16)||!strcmp(wire_field(j),"record"));
        }
    }
    REQUIRE(garden_load(n));
    return a;
}
static void show(const char *key,const int *v){
    printf(",\"%s\":[%d,%d,%d]",key,v[0],v[1],v[2]);
}
static void print_row(int seed,int farms,int buffer,int mask,int bytes){
    Sample a=run(seed,farms,buffer,mask,bytes);
    printf("{\"seed\":%d,\"farms\":%d,\"buffer\":%d,\"mask\":%d",seed,farms,buffer,mask);
    printf(",\"demand\":%d,\"served\":%d,\"missed\":%d,\"shortDays\":%d,\"standardDraw\":%d",
        a.demand,a.served,a.missed,a.actual_short_days,a.mandatory);
    printf(",\"preReleaseShortDays\":%d,\"coverableMeals\":%d,\"coverableDays\":%d,\"capacityExclusions\":%d",
        a.days_short,a.possible,a.days_possible,a.blocked);
    printf(",\"pantry\":%d,\"countyStore\":%d,\"farmStores\":%d",a.pantry,a.county,a.household);
    show("shelf",a.bins);show("excess",a.excess);show("daysOver",a.days);
    show("presentDaysOver",a.at_stall);show("travelling",a.cargo);show("tills",a.tills);
    show("reeds",a.reeds);show("oil",a.oil);show("fiber",a.fiber);
    show("traderHungerDays",a.hunger);
    printf(",\"countyGrant\":%d,\"homeHardshipDays\":%d,\"countyHardshipDays\":%d,\"residentHungerDays\":%d",
        a.county_grant,a.home_hardship,a.county_hardship,a.hungry);
    show("released",a.release);show("releaseDays",a.grants);show("finalCash",a.end_cash);
    printf("}");
}
int main(void){
    printf("{\"traders\":[\"Ada Pike\",\"Orris Vane\",\"Moth Bell\"],\"dawns\":%d,\"county\":%d,\"rows\":[\n",DAYS,STATION_COUNTY);
    int first=1;
    for(int f=0;f<=8;f+=8)for(int s=42;s<=44;s++){
        int bytes=control(s,f);
        const int buffers[]={2,2,2,2,2,2,2,4,4,0,0},masks[]={0,1,2,4,7,8,23,0,7,0,7};
        for(int k=0;k<(s==42?11:7);k++){
            if(!first)puts(",");
            first=0;print_row(s,f,buffers[k],masks[k],bytes);
        }
    }
    puts("\n]}");
    return 0;
}
