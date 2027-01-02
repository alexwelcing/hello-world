// Standalone yard geometry and crowd checks. Link with swarm.c only.
#include "yard.h"
#include <assert.h>
#include <stdio.h>
#include <string.h>

static int hits;
void yard_hit(Yard *y,int victim,int attacker){
    assert(!y->b[victim].cool&&y->b[attacker].phase==4);
    ++hits;
    y->b[victim].cool=20;
}
static Yard fresh(void){
    Yard y={.state=2,.iron=1,.x=17000,.z=12000};
    y.b[0]=(YardBody){.x=4000,.z=25000};
    y.b[1]=(YardBody){.x=4000,.z=26500};
    swarm_init(&y);
    assert(swarm_valid(&y));
    hits=0;
    return y;
}
static void step(Yard *y,int ticks){
    while(ticks--){
        ++y->time;
        if(y->alarm)++y->alarm;
        if(y->lure)--y->lure;
        for(int i=0;i<2;i++)if(y->b[i].cool)--y->b[i].cool;
        swarm_step(y);
        assert(swarm_valid(y));
    }
}
static void route(int x,int z,int gx,int gz,int radius){
    for(int i=0;i<550&&(x!=gx||z!=gz);i++){
        int dx,dz;
        yard_steer(x,z,gx,gz,radius,112,&dx,&dz);
        assert(yard_line(x,z,x+dx,z+dz));
        x+=dx;z+=dz;
        assert(yard_clear(x,z,radius));
    }
    assert(x==gx&&z==gz);
}
static void geometry(void){
    assert(!yard_line(11900,13900,13600,13900));
    assert(yard_line(10500,16650,15600,16650));
    assert(!yard_clear(10250,18550,370));
    assert(yard_clear(12750,16650,1370));
    assert(!yard_clear(12750,16350,1370));
    route(17000,12000,12750,16650,1370);
    route(12750,16650,4400,25700,1370);
    route(17000,12000,16000,27300,1370);
    route(16000,27300,4400,27300,1370);
    route(16000,27300,4400,25700,370);
    // Regressions for millimetre rounding on a near-tangent line.
    route(12417,15285,3664,6906,235);
    route(10081,8788,20590,12710,410);
}
static void roadside(void){
    Yard y=fresh();
    y.state=1;
    y.b[12].phase=3;
    int moved=0;
    for(int tick=0;tick<400;tick++){
        ++y.time;
        swarm_watch(&y);
        assert(swarm_valid(&y)&&!hits&&y.iron&&!y.alarm&&!y.load);
        assert(y.x==17000&&y.z==12000);
        for(int i=2;i<29;i++){
            assert(y.b[i].phase<=1);
            if(y.b[i].vx||y.b[i].vz)moved|=1<<i;
        }
    }
    assert(moved==(1<<29)-4);
}
static void signals(void){
    Yard a=fresh();
    step(&a,200);
    assert(!a.alarm&&!hits&&!a.load);
    a.b[0].x=9500;a.b[0].z=17500;
    for(int t=0;t<60&&a.b[2].phase!=2;t++)step(&a,1);
    assert(a.b[2].phase==2);
    Yard b=a;
    b.iron=0;
    step(&a,27);
    assert(!a.alarm);
    step(&a,1);
    assert(a.alarm==1);
    step(&b,50);
    assert(!b.alarm);
    // A matched simulation from the same alarm snapshot must agree even
    // when a different yard pose has used the visibility cache in between.
    Yard copy=a;
    step(&a,215);
    step(&b,42);
    step(&copy,215);
    assert(!memcmp(&a,&copy,sizeof a));
    Yard c=fresh();
    c.lure=360;
    step(&c,215);
    for(int i=5;i<29;i++){
        int x=c.b[i].x-16000,z=c.b[i].z-23500;
        assert((x*x+z*z<2200*2200)==(i>=13));
    }
    assert(!hits&&!c.alarm);
}
static void contacts(void){
    Yard y=fresh();
    y.iron=0;y.alarm=4;
    y.b[0].x=13800;y.b[0].z=16300;
    step(&y,1);
    assert(y.b[3].phase==3);
    step(&y,17);
    assert(!hits);
    step(&y,8);
    assert(hits==1);
    // Pip has stepped aside. The ram must finish its locked charge and
    // strike the hired blocker, without a second hit on either monster.
    y=fresh();
    y.b[12]=(YardBody){.x=22000,.z=17000,.phase=3,.age=12,.aimx=1000};
    y.b[3].x=24600;y.b[3].z=17000;
    step(&y,12);
    assert(!hits&&y.b[3].hit&&y.b[12].phase==6);
    // A fence in the same lane stops the next run instead.
    y=fresh();
    y.b[12]=(YardBody){.x=12215,.z=13500,.phase=4,.aimx=1000};
    y.b[0].x=13500;y.b[0].z=13500;
    step(&y,1);
    assert(!hits&&y.b[12].phase==6&&y.b[12].x==12215);
    y.b[12].phase=4;y.b[11].phase=3;
    assert(!swarm_valid(&y));
}
static void laden(void){
    Yard y=fresh();
    y.load=1;
    y.b[0]=(YardBody){.x=y.x,.z=y.z-950};
    y.b[1]=(YardBody){.x=y.x,.z=y.z+950};
    // A recovering guard and cutter both have to yield their positions
    // when the partners move the load between them.
    y.b[3]=(YardBody){.phase=6,.x=y.x-690,.z=y.z};
    y.b[8]=(YardBody){.phase=6,.x=y.x+560,.z=y.z+550};
    step(&y,1);
    assert(y.b[3].x<=y.x-875&&y.b[8].x>=y.x+700);
    assert(y.x==17000&&y.z==12000&&y.load==1);
}
static void seizure(void){
    Yard y=fresh();
    y.iron=0;
    y.b[0].x=18200;y.b[0].z=16800;
    step(&y,140);
    assert(!y.load);
    for(int i=0;i<100&&!y.load;i++)step(&y,1);
    assert(y.load==2);
    Yard rescue=y;
    rescue.b[4].hit=24;
    step(&rescue,1);
    assert(!rescue.load);
    while(y.load==2&&y.time<300){
        step(&y,1);
        assert(yard_clear(y.x,y.z,1370));
    }
    assert(y.load==4);
}
int main(void){
    geometry();roadside();signals();contacts();laden();seizure();
    puts("Clatter Yard geometry, sensing, charge lock, shipment and replay passed");
    return 0;
}
