// Native acceptance checks for the nine new compounds and authored farms.
// The seam test sets poses only. Grips, impulses and transfers are solved
// by the same controller and contact island used in the browser.
#include "trail.h"
#include <assert.h>
#include <stdio.h>
#include <string.h>

static uint8_t saved[MAX_SNAPSHOT];
static uint32_t trace=2166136261u;
static void sample(uint32_t word){trace=(trace^word)*16777619u;}
static int reload(void){
    int n=garden_save();
    assert(n==ATLAS_SNAPSHOT+PATCH_BYTES*g.atlas.count);
    memcpy(saved,garden_buffer(),n);
    garden_init(8,SCREENED);
    assert(garden_load(n));
    assert(garden_save()==n&&!memcmp(saved,garden_buffer(),n));
    return n;
}
static void reject(int n,int offset,uint32_t word){
    uint8_t *b=garden_buffer();
    put32(b+offset,word);
    put32(b+12,digest(b+16,n-16));
    assert(!garden_load(n));
    assert(garden_save()==n&&!memcmp(saved,b,n));
}
static void tick(Compound *c){compound_step(c,1,NULL,0,NULL,NULL,0,NULL,NULL,0);}

static void geometry(void){
    Compound crate={.kind=CRATE},tub={.kind=WASHTUB};
    assert(compound_support(&crate,0,0,100)==36);
    assert(compound_support(&crate,285,0,0)==400);
    assert(compound_support(&tub,0,0,100)==24);
    assert(compound_support(&tub,241,182,0)==330);
    assert(!compound_hit(&tub,318,215,0,0,330));
    // Turn an open vessel over. The floor is now the roof.
    tub.qx=1000000;tub.y=330;
    assert(compound_support(&tub,0,0,100)==330);
    assert(!compound_hit(&tub,0,0,100,0,302));
    Compound trunk={.kind=TRUNK},bale={.kind=HAY_BALE};
    assert(compound_support(&trunk,505,0,0)==500&&!compound_hit(&trunk,505,0,0,0,400));
    assert(compound_support(&bale,0,0,0)==410&&compound_support(&bale,0,236,0)==386);
    assert(!compound_hit(&bale,340,230,0,0,410));
    Compound horse={.kind=SAWHORSE},desk={.kind=DESK};
    assert(compound_support(&horse,0,0,0)==610&&!compound_hit(&horse,0,0,20,0,490));
    assert(compound_hit(&horse,392,200,0,0,100)&&!compound_hit(&horse,392,200,0,430,510));
    assert(compound_hit(&horse,392,60,0,420,510)&&!compound_hit(&horse,392,60,0,0,100));
    assert(compound_support(&desk,0,0,0)==640&&!compound_hit(&desk,0,0,80,0,440));
    assert(compound_hit(&desk,455,210,0,0,440)&&compound_hit(&desk,0,0,0,450,470));
    Compound broom={.kind=BROOM},mallet={.kind=MALLET},pin={.kind=ROLLING_PIN};
    assert(compound_hit(&broom,410,125,0,0,100)&&!compound_hit(&broom,-410,125,0,0,100));
    assert(compound_hit(&mallet,238,125,0,0,150)&&!compound_hit(&mallet,-238,125,0,0,150));
    assert(compound_support(&pin,270,0,0)==77&&compound_support(&pin,0,0,0)==110);
    // Friction must convert a sideways slide to barrel rotation.
    pin.vz=1200;
    for(int i=0;i<20;i++)tick(&pin);
    assert(pin.z>100&&pin.qx>200000&&pin.wx>0);
}

