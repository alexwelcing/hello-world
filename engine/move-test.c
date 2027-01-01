// Integration cases use the public input surface. Contact probes hold the
// rest of an island still for one motor at a time to isolate each impulse.
#include "trail.h"
#include "pose.h"
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

static int checks,reloads;
static uint8_t saved[MAX_SNAPSHOT];
static void check(int ok,const char *reason){
    if(ok)return;
    fprintf(stderr,"move failure at %d.%d, %d/%d vs %d/%d: %s\n",g.tick,g.substep,
        g.move[0].kind,g.move[0].stage,g.move[1].kind,g.move[1].stage,reason);
    exit(1);
}
static int step(int intent){
    int e=garden_step(intent);
    check(practice_valid(&g),"invalid motor checkpoint");
    if(g.handling.ready)check(handling_valid(&g),"invalid handler");
    ++checks;
    return e&ACCEPT;
}
static void reload(void){
    int size=garden_save();
    check(snapshot_schema(size)==4,"practice did not use atlas checkpoint");
    memcpy(saved,garden_buffer(),size);
    int32_t poses[2][POSE_WORDS];
    for(int i=0;i<2;i++)pose_sample(i,poses[i]);
    garden_init(177,0);
    check(garden_load(size),"rejected own checkpoint");
    check(garden_save()==size&&!memcmp(saved,garden_buffer(),size),"lossy checkpoint");
    for(int i=0;i<2;i++)for(int k=0;k<POSE_WORDS;k++)
        check(garden_get((i?MOVE_BRIN:MOVE_PIP)+32+k)==poses[i][k],"pose changed on reload");
    ++reloads;
}
static void enter(int command,int phase){
    check(step(command),"failed door command");
    for(int t=0;t<600&&g.progress.den_phase!=phase;t++)step(NONE);
    check(g.progress.den_phase==phase,"stalled doorway");
}
static void settle(int i){
    for(int t=0;t<360&&!(move_get(i,3)&1);t++)step(NONE);
    check(move_get(i,3)&1,"failed to recover");
}
static void den(void){
    garden_init(42,0);
    enter(FIND_HOUSE,AT_DOOR);enter(OPEN_DOOR,DOOR_OPEN);enter(MOVE_IN,IN_DEN);
    check(!step(MOVE_JUMP)&&!practice_enabled(),"unrequested motor");
    check(step(PRACTICE)&&move_get(0,3)==5,"initial opportunities");
    reload();
    check(step(MOVE_JUMP)&&move_get(0,1)==WINDUP,"missing anticipation");
    check(!step(MOVE_JUMP)&&!step(MOVE_DIVE),"early unlock");
    check(!g.residents[0].leaps&&!g.handling.actor[0].y,"earned during windup");
    check(step(MOVE_SWEEP+4)&&g.move[1].kind==TAIL_SWEEP,"Brin sweep");
    for(int t=0;t<16;t++)step(NONE);
    check(g.handling.actor[0].y>100&&!g.residents[0].leaps,"earned before landing");
    reload();
    settle(0);
    check(g.residents[0].leaps==1&&g.residents[1].sweeps==1,"wrong resident credited");
    check(step(MOVE_JUMP),"second leap rejected");
    settle(0);
    check(practice_level(0)>=2,"double unlock missing");
    check(step(MOVE_JUMP)&&step(MOVE_JUMP)&&move_get(0,7)==DOUBLE_LEAP,"lost buffered jump");
    reload();
    check(!step(MOVE_JUMP),"overwrote buffered jump");
    int height=0;
    for(int t=0;t<140&&g.move[0].stage!=RECOVERY;t++){
        if(g.handling.actor[0].y>height)height=g.handling.actor[0].y;
        check(!step(MOVE_JUMP),"third jump accepted");
    }
    check(height>1200&&g.residents[0].doubles==1,"failed double landing");
    check(!step(MOVE_SWEEP)&&step(END_PRACTICE),"cooldown bypass");
    check(step(PRACTICE)&&!step(MOVE_JUMP),"toggle bypassed cooldown");
    reload();
    check(step(END_PRACTICE),"could not finish practice");
    for(int t=0;t<150&&practice_enabled();t++)step(NONE);
    check(!practice_enabled()&&!g.move[0].stage&&g.residents[0].doubles==1,"lost learned level");
    reload();
}

