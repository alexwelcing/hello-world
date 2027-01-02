// Offline only. Play real visits and record each animal's last effective
// choice when a contact resolves. Sample quiet movement between choices
// sparingly so it cannot drown out infrequent meals and acts of aid.
#include "internal.h"
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <math.h>

static const char *const actions[]={"wander","challenge","raid","flee","follow","offer",
                                    "rouse","circle","glean","intercept","share","mediate"};
extern const char *const wild_roles[];
typedef struct {
    int model,intent,x[18],ready,px,pz,tx,tz,tick,slot,id;
} Choice;
static Choice pending[WILD_CAPACITY];
static int count,quiet,companions,legs,intercepts,meals,mediations;
enum { FED=3, STOLEN, BRACED, CONTACT, TURNED, FRIEND, ROUSE=14, GLEAN, CALL, DRAIN, COVER=20, EV_SHARE, MEND, SNARE=26, HOWL };

static void resolve(int i,int event){
    const Pack *p=&g.wild.pack;
    Choice *d=pending+i;
    const Critter *b=p->b+i;
    if(!d->ready||d->slot!=p->slot||d->id!=b->id||d->tick>p->age)return;
    // A released projectile may land after its shooter changed course.
    // Never credit that hit to the shooter's new choice.
    if((event==CONTACT||event==DRAIN||event==BRACED||event==SNARE||event==HOWL)&&d->intent!=1)return;
    d->ready=0;
    printf("{\"model\":\"%s\",\"state\":[",wild_roles[d->model]);
    for(int j=0;j<18;j++)printf("%s%d",j?",":"",d->x[j]);
    printf("],\"intent\":\"%s\",\"weight\":1,\"outcomes\":{",actions[d->intent]);
    // Signed differences permit benefits from recovery. A hit, a shared
    // meal or tending a companion produces a separate benefit.
    printf("\"injury\":%.2f,\"effort\":%.2f",(b->fear-d->x[1])*.01,(b->tired-d->x[7])*.01);
    if(event==FED||event==STOLEN||event==GLEAN){
        printf(",\"eat\":%.2f,\"befriend\":%.2f",(d->x[0]-b->hunger)*.01,(b->trust-d->x[2])*.01);
        if(event==STOLEN){
            double unseen=(1-.0071*d->x[3])*(.60+.004*d->x[4]);
            printf(",\"sneak\":%.2f,\"patrol\":%.2f",.32+.65*unseen+.0049*d->x[15],unseen*d->x[5]*.01);
        }
        if(event==GLEAN)printf(",\"glean\":%.2f",d->x[0]*.01);
    }
    if(event==CONTACT||event==DRAIN||event==SNARE||event==HOWL){
        printf(",\"sally\":%.2f,\"patrol\":%.2f",d->x[12]*.01*(.36+.0064*d->x[11]),d->x[13]*.01*(1-.0076*d->x[5]));
        printf(",\"stand\":%.2f",d->x[3]*d->x[8]*d->x[12]*.000001*(1-d->x[2]*.01));
        printf(",\"hunt\":1,\"defend\":%.2f,\"cover\":%.2f",d->x[4]*.01,d->x[8]*.01);
        printf(",\"guard\":%.2f,\"duel\":%.2f",d->x[13]*.01,1-d->x[4]*.01);
    }
    if(event==DRAIN)printf(",\"eat\":%.2f",(d->x[0]-b->hunger)*.01);
    if(event==CALL)printf(",\"defend\":%.2f,\"cover\":%.2f",d->x[4]*.01,d->x[8]*.01);
    if(event==FRIEND)printf(",\"befriend\":1,\"care\":%.2f,\"escort\":%.2f",d->x[11]*.01,.47+.0053*d->x[4]);
    if(event==ROUSE)printf(",\"soothe\":%.2f",d->x[10]*.01);
    if(event==COVER){printf(",\"protect\":1");++intercepts;}
    if(event==EV_SHARE){printf(",\"give\":%.2f",.31+.0082*d->x[16]);++meals;}
    if(event==MEND){printf(",\"peace\":1");++mediations;}
    if(!event){
        // Measure motion relative to the original target position, avoiding
        // credit for a retreat or flank caused by the other walker moving.
        double x=d->px-d->tx,z=d->pz-d->tz,u=b->x-d->tx,v=b->z-d->tz;
        double r=sqrt(x*x+z*z);
        if(d->intent==7){
            double side=fabs(x*v-z*u)/(r+1)/1000;
            if(side>1)side=1;
            printf(",\"angle\":%.2f,\"divert\":%.2f",side,side*(.21+.0061*d->x[4]+.0042*d->x[15]));
        }else if(d->intent==3){
            double gap=(sqrt(u*u+v*v)-r)/1000;
            gap=gap<0?0:gap>1?1:gap;
            printf(",\"escape\":%.2f,\"solitude\":%.2f",gap*(d->x[1]+d->x[8])*.005,gap);
            printf(",\"sally\":%.2f",gap*(1-.01*d->x[12]));
        }else if(d->intent==0){
            double moved=hypot(u-x,v-z)/1000;
            printf(",\"rest\":%.2f,\"travel\":%.2f",(d->x[7]-b->tired)*.01,moved>1?1.:moved);
        }
        ++quiet;
    }
    puts("}}");
    ++count;
}