static void tumble(void){
    for(int kind=CRATE;kind<=ROLLING_PIN;kind++){
        Compound c={.kind=kind,.y=1300,.vx=2000,.vy=3500,.vz=1500,
                    .wx=5600,.spin=2750,.wz=-4350};
        int hit=0,inverted=0;
        for(int i=0;i<300;i++){
            tick(&c);
            assert(compound_valid(&c)&&compound_bottom(&c)>=0);
            if(!compound_bottom(&c))hit=1;
            if(!hit&&compound_center(&c)<c.y)inverted=1;
            sample(c.x);sample(c.y);sample(c.z);sample(c.qx);sample(c.qy);sample(c.qz);sample(c.qw);
        }
        assert(hit&&inverted);
        assert(!c.vx&&!c.vy&&!c.vz&&!c.wx&&!c.spin&&!c.wz);
        Compound prior=c;
        for(int i=0;i<60;i++)tick(&c);
        assert(!memcmp(&c,&prior,sizeof c));
        // Only supports and furniture can carry a rider. Place one paw
        // on the raised rim of each open vessel, clear of the cavity.
        int x=kind==CRATE?285:kind==WASHTUB?318:0;
        Compound pieces[PIECES]={{.kind=kind}};
        Playmate pet={.x=x,.vx=1200};
        Handler h={.y=compound_height(kind)+5,.vy=-600};
        land(&h,&pet,pieces);
        if(compound_class(kind)==FORK){assert(!h.support);continue;}
        assert(h.support==1&&h.y==compound_height(kind));
        takeoff(&h,&pet,pieces,3500);
        assert(h.launches==1&&!h.support&&pieces[0].vx<0);
        assert(shove(pieces,&pet,1)&&pieces[0].spin);
    }
}

// Enter all 1,000 new work sites in a single journal. Replay the same
// commands and require byte-identical dormant poses, identities and hands.
static void catalogue(void){
    static const int sets[][3]={
        {CRATE,TRUNK,BROOM},{WASHTUB,TRUNK,BROOM},{CRATE,SAWHORSE,MALLET},
        {HAY_BALE,SAWHORSE,BROOM},{WASHTUB,DESK,ROLLING_PIN},{CRATE,DESK,MALLET}
    };
    uint32_t events[2000];
    int counts[6]={0};
    garden_init(42,0);
    for(int county=1;county<=1000;county++){
        int addr=garden_farm(county,2);
        assert(addr&&garden_card(addr)==7);
        assert(garden_step(addr)&ACCEPT);
        events[2*county-2]=garden_record();
        Patch *p=g.atlas.records+county-1;
        int trade=garden_stead(p->i,p->j);
        assert((unsigned)trade<6);
        counts[trade]++;
        for(int k=0;k<3;k++){
            int kind=garden_get(PIECE_BASE+9*(3+k)),id=garden_get(ID_FIRST+6+k);
            assert(kind==sets[trade][k]&&id>THINGS*PATCH_LIMIT);
            sample(id);sample(kind);
        }
        assert(garden_step(END_WALK)&ACCEPT);
        events[2*county-1]=garden_record();
    }
    for(int k=0;k<6;k++)assert(counts[k]);
    assert(g.atlas.count==1000&&atlas_valid(&g));
    int n=reload();
    int id=ATLAS_SNAPSHOT+4*6;
    int first=id+4*(THINGS+10*ITEMS);
    // A forged kind from the right family and a duplicate authored ID
    // both have a valid checksum and must still fail atomically.
    reject(n,first+4*15*3,CRATE);
    reject(n,id+4*6,g.atlas.records[1].id[6]);
    reject(n,first+4*15*4,0x80000000u);
    garden_init(42,0);
    for(int county=1;county<=1000;county++){
        assert(garden_replay(garden_farm(county,2),events[2*county-2])>=0);
        assert(garden_replay(END_WALK,events[2*county-1])>=0);
    }
    assert(garden_save()==n&&!memcmp(saved,garden_buffer(),n));
}

static void procedural(void){
    int seen=0;
    garden_init(42,0);
    for(int county=1;county<=96;county++){
        int address=garden_farm(county,3);
        assert(garden_step(address)&ACCEPT);
        Patch *p=g.atlas.records+county-1;
        assert(!p->road&&!garden_card(address));
        for(int i=0;i<5;i++){
            int kind=p->piece[i].kind;
            assert(compound_class(kind)==1+i%3);
            seen|=1<<kind;
        }
        assert(garden_step(END_WALK)&ACCEPT);
    }
    assert(seen==(2<<ROLLING_PIN)-2);
    reload();
    // Simulate a saved visit predating publication at a newly authored
    // address. The journal keeps its ordinary outdoor furniture and free
    // tool slot even after the new catalogue becomes available.
    int addr=garden_farm(2,2);
    garden_init(42,0);
    assert(garden_step(addr)&ACCEPT);
    Patch *old=g.atlas.records;
    old->piece[3].kind=STEP_STOOL;old->id[6]=7;
    old->piece[4].kind=LOW_BENCH;old->id[7]=8;
    old->piece[5]=(Compound){0};old->id[8]=0;
    old->mask&=~(1<<8);
    assert(garden_step(END_WALK)&ACCEPT);
    reload();
    assert(garden_step(addr)&ACCEPT);
    assert(old->piece[3].kind==STEP_STOOL&&old->piece[4].kind==LOW_BENCH);
    assert(old->id[6]==7&&old->id[7]==8&&!old->id[8]);
}

