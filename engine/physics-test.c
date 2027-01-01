// Native integration stress. Enter through the normal door and give the
// same residents either an undisturbed room or random, reproducible flicks.
#include "internal.h"
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

typedef struct {
    int steps,reloads,flicks,hits,longest,highest;
} Stats;
static uint32_t rng;
static uint32_t sample(void){
    rng=rng*1664525u+1013904223u;
    return rng;
}
static void check(int ok,const char *reason){
    if(ok)return;
    fprintf(stderr,"physics failure at seed %d, tick %d.%d: %s\n",g.seed,g.tick,g.substep,reason);
    exit(1);
}
static void advance(Stats *s,int command){
    int events=garden_step(command);
    check(!command||(events&ACCEPT),"command rejected");
    check(physics_valid(&g),"invalid physics state");
    if(++s->steps%307==0){
        Physics expected=g.physics;
        int size=garden_save();
        check(size==SNAPSHOT||size==PHYSICAL_SNAPSHOT,"save failed");
        garden_init(999,SCREENED);
        check(garden_load(size),"reload failed");
        check(!memcmp(&expected,&g.physics,sizeof expected),"physics changed across reload");
        s->reloads++;
    }
}
static void enter(Stats *s,int command,int phase){
    advance(s,command);
    for(int i=0;g.progress.den_phase!=phase&&i<600;i++)advance(s,NONE);
    check(g.progress.den_phase==phase,"door transition stalled");
}
// The paw and toy both move during the strike. Check reach in the prior pose.
static int reachable(const Physics *before,int i,int focus){
    if(focus<1||focus>ITEMS)return 0;
    Body b=before->den[focus-1];
    int dx=b.x-before->pet[i].x,dz=b.z-before->pet[i].z;
    int reach=physics_get(RADIUS_FIRST+focus-1)+640;
    return dx*dx+dz*dz<(reach+1)*(reach+1)&&b.y<=842;
}
static void visit(Stats *s,int seed,int seconds,int flick){
    garden_init(seed,0);
    enter(s,FIND_HOUSE,AT_DOOR);
    enter(s,OPEN_DOOR,DOOR_OPEN);
    enter(s,MOVE_IN,IN_DEN);
    int gap=0;
    rng=seed;
    for(int t=0;t<seconds*60;t++){
        int command=NONE;
        if(flick&&t%17==0){
            int id=sample()%ITEMS;
            command=0x20000000|(DEN_OBJECTS<<26)|(id<<24)|(sample()&0xffffff);
            s->flicks++;
        }
        Physics before=g.physics;
        advance(s,command);
        check(physics_get(BODY_SCENE)==DEN_OBJECTS,"lost den objects");
        const Playmate *pet=g.physics.pet;
        int x=pet[0].x-pet[1].x,z=pet[0].z-pet[1].z;
        check(x*x+z*z>=940*940,"residents overlap");
        gap++;
        for(int i=0;i<2;i++){
            if(pet[i].hits==before.pet[i].hits)continue;
            check(reachable(&before,i,pet[i].focus),"unreachable strike");
            check(pet[i].hits==before.pet[i].hits+1&&pet[i].reach>0,"bad strike counter");
            s->hits++;
            gap=0;
        }
        if(gap>s->longest)s->longest=gap;
        for(int i=0;i<ITEMS;i++)
            if(g.physics.den[i].y>s->highest)s->highest=g.physics.den[i].y;
    }
    if(!flick)check(g.physics.pet[0].hits&&g.physics.pet[1].hits,"resident never played");
}
static void run(int first,int count,int seconds,int flick){
    Stats s={0};
    for(int i=0;i<count;i++)visit(&s,i+first,seconds,flick);
    // Detect a room eventually losing every toy behind furniture.
    // This is a baseline assertion only. The motor has no idle rescue.
    if(!flick)check(s.longest<60*30,"autonomous play stalled");
    printf("PASS den %d seeds x %d s, %d flicks, %d motor steps including entry, "
           "%d reloads, %d strikes, longest quiet interval %d steps, peak %d mm\n",
           count,seconds,s.flicks,s.steps,s.reloads,s.hits,s.longest,s.highest);
}
int main(int argc,char **argv){
    if(argc==2&&!strcmp(argv[1],"--endurance")){
        run(10,128,180,0);
        run(42,16,3600,0);
    }else if(argc==1){
        run(10,4,45,0);
        run(10,4,45,1);
    }else return 2;
    return 0;
}
