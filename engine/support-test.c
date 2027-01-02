// Observe spontaneous support away from the yard, then change the object,
// place, or both. Only public commands are used. No prepared memories.
#include "internal.h"
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

enum { SERIAL=HELP_BASE, PERSON, SINCE, LOAD_ID, LOCATION, SAW, RECIPROCAL,
       SAME_VISIT, RESPONSE_TO=1361, WAIT=1800 };
static uint8_t before[MAX_SNAPSHOT];
static int first,second,control,trace,steps,restores;
static void check(int ok,const char *why){
    if(ok)return;
    fprintf(stderr,"Support %d -> %d, control %d, tick %d: %s\n",
            first,second,control,garden_get(TICK),why);
    exit(1);
}
static void step(int command){
    int events=garden_step(command);
    if(trace)printf("%d %u %d\n",command,garden_record(),events);
    ++steps;
    check(!command||(events&ACCEPT),"input rejected");
}
static void restore(void){
    int n=garden_save();
    check(n>0&&n<=MAX_SNAPSHOT,"bad save size");
    memcpy(before,garden_buffer(),n);
    garden_init(999,0);
    check(garden_load(n),"failed to load own save");
    check(garden_save()==n&&!memcmp(before,garden_buffer(),n),"save changed on load");
    if(trace)printf("C %d %u\n",n,digest(before,n));
    ++restores;
}
static void den(void){
    for(int cmd=FIND_HOUSE;cmd<=MOVE_IN;cmd++){
        step(cmd);
        int goal=2*(cmd-FIND_HOUSE+1);
        for(int i=0;i<800&&garden_get(DEN_PHASE)!=goal;i++)step(NONE);
        check(garden_get(DEN_PHASE)==goal,"door did not settle");
    }
}
static void contact(int where,int helper){
    int carrier=1-helper;
    check(garden_get(PERSON)==helper+1&&garden_get(LOCATION)==where,"wrong helper or location");
    check(garden_get(SAME_VISIT)&&!garden_get(SINCE),"stale event");
    check(garden_get(SAW)==(control!=HELP_SCREENED),"witness control");
    check(!garden_get(HAND_BASE+11*helper+3),"helper had both paws occupied");
    int held=garden_get(HAND_BASE+11*carrier+3);
    int slot=held?held:garden_get(288+carrier);
    check(slot>0&&slot<=THINGS&&garden_get(ID_FIRST+slot-1)==garden_get(LOAD_ID),
          "contact did not reference the actual object");
    check(held||garden_get(HAND_BASE+11*carrier+4)==SHOVE,"neither a lift nor a shove");
    // The walkers publish the last 20 Hz position, while the carrying
    // constraint samples the intervening 60 Hz strides.
    int a=where==HELP_DEN?PLAYER_FIRST:PIP_WX;
    int b=where==HELP_DEN?PLAYER_FIRST+9:BRIN_WX;
    int dx=garden_get(a)-garden_get(b),dz=garden_get(a+1)-garden_get(b+1);
    int r=(held?1060:2250)+(where==HELP_DEN?0:160);
    check((int64_t)dx*dx+(int64_t)dz*dz<=(int64_t)r*r,"helper out of reach");
}
static void experiment(int from,int to){
    first=from;second=to;
    int helper=from==HELP_DEN?1:0;
    int reference=0,object=0,reply=0;
    const int arms[]={0,HELP_SCREENED,HELP_NO_RECALL};
    for(int arm=0;arm<3;arm++){
        control=arms[arm];
        int seed=from==HELP_DEN?9:14;
        garden_init(seed,control);
        if(trace)printf("I %d %d\n",seed,control);
        if(from==HELP_DEN)den();
        else{step(MERCY_OPEN);step(garden_farm(379,3978));}
        int t=0;
        while(!garden_get(SERIAL)&&t<3600){step(NONE);t++;}
        check(garden_get(SERIAL)==1&&!garden_get(RECIPROCAL),"missing first catch");
        contact(from,helper);
        if(!arm){reference=t;object=garden_get(LOAD_ID);}
        check(reference==t&&object==garden_get(LOAD_ID),"different first opportunity");
        restore();
        step(from==HELP_DEN?LEAVE_DEN:END_WALK);
        for(int k=0;k<279;k++)step(NONE);
        if(to==HELP_DEN)den();
        else if(to==HELP_TRAIL){step(garden_farm(921,5));step(FOLLOW_TRAIL);}
        else step(garden_farm(6,2));
        restore();
        // No more player inputs. Watch even after an early repayment.
        for(int k=1;k<=WAIT;k++){
            step(NONE);
            if(garden_get(SERIAL)<2)continue;
            check(!arm,"unexpected contact in matched control");
            if(!reply){
                reply=k;contact(to,1-helper);
                check(garden_get(LOAD_ID)!=object,"same object");
                check(garden_get(RECIPROCAL)&&garden_get(RESPONSE_TO)==1,"no directed recall");
                restore();
            }
        }
        check(arm||reply,"helper never reciprocated");
        restore();
    }
    if(!trace)printf("Support %d -> %d, first at %d, reply at %d motors, screened and recall-off quiet\n",
           from,to,reference,reply);
}
int main(int argc,char **argv){
    trace=argc==2&&!strcmp(argv[1],"--trace");
    experiment(HELP_FARM,HELP_FARM);
    experiment(HELP_FARM,HELP_TRAIL);
    experiment(HELP_FARM,HELP_DEN);
    experiment(HELP_DEN,HELP_FARM);
    experiment(HELP_DEN,HELP_DEN);
    if(!trace)printf("PASS 5 matched support transfers, %d motors and %d save restores\n",steps,restores);
    return 0;
}