static void carry(int county,int kind){
    garden_init(42,0);
    assert(garden_step(garden_farm(county,2))&ACCEPT);
    assert(garden_step(FOLLOW_TRAIL)&ACCEPT);
    Patch *farm=g.atlas.records;
    int id=farm->id[8];
    assert(id&&farm->piece[5].kind==kind);
    Walker *w=g.walk.agent;
    w[0].z=LEAD-645;
    w[1].z=REAR-645;
    farm->piece[3].x=2700;
    farm->piece[4].x=-2700;
    farm->ball[0]=(Body){.z=w[0].z+610,.y=164};
    farm->piece[5]=(Compound){.kind=kind,.z=w[1].z+730};
    for(int t=0;t<120&&g.walk.path.phase==GATHER;t++)garden_step(NONE);
    assert(g.walk.path.phase==TRAVELLING);
    Handler *hand=g.atlas.actor+1;
    Patch *road=g.atlas.records+1;
    assert(hand->grips&&hand->held==9&&hand->transfers==1);
    assert(road->road&&road->id[8]==id&&!farm->id[8]&&!farm->piece[5].kind);
    assert(road->piece[5].kind==kind&&compound_center(road->piece+5)>300);
    reload();
    assert(hand->held==9&&garden_get(ID_FIRST+8)==id&&garden_get(PIECE_BASE+9*5)==kind);
}
// The Wasm comparison consumes little-endian (command, record) pairs
// followed by a complete snapshot at each checkpoint. Nothing is stored
// in the repository and each run uses the native reference executable.
static void emit(int command){
    int result=garden_step(command);
    assert(!command||(result&ACCEPT));
    uint8_t pair[8];
    put32(pair,command);put32(pair+4,garden_record());
    assert(fwrite(pair,1,sizeof pair,stdout)==sizeof pair);
}
static void checkpoint(void){
    int n=garden_save();
    assert(fwrite(garden_buffer(),1,n,stdout)==(size_t)n);
    assert(garden_load(n));
}
static void fixtures(void){
    garden_init(42,0);
    for(int c=1;c<=1000;c++){emit(garden_farm(c,2));emit(END_WALK);}
    checkpoint();
    const int counties[]={6,2,11,15,1,7};
    for(int i=0;i<6;i++){
        garden_init(42,0);
        emit(garden_farm(counties[i],2));
        for(int t=1;t<300;t++){
            int slot=t%3;
            int swipe=(13<<26)|(slot<<24)|(58<<18)|((t&1?461:42)<<9)|(i&1?501:17);
            emit(t%100<4?swipe:NONE);
        }
        checkpoint();
    }
}
// Optional full-edition stress run. Release all three work objects every
// second with fresh deterministic linear and angular impulses.
static void stress(void){
    uint32_t u=4357;
    for(int county=1;county<=1000;county++){
        garden_init(42,0);
        assert(garden_step(garden_farm(county,2))&ACCEPT);
        for(int t=0;t<300;t++){
            u=u*1664525u+1013904223u;
            int cmd=0;
            if(t%60<3)cmd=(13<<26)|((t%3)<<24)|(int)((u>>8)|0x800000u);
            int result=garden_step(cmd);
            if((cmd&&!(result&ACCEPT))||!atlas_valid(&g)){
                fprintf(stderr,"Invalid state at county %d step %d\n",county,t);
                assert(0);
            }
            sample(garden_record());
        }
        reload();
    }
    printf("PASS 1000 sites, 300000 steps, 15000 throws and 1000 reloads. Trace %08x\n",trace);
}
int main(int argc,char **argv){
    if(argc==2&&!strcmp(argv[1],"--fixtures")){fixtures();return 0;}
    if(argc==2&&!strcmp(argv[1],"--stress")){stress();return 0;}
    geometry();tumble();catalogue();procedural();
    carry(2,BROOM);carry(11,MALLET);carry(1,ROLLING_PIN);
    printf("PASS 9 shapes, off-axis settling, 6 trades, 3000 published identities, "
           "1000-site replay and 3 tool transfers. Trace %08x\n",trace);
    return 0;
}
