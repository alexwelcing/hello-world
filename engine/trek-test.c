// A single FOLLOW_TRAIL must carry both residents through successive farms.
// Run without arguments for regressions, or pass a start count and leg count
// (e.g. trek-test 500 4) to sample deterministic addresses across the map.
#include "survey.h"
#include "trail.h"
#include <math.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

typedef struct { int i,j,delay; } Start;
static const Start cases[]={
    {3,11,1},{-3,-5,100},{-9,-1,430},       // Original addresses
    {-3369,4513,780},                        // Cart beside the landing
    {4604,-487,1},                           // Lay-bys between distant farms
    {6273,-7357,1},                          // Two nearly adjoining landings
    {-15886,-250,225},{12083,9943,1},        // Acute turns leaving a yard
    // Opposing room swaps and simultaneous approaches to the threshold
    {13360,8666,100},{-1714,-5887,780},{-580,8606,225},{3129,12949,1},
    {-12096,-12967,225},{3794,7149,1},{-9297,3137,430}
};
static uint32_t state=4173;
static int coordinate(void){
    state=state*1664525u+1013904223u;
    return ((state>>16)&32767)-16384;
}
static Start sample(int n){
    static const int delays[]={1,100,225,430,780};
    Start s;
    do {
        s.i=coordinate();
        s.j=coordinate();
    } while(!survey(s.i,s.j,NULL,NULL));
    s.delay=delays[n%5];
    return s;
}

static unsigned long long ticks,reloads;
static int laybys,minimum=1000000;

// Minimize the relative distance over the renderer's interpolated interval,
// including both committed positions. Trail coordinates are in millimetres.
static int separation(const Walker *a,const Walker *b){
    double x=a->x-b->x,z=a->z-b->z,vx=a->vx-b->vx,vz=a->vz-b->vz;
    double speed2=vx*vx+vz*vz;
    double t=speed2 ? fmax(0,fmin(1,(x*vx+z*vz)/speed2)) : 0;
    return (int)hypot(x-t*vx,z-t*vz);
}
static int reload(void){
    FarmWalk expected=g.walk;
    Physics objects=g.physics;
    int length=garden_save();
    if(length!=SNAPSHOT && length!=PHYSICAL_SNAPSHOT)return 0;
    garden_init(999,SCREENED);
    ++reloads;
    return garden_load(length) && !memcmp(&expected,&g.walk,sizeof expected) &&
        !memcmp(&objects,&g.physics,sizeof objects);
}
static const char *run(Start s,int legs){
    garden_init(42,0);
    int address=0x40000000 | ((s.i+16384)<<15) | (s.j+16384);
    const struct Trail *p=&g.walk.path;
    int changed=0,arrived=0;
    for(int tick=0;tick<legs*20000;++tick){
        int i=p->i,j=p->j,mode=p->phase;
        int command=tick==0 ? address : tick==s.delay ? FOLLOW_TRAIL : NONE;
        int event=garden_step(command);
        if(command && !(event&ACCEPT))return "command rejected";
        garden_step(NONE);
        garden_step(NONE);
        ++ticks;
        if(tick>=s.delay && p->phase!=TRAVELLING && p->phase!=GATHER && p->phase!=EXPLORE)
            return "automatic travel stopped";
        int transition=mode!=p->phase || i!=p->i || j!=p->j;
        if(transition){
            changed=tick;
            if(mode==TRAVELLING && p->phase==TRAVELLING)++laybys;
        }
        if(p->phase==TRAVELLING){
            int gap=separation(&g.walk.agent[0],&g.walk.agent[1]);
            if(gap<minimum)minimum=gap;
            if(gap<930)return "trail separation below 930 mm";
        }
        if((transition || tick%47==0) && !walk_valid(&g))return "invalid walk";
        if((transition || tick%600==315) && !reload())return "reload mismatch";
        if(p->legs!=arrived){
            if(p->phase!=EXPLORE || p->legs!=arrived+1 || !survey(p->i,p->j,NULL,NULL))
                return "invalid arrival";
            if(++arrived==legs)return NULL;
        }
        int limit=p->phase==GATHER ? 700 : p->phase==EXPLORE ? 2800 : 6400;
        if(tick-changed>limit)return "stalled";
    }
    return "trip timeout";
}
static int number(const char *str,int max){
    char *end;
    long n=strtol(str,&end,10);
    return *end || n<1 || n>max ? 0 : (int)n;
}
int main(int argc,char **argv){
    int count=argc==3 ? number(argv[1],10000) : (int)(sizeof cases/sizeof cases[0]);
    int legs=argc==3 ? number(argv[2],100) : 4;
    if((argc!=1 && argc!=3) || !count || !legs){
        fprintf(stderr,"Usage: %s [starts (1..10000) legs (1..100)]\n",argv[0]);
        return 2;
    }
    for(int n=0;n<count;++n){
        Start s=argc==3 ? sample(n) : cases[n];
        const char *error=run(s,legs);
        if(error){
            const struct Trail *p=&g.walk.path;
            fprintf(stderr,"trek-test: %s, start (%d,%d) follow %d, tick %d leg %d "
                    "phase %d (%d,%d) -> (%d,%d), min gap %d mm\n",
                    error,s.i,s.j,s.delay,g.tick,p->legs,p->phase,p->i,p->j,p->to_i,p->to_j,minimum);
            return 1;
        }
    }
    printf("Trail PASS %d starts, %d farm arrivals, %d lay-bys, %llu ticks, "
           "%llu reloads, minimum separation %d mm\n",count,count*legs,laybys,ticks,reloads,minimum);
    return 0;
}
