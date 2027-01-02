#include "trail.h"
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

#define CHECK(X) do{if(!(X)){fprintf(stderr,"yard test failed line %d tick %d state %d load %d goal %d: %s\n",__LINE__,g.tick,g.yard.state,g.yard.load,g.yard.goal,#X);exit(1);}}while(0)
static int trace,steps,checks;
static uint8_t held[MAX_SNAPSHOT];
static void checkpoint(void){
    int n=garden_save();
    CHECK(snapshot_schema(n)==8);
    memcpy(held,garden_buffer(),n);
    CHECK(garden_load(n)&&garden_save()==n&&!memcmp(held,garden_buffer(),n));
    if(trace)printf("C %d %u\n",n,digest(held,n));
    ++checks;
}
static void step(int command){
    int result=garden_step(command);
    if(trace)printf("%d %u %d\n",command,garden_record(),result);
    ++steps;
}
static void until(int field,int value,int limit){
    while(limit-->0&&garden_get(field)!=value)step(0);
    CHECK(garden_get(field)==value);
}
static void approach(void){
    garden_init(42,0);
    if(trace)puts("I");
    step(MERCY_OPEN);
    step(garden_farm(921,4));
    step(FOLLOW_TRAIL);
    until(YARD_BASE,1,6000);
    CHECK(g.yard.visits==1&&g.yard.iron&&!g.yard.load);
    checkpoint();
}
static void pickup(void){
    step(YARD_IRON);
    until(983,0,300);
    CHECK(!g.yard.alarm);
    checkpoint();
    step(YARD_CRATE);
    until(986,1,450);
    CHECK(!g.yard.alarm);
    checkpoint();
}
static void retrace(int stock){
    until(TRAIL_LEGS,1,6500);
    CHECK(g.walk.path.i==-15316&&g.walk.path.j==8501);
    step(RETRACE);
    until(978,1,7000);
    CHECK(g.yard.visits==2&&!g.yard.iron&&g.yard.load==3);
    CHECK(g.homes.records[g.yard.owner-1].stock[0]==stock);
    checkpoint();
    step(YARD_CRATE);
    CHECK(!g.yard.goal&&g.yard.load==3);
    step(YARD_RUTS);
    until(TRAIL_LEGS,2,7000);
    CHECK(g.walk.path.i==-15318&&g.walk.path.j==8506);
    CHECK(g.homes.records[g.yard.owner-1].stock[0]==stock);
    checkpoint();
}
int main(int argc,char **argv){
    trace=argc==2&&!strcmp(argv[1],"--trace");
    approach();
    int saved=garden_save();
    // Checksummed but inconsistent imports must not replace the live garden.
    put32(garden_buffer()+HOME_SNAPSHOT+12,99);
    put32(garden_buffer()+12,digest(garden_buffer()+16,saved-16));
    CHECK(!garden_load(saved)&&!garden_load(saved-1));
    CHECK(garden_save()==saved&&!memcmp(held,garden_buffer(),saved));
    int tx0=g.walk.agent[0].tx,tx1=g.walk.agent[1].tx;
    int stock=g.homes.records[g.yard.owner-1].stock[0];
    step(170);
    for(int i=0;i<60;i++)step(0);
    CHECK(g.yard.preview&&g.walk.agent[0].tx==tx0);
    pickup();
    step(YARD_SOUTH);
    until(989,5,4);
    for(int i=0;i<225;i++)step(0);
    CHECK(g.yard.load==1&&g.yard.goal==5);
    checkpoint();
    until(986,3,1100);
    CHECK(g.walk.agent[0].tx==tx0&&g.walk.agent[1].tx==tx1&&!g.walk.path.legs);
    CHECK(g.homes.records[g.yard.owner-1].stock[0]==stock+1);
    checkpoint();
    until(978,4,450);
    CHECK(g.walk.agent[0].tx==tx0&&g.walk.agent[1].tx==tx1);
    retrace(stock+1);
    approach();
    until(TRAIL_LEGS,1,6000);
    CHECK(g.yard.load==4&&g.walk.path.i==-15316&&g.walk.path.j==8501);
    checkpoint();
    approach();
    int fruit=g.progress.bag[0];
    step(YARD_FRUIT);step(YARD_FRUIT);
    CHECK(g.progress.bag[0]==fruit-1);
    step(YARD_CRATE);
    for(int i=0;i<600&&!g.yard.alarm;i++)step(0);
    CHECK(g.yard.alarm);
    int warning=0;
    for(int i=0;i<700&&!warning;i++){
        step(0);
        for(int j=2;j<29;j++)warning+=g.yard.b[j].phase==3;
    }
    CHECK(warning==1);
    checkpoint();
    until(986,1,800);
    step(YARD_SWEEP);
    CHECK(g.yard.brace);
    step(YARD_DROP);
    CHECK(!g.yard.load&&g.yard.roll);
    checkpoint();
    step(YARD_RUTS);
    until(978,4,900);
    checkpoint();
    approach();
    step(YARD_START);
    step(YARD_JUMP);
    for(int i=0;i<70;i++)step(0);
    CHECK(g.residents[0].leaps&&g.residents[1].leaps);
    step(YARD_SWEEP);
    for(int i=0;i<45;i++)step(0);
    CHECK(g.residents[0].sweeps&&g.residents[1].sweeps);
    step(YARD_JUMP);
    for(int i=0;i<20;i++)step(0);
    step(YARD_JUMP);
    CHECK(g.yard.b[0].aux);
    checkpoint();
    for(int i=0;i<72;i++)step(0);
    CHECK(g.residents[0].doubles);
    step(0x38000000|(960<<12)|1860);
    until(989,0,400);
    CHECK(g.yard.b[0].x>=9450);
    checkpoint();
    if(!trace)printf("PASS Clatter Yard %d motors, %d restores, detour, cargo, return, quiet pass, signal, stagger, brace and moves\n",steps,checks);
    return 0;
}