// A small calibration island. A kinematic target's movement is deliberately
// frozen, so a second hit cannot be hidden by the object moving away.
static const Surface materials[]={{164,275,445,2070},{109,164,260,1490},{132,466,690,1120}};
static MoveSpace fixture(int level){
    garden_init(42,0);
    g.tick=800;g.practice=1;
    for(int j=0;j<300&&practice_level(0)<level;j++)practice_reward(0,0,0);
    g.tick+=100;
    g.handling.actor[0].aim_z=1000;
    return (MoveSpace){g.physics.den,g.handling.piece,materials,g.handling.actor,NULL,0,0};
}
static int motor(MoveSpace *a,int intent){
    Playmate *p=g.physics.pet;
    g.events=0;
    move_begin(a,p,0,intent);
    land(a->actors,p,a->pieces);
    move_finish(a,p,0);
    check(moves_valid(&g),"invalid move transition");
    return g.events&ACCEPT;
}
static void sweep(void){
    MoveSpace a=fixture(1);
    a.balls[0]=(Body){.x=-1000,.y=164,.sleep=60};
    a.balls[1]=(Body){.x=1000,.y=109,.sleep=60};
    a.balls[2]=(Body){.z=-860,.y=132,.sleep=60};
    a.pieces[0]=(Compound){.kind=STEP_STOOL,.z=1050};
    a.pieces[1]=(Compound){.kind=LOW_BENCH,.z=2490};
    a.pieces[2]=(Compound){.kind=FORK,.x=-1200,.z=-390};
    // Block the right-hand ball. The rear ball is in Brin's hands.
    Solid panel={414,-300,-100,415,2100,100};
    a.walls=&panel;a.n=1;a.actors[1].held=3;
    a.mask=31; // Exclude the removed fork
    check(motor(&a,MOVE_SWEEP),"sweep refused");
    for(int t=0;t<11;t++)motor(&a,NONE);
    check(!move_get(0,5)&&!g.residents[0].sweeps,"premature sweep");
    for(int t=0;t<6;t++)motor(&a,NONE);
    check(move_get(0,5)==1&&a.balls[0].vx<0&&a.balls[0].vz>0&&!a.balls[0].sleep,
          "missing quarter-turn impulse");
    Body struck=a.balls[0];
    for(int t=0;t<24;t++)motor(&a,NONE);
    check(move_get(0,5)==2&&g.residents[0].sweeps==1&&g.residents[0].contact_xp==2,"strike credit");
    check(!memcmp(&struck,a.balls,sizeof struck),"repeated hit on one target");
    check(a.balls[1].sleep&&a.balls[2].sleep,"hit through wall or grip");
    check(a.pieces[0].spin>0&&a.pieces[0].vz>0,"missed real furniture");
    check(!a.pieces[1].spin&&!a.pieces[2].spin,"hit beyond reach or absent slot");
}
static int leap(int level,int roof,int second){
    MoveSpace a=fixture(level);
    Solid beam={-710,roof,-110,710,9000,110};
    a.walls=&beam;a.n=1;
    check(motor(&a,MOVE_JUMP),"leap refused");
    if(second)check(motor(&a,MOVE_JUMP),"double refused");
    int peak=0;
    for(int t=0;t<180&&g.move[0].stage!=RECOVERY;t++){
        motor(&a,NONE);
        int y=a.actors[0].y;
        check(y+780<=roof,"head penetrated wall");
        if(y>peak)peak=y;
    }
    check(g.move[0].stage==RECOVERY,"did not return to floor");
    return peak;
}
static void landing(void){
    int lo=leap(1,6800,0),hi=leap(10,6800,0),twice=leap(10,6800,1);
    check(lo>800&&hi>lo&&twice>hi&&leap(10,2120,1)==1340,"level, double or lintel");
    MoveSpace a=fixture(3);
    a.mask=1;a.balls[0]=(Body){.x=1010,.y=164,.sleep=60};
    check(motor(&a,MOVE_JUMP)&&motor(&a,MOVE_DIVE),"lost buffered dive");
    int saw_dive=0;
    for(int t=0;t<160&&g.move[0].stage!=RECOVERY;t++){
        check(a.balls[0].sleep==60&&!g.residents[0].dives,"early ground pulse");
        motor(&a,NONE);
        if(g.move[0].kind==PLUNGE&&a.actors[0].vy<-5000)saw_dive=1;
    }
    check(saw_dive&&g.residents[0].dives==1&&g.residents[0].leaps==6,"wrong landing credit");
    check(!a.actors[0].y&&!a.balls[0].sleep&&a.balls[0].vx>0&&a.balls[0].vy>0,"no landing impulse");
    a=fixture(10);
    a.mask=8;a.pieces[0]=(Compound){.kind=STEP_STOOL};
    a.actors[0].support=1;a.actors[0].y=360;
    check(motor(&a,MOVE_JUMP),"support takeoff");
    for(int t=0;t<120;t++)motor(&a,NONE);
    check(a.actors[0].launches==1&&a.actors[0].support==1&&a.actors[0].y==360,"missed support");
    printf("leap peaks %d / %d mm, double %d mm, lintel limit 1340 mm\n",lo,hi,twice);
}
static void walk(void){
    garden_init(17,0);
    check(step(garden_farm(6,2))&&step(PRACTICE),"farm unavailable");
    check(step(MOVE_JUMP+4),"Brin farm leap");
    reload();
    check(step(FOLLOW_TRAIL),"trail unavailable");
    int road=0,auto_move[2]={0};
    for(int t=0;t<4900;t++){
        int leap_now=!road&&travelling(g.walk.path.phase)&&(move_get(0,3)&1);
        if(leap_now){check(step(MOVE_JUMP),"road leap");road=1;}
        else step(NONE);
        for(int i=0;i<2;i++)if(move_get(i,6))auto_move[i]=1;
        if(t%311==296)reload();
    }
    check(road&&g.residents[0].leaps&&g.residents[1].leaps,"missing physical walk");
    check(auto_move[0]&&auto_move[1],"no independent moves");
    check(step(END_WALK)&&!practice_enabled()&&!g.move[0].stage&&!g.move[1].stage,"stale motor");
}
static void travel_timer(void){
    garden_init(42,0);
    check(step(START_PRACTICE)&&step(MOVE_SWEEP),"could not start sweep");
    for(int t=0;t<60&&g.move[0].stage!=RECOVERY;t++)step(NONE);
    int cooldown=move_get(0,4);
    check(cooldown>40&&step(END_WALK)&&step(START_PRACTICE),"travel failed");
    check(move_get(0,4)==cooldown-2&&!step(MOVE_JUMP),"travel cleared cooldown");
    reload();settle(0);
    check(step(MOVE_SWEEP),"never recovered after travel");
}
static uint32_t rng;
static unsigned sample(void){
    rng=rng*1664525u+1013904223u;
    return rng>>16;
}
static void stress(void){
    for(int seed=1;seed<=12;seed++){
        rng=seed;
        garden_init(seed,0);
        if(seed&1){
            enter(FIND_HOUSE,AT_DOOR);
            enter(OPEN_DOOR,DOOR_OPEN);
            enter(MOVE_IN,IN_DEN);
        }else check(step(garden_farm(seed,2)),"farm start");
        check(step(PRACTICE),"practice");
        for(int t=0;t<16500;t++){
            int i=sample()%2,command=NONE;
            if(t==200&&g.walk.site)command=FOLLOW_TRAIL;
            else if(!g.walk.site&&t%2600==201)command=t%5200==201?GO_OUT:GO_IN;
            else if(sample()%4==1)command=MOVE_JUMP+4*i+sample()%3;
            else if(sample()%40==1){
                unsigned toy=sample()%3,vx=sample()<<8,vz=sample();
                command=0x20000000|((g.walk.site?FARM_OBJECTS:DEN_OBJECTS)<<26)|(toy<<24)|vx|vz;
            }
            step(command);
            if(t%328==0)reload();
            if(g.walk.site&&t%5==0)check(atlas_valid(&g),"atlas invalid");
            if(!g.walk.site&&t%5==0)check(physics_valid(&g),"physics invalid");
        }
    }
}
int main(int argc,char **argv){
    den();sweep();landing();walk();travel_timer();
    if(argc>1&&!strcmp(argv[1],"--stress"))stress();
    printf("moves passed: %d public steps, %d checkpoint/pose round trips\n",checks,reloads);
    return 0;
}
