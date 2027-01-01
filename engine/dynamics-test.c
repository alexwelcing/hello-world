// Link this file with dynamics.c only. The hash covers every coordinate,
// velocity, rotation and sleep counter in the long seeded test.
#include "dynamics.h"
#include <assert.h>
#include <stdio.h>
#include <stdlib.h>

static const Surface wood={100,350,640,380};
static const Solid desk={-500,0,-500,500,850,500};

static void tick(Body *b,const Surface *p) {
    dynamics_step(b,p,1,0,0,0,0);
}
static void flight(void) {
    Body b={.y=2000,.vx=1200,.vz=-600};
    for (int i=0;i<6;i++) tick(&b,&wood);
    assert(b.x==120 && b.z==-60);
    assert(abs(b.y-1949)<4 && b.vy==-984);
    assert(b.rx==5683 && b.rz==5083);
    int bounce=0,highest=0;
    for (int i=0;i<600;i++) {
        int vy=b.vy;
        tick(&b,&wood);
        assert(b.y>=100 && (!b.sleep || b.y==100));
        if (vy<0 && b.vy>0) bounce++;
        if (bounce && b.y>highest) highest=b.y;
    }
    assert(bounce>=3 && highest>740 && highest<1000);
    assert(b.sleep==60 && !b.vx && !b.vy && !b.vz);
    int x=b.x,z=b.z;
    for (int i=0;i<100;i++) tick(&b,&wood);
    assert(x==b.x && z==b.z && b.sleep==60);
    // Smaller restitution gives a very different outcome from the same drop.
    Surface felt=wood;
    felt.bounce=0;
    b=(Body){.y=2000};
    for (int i=0;i<60;i++) {
        tick(&b,&felt);
        assert(b.vy<=0);
    }
    assert(b.y==100 && b.sleep>0);
    Body a={.y=100,.vx=1500};
    b=a;
    felt.drag=900;
    for (int i=0;i<180;i++) { tick(&b,&felt); tick(&a,&wood); }
    assert(b.sleep==60 && !a.sleep && a.x>b.x+1000);
}

static void surfaces(void) {
    Body b={.y=1760};
    for (int i=0;i<240;i++) {
        dynamics_step(&b,&wood,1,&desk,1,0,0);
        assert(b.y>=950);
    }
    assert(b.sleep==60 && b.y==950);
    tick(&b,&wood);
    assert(!b.sleep && b.y<950 && b.vy<0); // removed support
    b=(Body){.y=950,.x=484,.vx=1100};
    for (int i=0;i<30;i++) dynamics_step(&b,&wood,1,&desk,1,0,0);
    assert(b.y<400 && b.x>850); // roll off the top
    b=(Body){.y=100,.x=590,.z=590};
    dynamics_step(&b,&wood,1,&desk,1,0,0);
    assert(b.x==590 && b.z==590); // beyond the round corner, inside inflated AABB
    b=(Body){.y=100,.x=570,.z=570,.vx=-3000,.vz=-3000};
    dynamics_step(&b,&wood,1,&desk,1,0,0);
    assert(b.x>570 && b.z>570 && b.vx>0 && b.vz>0);
    b=(Body){.y=830};
    dynamics_step(&b,&wood,1,&desk,1,0,0);
    assert(b.y==950); // dropped inside top panel
    Solid wall={0,0,-500,1,3000,500};
    Surface pebble={60,90,580,100};
    b=(Body){.y=60,.x=-90,.vx=6000};
    dynamics_step(&b,&pebble,1,&wall,1,0,0);
    assert(b.x<=-60 && b.vx<0);
}

static void collide(void) {
    Body b[2]={{.x=-110,.y=100,.vx=2000},{.x=110,.y=100,.sleep=60}};
    Surface s[2]={{100,300,1000,0},{100,300,1000,0}};
    dynamics_step(b,s,2,0,0,0,0);
    assert(b[0].vx==0 && b[1].vx==2000 && b[1].sleep==0);
    b[0]=(Body){.x=-110,.y=100,.vx=2000};
    b[1]=(Body){.x=110,.y=100};
    s[1].mass=900;
    dynamics_step(b,s,2,0,0,0,0);
    assert(b[0].vx==-1000 && b[1].vx==1000);
    assert(300*b[0].vx+900*b[1].vx==600000);
    b[0]=b[1]=(Body){.y=100};
    dynamics_step(b,s,2,0,0,0,0);
    assert(abs(b[0].x-b[1].x)>=200 && abs(b[1].x)==50);
    b[0]=(Body){.x=-210,.y=100,.vx=6000};
    b[1]=(Body){.x=210,.y=100,.vx=-6000};
    for (int i=0;i<5;i++) {
        dynamics_step(b,s,2,0,0,0,0);
        assert(b[0].x+200<=b[1].x);
    }
    assert(b[0].vx<0);
}

