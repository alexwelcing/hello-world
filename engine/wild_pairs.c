// One arrival, two outcomes. Fit nothing here. Mask a single sensory
// channel after the journey, when all choices up to the gate are fixed.
#include "internal.h"
#include <stdio.h>

int wild_hide_bond;
typedef struct {int aid,blows,fatigue;} Outcome;
static Outcome watch(int hide){
    wild_hide_bond=hide;
    const Pack *p=&g.wild.pack;
    int assists=g.wild.road.assists,blows=0;
    for(int j=0;j<720;j++){
        int a=p->hit[0],b=p->hit[1];
        garden_step(0);
        blows+=(p->hit[0]>a)+(p->hit[1]>b);
    }
    return (Outcome){g.wild.road.assists-assists,blows,g.residents[0].fatigue+g.residents[1].fatigue};
}
int main(void){
    puts("seed,species,aid,masked_aid,blows,masked_blows,fatigue,masked_fatigue");
    for(int k=0;k<256;k++){
        wild_hide_bond=0;
        garden_init(61001+k,0);
        garden_step(MERCY_OPEN);
        if(!(garden_step(garden_farm(1+(317*k)%1000,1+(631*k)%4096))&ACCEPT)||
           !(garden_step(WILD_TRACK)&ACCEPT))return 1;
        const Pack *p=&g.wild.pack;
        for(int t=0;t<720;t++){
            int intent=t==98?WILD_TARGET+36+k%p->count:0;
            if(t>=200&&t%51==0&&!g.wild.road.home){
                for(int j=0;j<p->count;j++)if(p->b[j].trust>=30){
                    intent=WILD_TARGET+48+6*(k%2)+j;break;
                }
            }
            garden_step(intent);
        }
        if(!g.wild.road.home)continue;
        int destination=garden_farm(g.wild.county,g.wild.farm);
        if(!(garden_step(END_WALK)&ACCEPT)||!(garden_step(destination)&ACCEPT))return 1;
        int id=p->b[p->count-1].id,n=garden_save();
        if(n<=0||!garden_load(n))return 1;
        Outcome a=watch(0);
        if(!garden_load(n))return 1;
        Outcome b=watch(1);
        printf("%d,%d,%d,%d,%d,%d,%d,%d\n",61001+k,id,a.aid,b.aid,a.blows,b.blows,a.fatigue,b.fatigue);
    }
    return ferror(stdout);
}
