// End-to-end tests of addressed physics through the native player API.
// Only the initial poses of the pickup experiment are arranged by hand.
#include "trail.h"
#include "survey.h"
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

static uint8_t saved[MAX_SNAPSHOT];
static int reloads;
static void check(int ok,const char *message){
    if(ok)return;
    fprintf(stderr,"atlas failure at %d.%d (%d,%d), phase %d, record %d/%d: %s\n",
            g.tick,g.substep,g.walk.path.i,g.walk.path.j,g.walk.path.phase,
            g.atlas.active,g.atlas.count,message);
    exit(1);
}
static void step(int command){
    int events=garden_step(command);
    check(!command||(events&ACCEPT),"command rejected");
}
static int address(int i,int j){
    return 0x40000000|((i+16384)<<15)|(j+16384);
}
static Patch *current(void){
    check(g.atlas.active>0&&g.atlas.active<=g.atlas.count,"missing active patch");
    Patch *p=g.atlas.records+g.atlas.active-1;
    check(garden_get(LIVE_MASK)==p->mask,"incorrect live object mask");
    for(int k=0;k<THINGS;k++){
        check(garden_get(ID_FIRST+k)==p->id[k],"incorrect published identity");
        check(!!p->id[k]==((p->mask>>k)&1),"mask and identity disagree");
    }
    return p;
}
static int reload(void){
    int size=garden_save();
    check(size==ATLAS_SNAPSHOT+PATCH_BYTES*g.atlas.count,"inconsistent snapshot length");
    memcpy(saved,garden_buffer(),size);
    garden_init(907,SCREENED);
    check(garden_load(size),"own snapshot rejected");
    check(garden_save()==size&&!memcmp(saved,garden_buffer(),size),"lossy snapshot");
    ++reloads;
    return size;
}
static void reject_word(int offset,uint32_t bad,int size){
    uint8_t *bytes=garden_buffer();
    put32(bytes+offset,bad);
    put32(bytes+12,digest(bytes+16,size-16));
    check(!garden_load(size),"forged snapshot accepted");
    check(garden_save()==size&&!memcmp(saved,bytes,size),"failed load changed live state");
}

// Visit more than the old two-farm cache, then reenter in reverse order.
// Leave with a stool in flight to distinguish a restored pose from a seed.
static void revisit(void){
    static const int cell[][2]={
        {3,11},{-3,-5},{-9,-1},{-3369,4513},{4604,-487},
        {6273,-7357},{-15886,-250},{12083,9943}
    };
    enum { N=sizeof cell/sizeof *cell };
    Patch snapshot[N];
    garden_init(42,0);
    for(int i=0;i<N;i++){
        step(i?address(cell[i][0],cell[i][1]):START_WALK);
        check(g.atlas.count==i+1,"address evicted or reused");
        Patch *p=current();
        check(!p->road&&p->i==cell[i][0]&&p->j==cell[i][1],"wrong farm key");
        step(0x20000000|(60<<18)|(470<<9)|484);
        for(int t=0;t<5;t++)step(NONE);
        Compound *c=p->piece;
        check(c->qx||c->qz,"swipe caused no tipping");
        snapshot[i]=*p;
        step(END_WALK);
        check(!g.atlas.active,"active island leaked after leaving");
        check(!memcmp(snapshot,g.atlas.records,(i+1)*sizeof(Patch)),"inactive geometry changed");
    }
    int size=reload();
    // Duplicate a previously published ID of the same object type on a
    // different farm, then corrupt a quaternion. Both have valid checksums.
    int first_id=ATLAS_SNAPSHOT+6*4;
    reject_word(first_id+PATCH_BYTES,snapshot[0].id[0],size);
    reject_word(first_id,0,size);
    reject_word(first_id+4*(THINGS+10*ITEMS+9),2000000,size);
    for(int i=N-1;i>=0;i--){
        Patch *old=snapshot+i;
        check(!memcmp(old,g.atlas.records+i,sizeof *old),"dormant farm did not survive");
        step(address(old->i,old->j));
        Patch *p=current();
        check(g.atlas.count==N&&p==g.atlas.records+i,"reentry reseeded the farm");
        check(!memcmp(old->id,p->id,sizeof old->id),"reentry reassigned IDs");
        Compound *c=p->piece;
        check((c->qx||c->qz)&&abs(c->x-old->piece->x)<200&&abs(c->z-old->piece->z)<200,
              "reentry lost a moving object");
        step(END_WALK);
    }
}