static void stack(void) {
    Surface s[3]={wood,wood,wood};
    Body b[3]={{.y=100,.sleep=60},{.y=900},{.y=1700}};
    for (int i=0;i<180;i++) dynamics_step(b,s,3,0,0,0,0);
    for (int i=0;i<3;i++) {
        assert(b[i].y==100+i*200);
        assert(b[i].vy==0 && b[i].sleep==60);
    }
    // Knocking the supporting sphere away wakes both supported spheres.
    b[0].vx=4200;
    for (int i=0;i<10;i++) dynamics_step(b,s,3,0,0,0,0);
    assert(b[0].x>450 && b[1].y<300 && !b[1].sleep && b[2].y<500 && !b[2].sleep);
}

static void residents(void) {
    Pusher moving={-474,0,1600,0,360,700};
    Body b={.y=100,.sleep=60};
    dynamics_step(&b,&wood,1,0,0,&moving,1);
    assert(b.x>0 && b.vx>1600 && !b.sleep);
    b=(Body){.y=850,.vy=-900};
    Pusher under={0,0,0,0,360,700};
    for (int i=0;i<60;i++) {
        dynamics_step(&b,&wood,1,0,0,&under,1);
        assert(b.y>=800);
    }
    assert(b.sleep>0 && b.y==800);
    b=(Body){.y=1100,.x=100};
    dynamics_step(&b,&wood,1,0,0,&under,1);
    assert(b.x==100 && b.vy<0);
    b=(Body){.x=-100,.y=100,.sleep=60};
    Solid wall={0,0,-500,1,1600,500};
    for (int i=0;i<60;i++) {
        moving.x=-560+i*7;
        dynamics_step(&b,&wood,1,&wall,1,&moving,1);
        assert(b.x<=-100);
    }
}

static uint32_t random_state=42;
static int random_delta(void) {
    random_state=random_state*1664525u+1013904223u;
    return (int)(random_state%12001u)-6000;
}
static uint32_t exercise(void) {
    const Solid walls[]={
        {-4100,0,-3100,-4000,3000,3100},{4000,0,-3100,4100,3000,3100},
        {-4100,0,-3100,4100,3000,-3000},{-4100,0,3000,4100,3000,3100},
        {-4100,3000,-3100,4100,3100,3100},{-500,0,-500,500,850,500}
    };
    const Surface properties[]={{100,160,670,372},{85,510,810,279},{135,190,451,460}};
    Body b[]={{.x=1234,.y=1900},{.x=-1784,.y=950},{.y=1450}};
    Pusher paw={-1840,910,700,580,318,732};
    uint32_t hash=2166136261u;
    for (int f=0;f<60000;f++) {
        if (f%47==0) {
            Body *strike=b+(f%3);
            strike->vx=random_delta();
            strike->vy=abs(random_delta());
            strike->vz=random_delta();
        }
        if (paw.x>3200 || paw.x< -3200) paw.vx=-paw.vx;
        if (paw.z>2200 || paw.z< -2200) paw.vz=-paw.vz;
        dynamics_step(b,properties,3,walls,6,&paw,1);
        paw.x+=paw.vx/60;
        paw.z+=paw.vz/60;
        for (int i=0;i<3;i++) {
            Body t=b[i];
            int r=properties[i].radius;
            assert(abs(t.x)<=4000-r && abs(t.z)<=3000-r && t.y>=r && t.y<=3000-r);
            assert(abs(t.vx)<=6000 && abs(t.vy)<=6000 && abs(t.vz)<=6000);
            assert(t.rx>=0 && t.rx<6283 && t.ry>=0 && t.ry<6283 && t.rz>=0 && t.rz<6283);
            assert(t.sleep>=0 && t.sleep<=60);
            int words[]={t.x,t.y,t.z,t.vx,t.vy,t.vz,t.rx,t.ry,t.rz,t.sleep};
            for (int j=0;j<10;j++) hash=(hash^(uint32_t)words[j])*16777619u;
        }
    }
    return hash;
}

int main(void) {
    flight(); surfaces(); collide(); stack(); residents();
    uint32_t hash=exercise();
    assert(hash==UINT32_C(0x4aa0741c)); // same trace on native FTLC, WASI and GCC
    printf("PASS gravity, rolling, sleep, support, furniture, inertia, resident contacts, 60000 steps %08x\n",hash);
    return 0;
}
