// Link with dynamics.c and compound.c. No world or camera state is required.
#include "compound.h"
#include <assert.h>
#include <stdio.h>
#include <stdlib.h>

static const Surface wood={100,435,550,700};
static void tick(Compound *c,int n){
    compound_step(c,n,0,0,0,0,0,0,0,0);
}
static void geometry(void){
    Compound fork={.kind=FORK};
    assert(compound_hit(&fork,280,140,20,0,100));
    assert(!compound_hit(&fork,280,0,20,0,100)); // inside the fork
    assert(compound_hit(&fork,-304,0,20,0,100));
    assert(!compound_hit(&fork,-304,0,20,110,200));
    fork.yaw=1571;
    assert(compound_hit(&fork,140,-280,20,0,100));
    assert(!compound_hit(&fork,0,-280,20,0,100));
    assert(compound_hit(&fork,0,304,20,0,100));
    Compound bench={.kind=LOW_BENCH,.y=72};
    assert(compound_support(&bench,545,0,0)==612);
    assert(compound_support(&bench,580,0,0)==INT32_MIN);
    assert(compound_support(&bench,580,0,40)==612);
    assert(!compound_hit(&bench,0,0,100,0,480));
    assert(compound_hit(&bench,436,-182,100,0,480));
    assert(!compound_hit(&bench,436,-182,100,612,760));
    bench.yaw=785;
    assert(compound_support(&bench,380,-380,0)==612);
    assert(compound_support(&bench,430,110,0)==INT32_MIN);
}
static void tilted(void){
    // A bench rolled 90 degrees around world X presents its narrow edge.
    Compound side={.kind=LOW_BENCH,.y=258,.qx=707107,.qw=707107};
    assert(compound_valid(&side)&&compound_center(&side)==258);
    assert(compound_bottom(&side)==0&&compound_top(&side)==516);
    assert(compound_support(&side,0,500,0)==516);
    assert(compound_support(&side,0,200,0)==INT32_MIN);
    assert(compound_support(&side,436,200,0)==485);
    assert(!compound_hit(&side,0,210,55,0,600));
    assert(compound_hit(&side,0,500,55,0,600));
    Compound flipped={.kind=LOW_BENCH,.y=540,.qx=1000000};
    assert(compound_bottom(&flipped)==0&&compound_top(&flipped)==540);
    assert(compound_support(&flipped,0,0,0)==80);
    assert(compound_support(&flipped,436,182,0)==540);
    assert(!compound_hit(&flipped,0,0,100,82,540));
    assert(compound_hit(&flipped,436,182,100,82,540));
    flipped.qw=250000;
    assert(!compound_valid(&flipped));
    flipped.qw=0;flipped.wx=-6001;
    assert(!compound_valid(&flipped));
}
static void tumble(void){
    for(int kind=STEP_STOOL;kind<=FORK;kind++){
        Compound c={.kind=kind,.y=1300,.vx=2000,.vy=3500,.vz=1500,
                    .wx=5600,.spin=2750,.wz=-4350};
        int inverted=0,turned=0,hit=0;
        for(int i=0;i<300;i++){
            tick(&c,1);
            assert(compound_valid(&c)&&compound_bottom(&c)>=0);
            if(!compound_bottom(&c))hit=1;
            if(!hit&&compound_center(&c)<c.y)inverted=1;
            if(!hit&&c.qw<0)turned=1;
        }
        assert(hit&&inverted&&turned);
        assert(!c.vx&&!c.vy&&!c.vz&&!c.wx&&!c.spin&&!c.wz);
        Compound prior=c;
        for(int i=0;i<60;i++)tick(&c,1);
        assert(c.x==prior.x&&c.z==prior.z&&c.y==prior.y);
        assert(c.qw==prior.qw&&c.qx==prior.qx&&c.qy==prior.qy&&c.qz==prior.qz);
        if(kind!=FORK)assert(compound_center(&c)<c.y); // stayed upside down
    }
    // Same falling weight, set spinning in opposite directions. The
    // world COM stays on the same parabola as the base swings around it.
    Compound a={.kind=STEP_STOOL,.y=2000,.wz=5000},b=a;
    b.wz=-5000;
    for(int i=0;i<15;i++){
        tick(&a,1);tick(&b,1);
        assert(a.x==-b.x&&a.qz==-b.qz&&a.y==b.y);
        assert(compound_center(&a)==compound_center(&b));
    }
    assert(a.x>240&&b.x< -240);
}
static void far_origin(void){
    // Translate the same flight and wall impact over half a kilometre.
    // No precision loss may leak the absolute trail address into motion.
    enum { D=550000 };
    Compound a={.kind=LOW_BENCH,.x=-1500,.y=850,.vx=4500,.wx=1400,.wz=-2700};
    Compound b=a;b.x+=D;b.z-=D;
    Solid near={0,0,-4000,100,2500,4000};
    Solid far={D,0,-D-4000,D+100,2500,-D+4000};
    for(int t=0;t<180;t++){
        compound_step(&a,1,&near,1,0,0,0,0,0,0);
        compound_step(&b,1,&far,1,0,0,0,0,0,0);
        assert(a.x==b.x-D&&a.z==b.z+D&&a.y==b.y&&a.x<0);
        assert(a.qx==b.qx&&a.qy==b.qy&&a.qz==b.qz&&a.qw==b.qw);
    }
    // A rest pose on a corner cannot sleep through unbalanced torque.
    a=(Compound){.kind=STEP_STOOL,.qx=382683,.qw=923880};
    a.y=-compound_bottom(&a);
    tick(&a,1);
    assert(a.wx!=0);
    // A pusher only in range on the last substep must wake a sleeper.
    a=(Compound){.kind=STEP_STOOL};
    Pusher p={-640,0,1800,0,313,750};
    compound_step(&a,1,0,0,&p,0,1,0,0,0);
    assert(a.vx>0);
}
static void flight(void){
    Compound stick={.kind=FORK,.x=-500,.y=1500,.vx=1200,.vy=200,.vz=1800,.spin=2400};
    for(int i=0;i<6;i++)tick(&stick,1);
    assert(stick.x==-380&&stick.z==180&&stick.yaw==240);
    assert(stick.vy==-784&&abs(stick.y-1469)<4);
    for(int i=0;i<180;i++)tick(&stick,1);
    assert(!stick.y&&!stick.vy&&!stick.vx&&!stick.vz&&!stick.spin);
    assert(stick.x>0&&stick.z>700&&stick.yaw!=240);
}
static void stack(void){
    const Solid floorbox={-6000,0,-12000,6000,444,0};
    Compound c[]={{.kind=LOW_BENCH,.y=700,.z=-3000},{.kind=STEP_STOOL,.y=1600,.z=-3000},
                  {.kind=FORK,.y=2100,.z=-3000}};
    Body a={.y=2510,.z=-3000};
    for(int i=0;i<360;i++){
        dynamics_step(&a,&wood,1,&floorbox,1,0,0);
        compound_step(c,3,&floorbox,1,0,0,0,&a,&wood,1);
    }
    assert(c[0].y==444&&c[1].y==984&&c[2].y==1344&&a.y==1544);
    assert(!c[0].vy&&!c[1].vy&&!c[2].vy&&!a.vy);
    tick(c,3);
    assert(c[0].y<444&&c[2].y<1344); // support removed
}
static void passage(void){
    Compound c={.kind=LOW_BENCH};
    Body a={.y=100,.z=-530,.vz=3400};
    for(int i=0;i<23;i++){
        dynamics_step(&a,&wood,1,0,0,0,0);
        compound_step(&c,1,0,0,0,0,0,&a,&wood,1);
    }
    assert(!c.z&&a.z>560&&a.vz>0);
    a=(Body){.x=436,.y=100,.z=-530,.vz=3400};
    for(int i=0;i<8;i++){
        dynamics_step(&a,&wood,1,0,0,0,0);
        compound_step(&c,1,0,0,0,0,0,&a,&wood,1);
    }
    assert(c.z>0&&c.yaw>3142&&a.z< -350&&a.vz<0); // leg strike
}
static void residents(void){
    Compound c={.kind=STEP_STOOL};
    Pusher mover={-613,164,1800,0,313,750};
    int feet=360;
    compound_step(&c,1,0,0,&mover,&feet,1,0,0,0);
    assert(!c.x&&!c.yaw);
    feet=0;
    compound_step(&c,1,0,0,&mover,&feet,1,0,0,0);
    assert(c.vx>0&&c.spin>0&&c.x>0&&c.yaw>0);
    // The shove reached the seat above the centre of mass. The moving
    // top is tilted, and its height is now a function of the paw location.
    assert(c.wz<0&&c.qz<0&&compound_bottom(&c)==0);
    assert(compound_support(&c,-150,0,0)>compound_support(&c,150,0,0));
    for(int i=0;i<90;i++)tick(&c,1);
    assert(!c.vx&&!c.spin);
    assert(compound_support(&c,-300,0,0)==INT32_MIN);
}
static void impacts(void){
    Compound c[]={{.kind=LOW_BENCH,.x=-930,.vx=3000,.z=-121},{.kind=STEP_STOOL}};
    for(int i=0;i<5;i++)tick(c,2);
    assert(c[0].vx>0&&c[0].vx<2800&&c[1].vx>1800&&c[1].x>0);
    assert(c[1].spin>0&&c[0].spin<0); // projecting front leg contacts first
    Solid fence={1000,-500,-2000,1020,1400,2000};
    Compound stick={.kind=FORK,.x=0,.vx=6000};
    for(int i=0;i<60;i++){
        compound_step(&stick,1,&fence,1,0,0,0,0,0,0);
        assert(stick.x<1000);
    }
    assert(stick.x<620);
    Compound angled={.kind=STEP_STOOL,.x=550,.vx=1600,.yaw=380};
    for(int i=0;i<5;i++)compound_step(&angled,1,&fence,1,0,0,0,0,0,0);
    assert(angled.spin<0&&angled.yaw<380); // leading corner of the top
}
// Stress simultaneous contacts in a bounded island. Every random draw is
// sequenced separately so the same inputs can be repeated across compilers.
static uint32_t seed=456;
static int rng(int n){seed=seed*1664525u+1013904223u;return (int)(seed%(2*n+1))-n;}
uint32_t compound_exercise(void){
    seed=456;
    const Solid wall[]={
        {-4500,0,-4400,-4000,9000,4400},{4000,0,-4400,4500,9000,4400},
        {-4500,0,-4200,4500,9000,-4000},{-4500,0,4000,4500,9000,4200},
        {-800,0,-800,800,800,800}
    };
    const Surface material[]={{109,164,250,1490},{132,466,690,1120},{164,275,445,2070}};
    Body sphere[]={{.x=1500,.y=1450},{.x=-1500,.y=760},{.x=1800,.y=200}};
    Compound c[]={{.kind=STEP_STOOL,.z=-2600},{.kind=LOW_BENCH,.x=1700,.z=-2660},{.kind=FORK,.x=-1500,.z=-2200},
        {.kind=STEP_STOOL,.z=2555},{.kind=LOW_BENCH,.x=-1470,.z=2100},{.kind=FORK,.x=1846,.z=2000}};
    Pusher p={-2300,1600,0,0,340,720};
    uint32_t hash=2166136261u;
    for(int i=0;i<20000;i++){
        if(i%43==0){
            Compound *a=c+i%6;
            a->vx=rng(6000);a->vz=rng(6000);a->vy=abs(rng(4600));a->spin=rng(5950);
        }
        if(i%37==0){
            Compound *a=c+(i/37)%6;
            a->wx=rng(6000);a->wz=rng(6000);
        }
        if(i%31==0){
            Body *b=sphere+i%3;
            b->vx=rng(6000);b->vz=rng(6000);b->vy=abs(rng(5950));
        }
        if(i%29==0){p.vx=rng(2640);p.vz=rng(3550);}
        if(abs(p.x)>3700)p.vx=p.x>0?-1620:1620;
        if(abs(p.z)>3700)p.vz=p.z>0?-1840:1840;
        dynamics_step(sphere,material,3,wall,5,&p,1);
        compound_step(c,6,wall,5,&p,0,1,sphere,material,3);
        p.x+=p.vx/60;p.z+=p.vz/60;
        for(int j=0;j<6;j++){
            Compound *a=c+j;
            assert(compound_valid(a));
            assert(abs(a->x)<=4000&&abs(a->z)<=4000&&compound_bottom(a)>=0);
            assert(abs(a->vx)<=6000&&abs(a->vz)<=6000&&abs(a->vy)<=6000);
            assert(a->yaw>=0&&a->yaw<6283&&abs(a->spin)<=6000);
            hash=(hash^(unsigned)a->qx^((unsigned)a->qy<<7))*16777619u;
            hash=(hash^(unsigned)a->qz^((unsigned)a->qw<<9))*16777619u;
            hash=(hash^(unsigned)a->wx^((unsigned)a->wz<<11))*16777619u;
            hash=(hash^(unsigned)a->x^((unsigned)a->z<<15))*16777619u;
            hash=(hash^(unsigned)a->y^((unsigned)a->yaw<<14))*16777619u;
        }
        for(int j=0;j<3;j++){
            Body *b=sphere+j;
            assert(abs(b->x)<=4000-material[j].radius&&abs(b->z)<=4000-material[j].radius&&b->y>=material[j].radius);
        }
    }
    return hash;
}

int main(void){
    geometry();tilted();tumble();far_origin();flight();stack();passage();residents();impacts();
    uint32_t hash=compound_exercise();
    assert(hash==UINT32_C(0x95810572));
    printf("Compound contact trace %08x\n",hash);
    puts("PASS three-axis tumble, inverted and side support, settling, fork gap, ballistic spin, stacked loads, leg impacts, foot height, torque and thin wall");
}