void wild_capture(int i,int model,const int *features,int intent){
    Choice *d=pending+i;
    const Pack *p=&g.wild.pack;
    const Critter *b=p->b+i;
    // When the threat passes without an intervention or a provision
    // remains undelivered, keep effort and injury, with no success bonus.
    if(d->ready&&d->x[2]==b->trust&&(((d->intent==9||d->intent==11)&&!features[15])||
                  (d->intent==10&&intent!=10)))resolve(i,0);
    if(d->ready&&(d->intent==0||d->intent==3||d->intent==7)&&
       p->age-d->tick>=6&&p->age-d->tick<=14&&
       !(seeded_draw(g.seed,b->variant,(unsigned)d->tick)%24))resolve(i,0);
    d->model=model;d->intent=intent;d->ready=1;
    d->px=b->x;d->pz=b->z;d->tick=p->age;d->id=b->id;d->slot=p->slot;
    d->tx=g.walk.agent[b->target].x;d->tz=g.walk.agent[b->target].z;
    for(int j=0;j<18;j++)d->x[j]=features[j]>100?100:features[j]<0?0:features[j];
}

static void record(void){
    const Pack *p=&g.wild.pack;
    if(g.substep||!p->count||p->age!=p->when)return;
    if((p->event>=FED&&p->event<=FRIEND)||(p->event>=ROUSE&&p->event<=DRAIN)||
       (p->event>=COVER&&p->event<=MEND)||p->event==SNARE||p->event==HOWL)
        resolve(p->actor,p->event);
}

int main(int argc,char **argv){
    char *end=NULL,*last=NULL;
    long n=argc>=2?strtol(argv[1],&end,10):64;
    long start=argc>=3?strtol(argv[2],&last,10):0;
    if(argc>3||(end&&*end)||(last&&(*last||last==argv[2]))||
       n<1||n>1000||start<0||start>1000-n){
        fputs("Usage: wild-capture [1..1000 visits] [first index, 0..999]\n",stderr);
        return 2;
    }
    for(int k=(int)start;k<start+n;k++){
        memset(pending,0,sizeof pending);
        garden_init(42+k,0);
        garden_step(MERCY_OPEN);
        for(int d=0;d<k%6;d++)garden_step(NEXT_DAWN);
        if(!(garden_step(garden_farm(1+(k*113)%1000,1+(k*271)%4096))&ACCEPT)||
           !(garden_step(WILD_TRACK)&ACCEPT))return 1;
        int crossed=0;
        for(int t=0;t<1440;t++){
            // Vary keeper timing and stance through normal motor inputs.
            const Pack *p=&g.wild.pack;
            if(!p->count)return 1;
            if(t==720&&g.wild.road.home&&k%4){
                int destination=garden_farm(g.wild.county,g.wild.farm);
                memset(pending,0,sizeof pending);
                if(!(garden_step(END_WALK)&ACCEPT)||!(garden_step(destination)&ACCEPT))return 1;
                crossed=1;++legs;
            }
            int locals=p->count-crossed;
            int intent=0;
            if(t==120+k%89||t==960+k%83)intent=WILD_TARGET+36+k%locals;
            // Invite whoever actually got the meal. The animal may
            // refuse. Keep a group of visits without invitations.
            if(k%5&&t>235&&t<700&&t%47==0&&!g.wild.road.home&&!p->threat){
                for(int j=0;j<locals;j++)if(p->b[j].trust>=30){
                    intent=WILD_TARGET+48+j+6*(k%2);break;
                }
            }
            if((k%5==0||k%4==0)&&t==540+k%73)intent=WILD_TARGET+12*(k%3)+k%locals;
            garden_step(intent);
            record();
        }
        companions+=!!g.wild.road.home;
    }
    fprintf(stderr,"%d bonded visits, %d second farms, %d interceptions, %d meals shared, %d mediations\n",
            companions,legs,intercepts,meals,mediations);
    fprintf(stderr,"%d contacts and %d movement samples from %ld FTLC farm visits starting at %ld\n",
            count-quiet,quiet,n,start);
    return !count||ferror(stdout);
}
