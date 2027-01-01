// Controlled public-input histories and uninterrupted policy runs.
#include "internal.h"
#include <stdio.h>
#include <stdlib.h>

#define CHECK(x) do {if(!(x)){fprintf(stderr,"bond-test line %d tick %d: %s\n",__LINE__,g.tick,#x);exit(1);}}while(0)
static Bond *a,*b;
static void restore(void) {
    int n=garden_save();
    CHECK(n>=SNAPSHOT && garden_load(n));
}
static void ticks(int n) { for(int j=0;j<3*n;j++)garden_step(0); }
static void accepted(int code) { CHECK(garden_step(code)&ACCEPT); }
static void start(void) {
    garden_init(42,0);
    a=&g.residents[0].bond;b=&g.residents[1].bond;
    CHECK(!garden_get(HAS_BONDS));
    accepted(TOGETHER);
    CHECK(!(garden_step(START_PRACTICE)&ACCEPT));
    CHECK(!(garden_step(OFFER)&ACCEPT));
    ticks(40);
    CHECK(bond_active() && !garden_get(BOND_PHASE));
    CHECK(!(garden_step(PIP_BID+IN_STEP-1)&ACCEPT));
    CHECK(!(garden_step(BRIN_BID+REPAIR-1)&ACCEPT));
}
static int offer(int who,int kind) {
    int n=a->episodes;
    accepted((who?BRIN_BID:PIP_BID)+kind-1);
    CHECK(!(garden_step(PIP_BID)&ACCEPT));
    for(int t=0;t<140 && garden_get(BOND_PHASE);++t)ticks(1);
    CHECK(!garden_get(BOND_PHASE) && a->episodes==n+1 && b->episodes==a->episodes);
    CHECK((a->book[0][0]&31)==kind+16*who);
    restore();
    return a->book[0][0]>>5&7;
}
static void part(void) {
    accepted(PART);
    ticks(41);
    CHECK(!bond_active() && garden_get(ACTIONS_ALLOWED));
    restore();
}
static void boundaries(void) {
    start();
    CHECK(offer(0,COMFORT)==2); // Brin is cautious
    CHECK(b->strain>a->strain && b->trust<24);
    int before=b->trust;
    CHECK(offer(0,REPAIR)==4 && !b->strain && b->trust>before);
    CHECK(offer(1,COMFORT)==1);
    CHECK(offer(0,SHARE)==1 && b->owed && a->gifts==1);
    CHECK(offer(1,SHARE)==1 && !b->owed && a->owed && b->gifts==1);
    CHECK(offer(1,SHARE)==2 && garden_get(FRUIT)==3);
    CHECK(garden_get(PIP+TRUST)==500 && garden_get(BRIN+TRUST)==500);
    CHECK(offer(1,CHASE)==1 && offer(1,CHASE)==1 && offer(1,CHASE)==3);
    before=a->strain;
    CHECK(offer(1,SPACE)==1 && a->strain<before);
    CHECK(offer(1,REPAIR)==4 && !a->strain);
    part();
}
static void growth(void) {
    start();
    CHECK(offer(0,SHARE)==1 && offer(1,CHASE)==1 && offer(0,TEACH)==1);
    CHECK(b->lessons==1 && a->taught==1 && garden_get(BRIN_STATS+AGILITY)==1);
    CHECK(offer(1,NESTLE)==1 && (garden_get(BIDS_ALLOWED)&64));
    for(int j=0;j<3;j++) {
        CHECK(offer(j%2,IN_STEP)==1);
        CHECK(offer(1-j%2,NESTLE)==1);
    }
    CHECK(a->tandems==3 && b->tandems==3 && garden_get(BOND_BONUS)==4);
    CHECK(offer(0,TEACH)==1 && (a->paths&4) && !(b->paths&4));
    CHECK(offer(1,CHASE)==1 && offer(0,TEACH)==1);
    CHECK(garden_get(PIP_PREFERENCE)==TEACH && a->taught==3 && b->respect>=45);
    CHECK(garden_get(BRIN_STATS+STAMINA)==1 && practice_level(1)>=3);
    int crew=garden_get(CREW);
    CHECK(crew==garden_get(PIP_STATS+AGILITY)+garden_get(BRIN_STATS+AGILITY)+5);
    part();
    accepted(CROSSING_1);
    ticks(421);
    CHECK(garden_get(RESULT)==1 && (a->book[0][0]&15)==COURSE_WIN);
    restore();
    accepted(HOME);
    accepted(FIND_HOUSE); ticks(180);
    accepted(OPEN_DOOR); ticks(46);
    accepted(MOVE_IN); ticks(139);
    CHECK((a->book[0][0]&15)==DEN_HOME);
    ticks(500);
    restore();
    accepted(LEAVE_DEN);ticks(92);
    accepted(START_WALK);ticks(60);
    accepted(FOLLOW_TRAIL);
    for(int n=0;!a->trips && n<20000;n++)ticks(1);
    CHECK(a->trips==1 && b->trips==1 && (a->book[0][0]&15)==ON_TRAIL);
    restore();
}
static void autonomous(void) {
    start();
    int actions=0,foraged=0,resumed=0,decisions=0;
    while(a->episodes<1000 && g.tick<300000) {
        ticks(1);
        if(a->episodes==decisions)continue;
        decisions=a->episodes;
        int e=a->book[0][0],kind=e&15,result=e>>5&7;
        actions|=1<<kind;
        if(kind==SPACE && (e>>8&15)==8)++foraged;
        if(foraged && result==1 && kind==CHASE)++resumed;
        if(decisions%17==0)restore();
    }
    CHECK(decisions==1000 && actions==1022 && foraged>50 && resumed>50);
    CHECK(a->offers>200 && b->offers>200 && a->offers+b->offers==decisions);
    CHECK(!garden_get(FRUIT) && a->gifts+b->gifts==5);
    CHECK(a->lessons==b->taught && a->taught==b->lessons);
    CHECK(garden_get(PIP+TRUST)==500 && garden_get(BRIN+TRUST)==500);
    restore();
    printf("PASS %d autonomous encounters, offers %d/%d, %d wild forages, %d subsequent chases, %d joint leaps, %d ticks\n",
           decisions,a->offers,b->offers,foraged,resumed,a->tandems,g.tick);
}
int main(void) {
    boundaries();growth();autonomous();
    puts("PASS asymmetric consent, gifts, conflict and repair, apprenticeship, joint skills, course, den and trail transfer");
}
