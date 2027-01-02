// Offline only. Play real visits and record the most recent effective
// choice of each animal when the game reports a resolved contact.
#include "internal.h"
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

static const char *const actions[]={"wander","challenge","raid","flee","follow","offer"};
extern const char *const wild_roles[];
typedef struct { int model, intent, x[10], ready; } Choice;
static Choice pending[WILD_LIMIT];
static int count;

void wild_capture(int i,int model,const int *features,int intent){
    Choice *d=pending+i;
    d->model=model;d->intent=intent;d->ready=1;
    for(int j=0;j<10;j++)d->x[j]=features[j]>100?100:features[j]<0?0:features[j];
}

static void record(void){
    const Pack *p=&g.wild.pack;
    if(g.substep||!p->count||p->age!=p->when)return;
    // Events follow the same IDs as the in-world captions.
    enum { FED=3, STOLEN, BRACED, CONTACT, TURNED, FRIEND };
    if(p->event<FED||p->event>FRIEND)return;
    Choice *d=pending+p->actor;
    if(!d->ready)return;
    const Critter *b=p->b+p->actor;
    d->ready=0;
    printf("{\"model\":\"%s\",\"state\":[",wild_roles[d->model]);
    for(int j=0;j<10;j++)printf("%s%d",j?",":"",d->x[j]);
    printf("],\"intent\":\"%s\",\"weight\":1,\"outcomes\":{",actions[d->intent]);
    // Fear and tiredness are measured costs. A hit, a shared meal or
    // tending a companion produces a separate observable benefit.
    printf("\"injury\":%.2f,\"effort\":%.2f",(b->fear-d->x[1])*.01,(b->tired-d->x[7])*.01);
    if(p->event==FED||p->event==STOLEN)
        printf(",\"eat\":%.2f,\"befriend\":%.2f",(d->x[0]-b->hunger)*.01,(b->trust-d->x[2])*.01);
    if(p->event==CONTACT)
        printf(",\"hunt\":1,\"defend\":%.2f,\"cover\":%.2f",d->x[4]*.01,d->x[8]*.01);
    if(p->event==FRIEND)printf(",\"befriend\":1");
    puts("}}");
    ++count;
}

int main(int argc,char **argv){
    char *end=NULL;
    long n=argc==2?strtol(argv[1],&end,10):64;
    if(argc>2||(end&&*end)||n<1||n>1000){
        fputs("Usage: wild-capture [1..1000 visits]\n",stderr);
        return 2;
    }
    for(int k=0;k<n;k++){
        memset(pending,0,sizeof pending);
        garden_init(42+k,0);
        garden_step(MERCY_OPEN);
        for(int d=0;d<k%6;d++)garden_step(NEXT_DAWN);
        if(!(garden_step(garden_farm(1+(k*113)%1000,1+(k*271)%4096))&ACCEPT)||
           !(garden_step(WILD_TRACK)&ACCEPT))return 1;
        for(int t=0;t<1440;t++){
            // Vary keeper timing and stance through normal motor inputs.
            if(!g.wild.pack.count)return 1;
            int intent=0;
            if(t==120+k%89||t==960+k%83)intent=WILD_TARGET+36+k%g.wild.pack.count;
            if(t==540+k%73)intent=WILD_TARGET+12*(k%3)+k%g.wild.pack.count;
            garden_step(intent);
            record();
        }
    }
    fprintf(stderr,"%d resolved wildlife decisions from %ld FTLC farm visits\n",count,n);
    return !count||ferror(stdout);
}