static int copies(int id){
    int n=0;
    for(int i=0;i<g.atlas.count;i++)for(int k=0;k<THINGS;k++)
        n+=g.atlas.records[i].id[k]==id;
    return n;
}
static int carried(int i){
    Handler *h=g.atlas.actor+i;
    check(h->held>0&&h->held<=THINGS&&h->grips,"resident did not grasp a load");
    check(garden_get(HAND_BASE+11*i+3)==h->held,"grip handle not published");
    return current()->id[h->held-1];
}
static void wait_for(int phase){
    for(int t=0;t<60000&&g.walk.path.phase!=phase;t++){
        step(NONE);
        if(t%1201==321)reload();
    }
    check(g.walk.path.phase==phase,"travel stalled");
}
// Begin in a clear yard less than a metre from the meeting point. The
// walkers must acquire both items, lift them, and change coordinate frames.
// No direct assignment to a hand, route, transfer counter or object ID.
static void crossing(void){
    garden_init(42,0);
    step(address(-3,-5));
    step(FOLLOW_TRAIL);
    Patch *farm=current();
    int ball=farm->id[0],fork=farm->id[5];
    check(ball&&fork&&ball!=fork,"pickup pair missing");
    Walker *w=g.walk.agent;
    w[0].z=LEAD-645;
    w[1].z=REAR-645;
    farm->piece[3].x=2700;
    farm->piece[4].x=-2700;
    farm->ball[0]=(Body){.z=w[0].z+610,.y=164};
    farm->piece[2]=(Compound){.kind=FORK,.z=w[1].z+730};
    for(int t=0;t<120&&g.walk.path.phase==GATHER;t++)step(NONE);
    check(g.walk.path.phase==TRAVELLING,"did not leave home farm");
    Patch *road=current();
    check(road->road&&road!=farm,"road lacks an independent record");
    check(carried(0)==ball&&carried(1)==fork,"load changed at the seam");
    check(g.atlas.actor[0].transfers&&g.atlas.actor[1].transfers,"missing transfers");
    check(!farm->id[0]&&!farm->id[5]&&copies(ball)==1&&copies(fork)==1,
          "transfer duplicated the load");
    check(road->ball[0].y>300&&compound_center(&road->piece[g.atlas.actor[1].held-1-ITEMS])>300,
          "grip failed to raise a load");
    reload();
    check(carried(0)==ball&&carried(1)==fork,"reload dropped a load");
    step(FOLLOW_TRAIL); // Stop at the next homestead.
    wait_for(STAY);
    check(g.walk.path.legs==1&&garden_get(CAN_RETRACE),"outbound leg did not complete");
    int count=g.atlas.count;
    check(copies(ball)==1&&copies(fork)==1,"arrival changed load count");
    reload();
    step(RETRACE);
    wait_for(STOP_NEXT);
    check(current()==road,"reverse route created a second road");
    wait_for(STAY);
    check(g.walk.path.legs==2&&current()==farm&&g.atlas.count==count,"return lost original farm");
    check(copies(ball)==1&&copies(fork)==1,"return trip lost or respawned a load");
    reload();
}

// No pose fixtures or swipes here. Check contact prerequisites at the
// instant of each launch rather than expecting any particular path or tick.
static void roaming(void){
    int jumping=0,gripping=0,shoving=0;
    int starts[]={START_WALK,address(-8,-2),address(4,6)};
    for(unsigned n=0;n<sizeof starts/sizeof *starts;n++){
        garden_init(42,0);
        step(starts[n]);
        step(FOLLOW_TRAIL);
        for(int t=0;t<60000&&!g.walk.path.legs;t++){
            Handler before[2]={g.atlas.actor[0],g.atlas.actor[1]};
            step(NONE);
            check(atlas_valid(&g),"invalid autonomous encounter");
            for(int i=0;i<2;i++){
                Handler *h=g.atlas.actor+i;
                if(h->held&&h->grips)gripping=1;
                if(h->pushes!=before[i].pushes){
                    check(h->target>ITEMS&&h->target<=THINGS,"push without furniture");
                    Compound *c=current()->piece+(h->target-ITEMS-1);
                    if(c->vx||c->vz||c->spin||c->wx||c->wz)shoving=1;
                }
                if(h->launches==before[i].launches)continue;
                check(before[i].support&&before[i].landings&&before[i].y>0,
                      "launch without elevated support");
                check(!h->support&&h->vy>0&&h->y>before[i].y,"failed to clear support");
                jumping|=1<<i;
            }
        }
        check(g.walk.path.legs,"autonomous walk stalled");
    }
    check(jumping==3&&gripping&&shoving,"missing autonomous leap, grip or shove");
}
// Optional longer sample. Change address, seed, load and impulse, keeping
// each draw sequenced so native compilers run the same experiment.
static uint32_t rng=47171;
static uint32_t sample(void){
    rng=rng*1664525u+1013904223u;
    return rng>>8;
}
static void stress(void){
    int ticks=0,throws=0,grips=0,transfers=0,pushes=0,launches=0;
    uint32_t trace=0;
    for(int n=0;n<80;n++){
        int i,j;
        do{
            i=(int)(sample()%32768)-16384;
            j=(int)(sample()%32768)-16384;
        }while(!survey(i,j,NULL,NULL));
        garden_init(sample(),0);
        step(address(i,j));
        step(FOLLOW_TRAIL);
        for(int t=0;t<60000&&!g.walk.path.legs;t++){
            int command=NONE;
            // Avoid the commit where the active slot table can change.
            if(g.substep!=2&&sample()%26==0){
                int k=sample()%THINGS;
                if(current()->id[k]){
                    int group=k<ITEMS?10:k<6?8:13;
                    command=(group<<26)|((k%3)<<24)|sample()|1;
                    ++throws;
                }
            }
            step(command);
            ++ticks;
            check(atlas_valid(&g),"invalid state during travel stress");
            if(t%4096==1986)reload();
        }
        check(g.walk.path.legs,"travel stress stalled");
        int size=reload();
        trace=trace*16777619u^digest(saved,size);
        for(int a=0;a<2;a++){
            Handler *h=g.atlas.actor+a;
            grips+=h->grips;transfers+=h->transfers;pushes+=h->pushes;launches+=h->launches;
        }
    }
    printf("PASS 80 legs, %d steps, %d throws, %d grips, %d transfers, %d pushes, "
           "%d launches, %d reloads, trace %08x\n",ticks,throws,grips,transfers,
           pushes,launches,reloads,trace);
}
int main(int argc,char **argv){
    if(argc==2&&!strcmp(argv[1],"--stress")){stress();return 0;}
    check(argc==1,"usage: atlas-test [--stress]");
    revisit();
    crossing();
    roaming();
    printf("PASS atlas: 8 revisits, two carried loads, retrace, both residents leapt, %d reloads\n",reloads);
    return 0;
}
