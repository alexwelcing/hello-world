// Native integration stress. Enter through the normal door and give the
// same residents either an undisturbed room or random, reproducible flicks.
#include "internal.h"
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

typedef struct {
    int steps,reloads,flicks,hits,longest,highest,grips,drops,shoves,jumps,landings;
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
    if(g.handling.ready)check(handling_valid(&g),"invalid handling state");
    if(++s->steps%307==0){
        Physics expected=g.physics;
        Handling saved=g.handling;
        int size=garden_save();
        check(snapshot_schema(size),"save failed");
        garden_init(999,SCREENED);
        check(garden_load(size),"reload failed");
        check(!memcmp(&expected,&g.physics,sizeof expected),"physics changed across reload");
        check(!memcmp(&saved,&g.handling,sizeof saved),"handling changed across reload");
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
static void travel(Stats *s,int intent){
    int count=g.handling.crossings;
    advance(s,intent);
    for(int n=0;n<3600&&g.handling.crossings<count+2;n++)advance(s,NONE);
    check(g.handling.crossings>=count+2,"outdoor trip stalled");
}
static void visit(Stats *s,int seed,int seconds,int flick,int outside){
    garden_init(seed,0);
    enter(s,FIND_HOUSE,AT_DOOR);
    enter(s,OPEN_DOOR,DOOR_OPEN);
    enter(s,MOVE_IN,IN_DEN);
    if(outside){
        for(int i=0;i<3600&&!g.handling.actor[0].held&&!g.handling.actor[1].held;i++)advance(s,NONE);
        check(g.handling.actor[0].held||g.handling.actor[1].held,"no first grip");
        travel(s,GO_OUT);
    }
    Handling arrived=g.handling;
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
        Handling last=g.handling;
        advance(s,command);
        check(physics_get(BODY_SCENE)==DEN_OBJECTS,"lost den objects");
        const Playmate *pet=g.physics.pet;
        int x=pet[0].x-pet[1].x,z=pet[0].z-pet[1].z;
        check(x*x+z*z>=940*940,"residents overlap");
        gap++;
        for(int i=0;i<2;i++){
            const Handler *h=g.handling.actor+i,*old=last.actor+i;
            if(h->launches!=old->launches){
                check(old->support&&h->vy>0,"takeoff without support");
                gap=0;s->jumps++;
            }
            if(h->grips!=old->grips){check(!old->held,"two grips");s->grips++;gap=0;}
            if(h->placed!=old->placed){s->drops++;gap=0;}
            if(h->pushes!=old->pushes){s->shoves++;gap=0;}
            if(h->landings!=old->landings){s->landings++;gap=0;}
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
    if(!flick)for(int i=0;i<2;i++){
        Handler h=g.handling.actor[i];
        check(g.physics.pet[i].hits||h.grips||h.pushes||h.landings,"resident never played");
        if(outside&&seconds>=180)check(h.launches>arrived.actor[i].launches,"no outdoor dismount");
    }
    if(outside)travel(s,GO_IN);
}
static void run(int first,int count,int seconds,int flick,int outside){
    Stats s={0};
    for(int i=0;i<count;i++)visit(&s,i+first,seconds,flick,outside);
    // Count all meaningful play contacts now, including furniture and grips.
    // This is a baseline assertion only. The motor has no idle rescue.
    if(!flick)check(s.longest<60*30,"autonomous play stalled");
    printf("PASS %s %d seeds x %d s, %d flicks, %d motor steps including entry, "
           "%d reloads, %d strikes, longest quiet interval %d steps, peak %d mm\n",
           outside?"deck":"den",count,seconds,s.flicks,s.steps,s.reloads,s.hits,s.longest,s.highest);
    printf("     %d grasps, %d releases, %d shoves, %d elevated landings, %d launches from furniture\n",
           s.grips,s.drops,s.shoves,s.landings,s.jumps);
}
// Same descending pose, with and without the seat under the feet. The
// landing is reconstructed from collision, independent of chosen target.
static void landing(void){
    Stats stats={0};
    garden_init(42,0);
    enter(&stats,FIND_HOUSE,AT_DOOR);
    enter(&stats,OPEN_DOOR,DOOR_OPEN);
    enter(&stats,MOVE_IN,IN_DEN);
    Compound *stool=g.handling.piece;
    Playmate *p=g.physics.pet;
    Handler *h=g.handling.actor;
    p->x=stool->x;p->z=stool->z;p->delay=2;
    h->y=371;h->vy=-1000;
    int size=garden_save();
    advance(&stats,NONE);
    check(h->support==1&&h->y==360&&!h->vy,"missed stool");
    int x=p->x,z=p->z;
    for(int k=0;k<32&&!h->launches;k++)advance(&stats,NONE);
    check(h->launches==1&&!h->support&&h->vy>0,"stranded on furniture");
    for(int k=0;k<22;k++)advance(&stats,NONE);
    check(h->y>360&&(p->x-x)*(p->x-x)+(p->z-z)*(p->z-z)>400*400,
          "lost running momentum in flight");
    check(garden_load(size),"descending snapshot");
    stool->x-=950;
    advance(&stats,NONE);
    check(!h->support&&h->y<360&&h->vy<0,"landed on absent stool");
    puts("PASS support moved under identical descent, running dismount and flight");
}
int main(int argc,char **argv){
    if(argc==2&&!strcmp(argv[1],"--endurance")){
        run(10,128,180,0,0);
        run(42,16,3600,0,0);
        run(42,8,1800,0,1);
    }else if(argc==1){
        landing();
        run(10,4,45,0,0);
        run(10,4,45,1,0);
        run(46,1,45,0,1);
    }else return 2;
    return 0;
}
