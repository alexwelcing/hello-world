// A stationary partner drill. Keep the feet fixed between physics steps,
// but allow contact to separate the actors. For a live farm use garden_step.
// Run build/contact-lab [lane shift in mm] from engine/. One step is 50 ms.
#include "internal.h"
#include <stdio.h>
#include <stdlib.h>

enum { WINDING=2, RECOVERING=4, STUNNED=5, MARK=7200, BRACE_AT_SECOND=WILD_TARGET+25 };
typedef struct { const char *label; int species,x,z,wind_age,gesture,steps; } Setup;
static const Setup takes[]={
    // Hold both paws toward the same quiet animal in front. Reverse only
    // the side Picnic Tin enters from. Its ram is four ticks from release.
    {"brace front",331,130,1840,17,BRACE_AT_SECOND,10},
    {"brace rear", 331,130,-1840,17,BRACE_AT_SECOND,10},
    {"open lane",  331,  0,1840,17,0,16},
    {"pass right", 331,500,1840,17,0,16},
    {"high open",   321,  0,2500,26,0,16},
    {"high guard",  321,  0,2500,26,BRACE_AT_SECOND,16},          // Pile Driver
    {"nose touch",   9,  0,1240, 0,0,3},           // Hubcap Cur, still winding
    {"paw sweep",   16,  0,1225, 0,WILD_TARGET,16}, // Straw Thief
    {"howl",       339,  0,1840,21,0,30},          // Cracked Clay
    {"seed centre",  1,  0,2100,16,0,12},          // Russet Shrike
    {"seed edge",    1,285,2100,16,0,12},
    {"seed wide",    1,290,2100,16,0,12}
};

static void play(Setup a,int shift){
    garden_init(42,0);
    garden_step(MERCY_OPEN);
    garden_step(garden_farm(44,12));
    garden_step(WILD_TRACK);
    int slot=g.homes.active;
    if(!slot||g.substep){fputs("Could not open yard at motor boundary.\n",stderr);exit(1);}
    g.atlas.records[slot-1].mask=0; // clear props and keep bystanders off the mark
    g.homes.live[0].z=g.homes.live[1].z=1000;
    g.walk.agent[0]=(Walker){.z=MARK};
    g.walk.agent[1]=(Walker){.x=-2400,.z=5200};
    Pack *p=&g.wild.pack;
    *p=(Pack){.slot=slot,.count=a.gesture==BRACE_AT_SECOND?2:1};
    p->touch[0].v[FACE_Z]=1000;
    p->touch[2].v[FACE_Z]=a.z>0?-1000:1000;
    int x=a.x+shift;
    p->b[0]=(Critter){.id=a.species,.variant=501,.x=x,.z=MARK+a.z,.ax=x,.az=MARK,
                      .phase=WINDING,.age=a.wind_age,.intent=1};
    if(p->count==2)p->b[1]=(Critter){.id=16,.z=MARK+3500,.phase=RECOVERING};
    const char *const effect[]={"none","brush","melee","checked","caught","landed","interrupted",
                                 "stumble","parried","wave","seed","cover","sweep"};
    const char *const parts[]={"waist","chest","head","back","paw L","paw R","leg L","leg R"};
    printf("%-12s %3d %5d ",a.label,a.species,x);
    int contact=0;
    const char *stun=NULL;
    for(int t=1;t<=a.steps;t++){
        wild_begin();
        if(t==1&&a.gesture)wild_intent(a.gesture);
        ++g.tick;
        wild_step();
        const int16_t *q=p->touch[0].v,*b=p->touch[2].v;
        if(!contact&&q[REACTION]&&!q[CONTACT_AGE]){
            contact=t;
            printf("%2d %-6s %-5s (%4d,%4d,%4d)",t,effect[q[REACTION]],parts[q[LINK]],
                   q[LOCAL_X],q[LOCAL_Y],q[LOCAL_Z]);
            if(b[REACTION]&&!b[CONTACT_AGE])printf("  visitor %s L%d",effect[b[REACTION]],b[LINK]);
            if(p->hit[0]){stun="Pip";printf("  Pip stunned %d ticks",p->hit[0]);}
            else if(p->b[0].phase==STUNNED)stun="visitor";
        }
        if(stun&&!p->hit[0]&&p->b[0].phase!=STUNNED){
            printf("  %s recovered t%d",stun,t);
            break;
        }
    }
    if(!contact)printf(" - clear for %d ticks",a.steps);
    putchar('\n');
}

int main(int argc,char **argv){
    char *end=NULL;
    long shift=argc==2?strtol(argv[1],&end,10):0;
    if(argc>2||(end&&(*end||end==argv[1]))||shift< -900||shift>900){
        fputs("Usage: contact-lab [lane shift in mm, -900 to 900]\n",stderr);return 2;
    }
    puts("20 Hz   Pip faces +Z   first contact relative to Pip in mm");
    puts("drill         ID  lane  t event  part   (   X,   Y,   Z)");
    for(unsigned i=0;i<sizeof takes/sizeof *takes;i++)play(takes[i],(int)shift);
    return 0;
}
