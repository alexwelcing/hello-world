#include "internal.h"
#include "survey.h"
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <time.h>

#define CHECK(condition) do { if (!(condition)) { \
    fprintf(stderr,"FAIL %s:%d %s\n",__FILE__,__LINE__,#condition); exit(1); \
} } while(0)

static void active(int ticks) {
    for (int i=0;i<ticks*3;++i) garden_step(NONE);
}

static uint8_t previous[SNAPSHOT];
static Resident decoded;

// Exercise both accidental corruption and semantic invalidity after checksum
// repair. Decode into staging only. Check *all* previously committed bytes.
static void corrupt(int offset, int value, int repair) {
    uint8_t *p=garden_buffer();
    memcpy(p,previous,SNAPSHOT);
    p[offset]=(uint8_t)value;
    if (repair) {
        if (offset >= ENVELOPE) {
            uint8_t *r=p+ENVELOPE+((offset-ENVELOPE)/WIRE)*WIRE;
            put32(r+12,digest(r+16,WIRE-16));
        }
        put32(p+12,digest(p+16,SNAPSHOT-16));
    }
    CHECK(!garden_load(SNAPSHOT));
    CHECK(garden_save()==SNAPSHOT);
    CHECK(!memcmp(p,previous,SNAPSHOT));
}

static void cartridge(void) {
    garden_init(42,0);
    active(12);
    // Tail bytes must survive too, even though the baseline never runs a
    // learned policy. Exercise both residents and the final relation slot.
    for (int i=0;i<2;++i) {
        Resident *r=&g.residents[i];
        r->relationships[31].uid=0x12000000ffffffffULL+i;
        r->relationships[31].values[0]=-0.75f;
        r->adapter[4031]=0x91;
        r->scales[15]=0.25f;
        r->utility[49151]=0xff;
        r->skills[4095]=0x73;
        r->experience[6639]=0x3e;
    }
    uint8_t *p=garden_buffer(), *r=p+ENVELOPE;
    CHECK(garden_save()==SNAPSHOT);
    memcpy(previous,p,SNAPSHOT);
    CHECK(r[8]==0 && r[9]==0 && r[10]==1 && r[11]==0);
    CHECK(r[MOTOR+4031]==0x91 && r[SKILLS-1]==0xff && r[TRACE-1]==0x73 && r[WIRE-1]==0x3e);
    CHECK(resident_decode(&decoded,r,WIRE,0));
    CHECK(!resident_decode(&decoded,r,WIRE-1,0));
    CHECK(!resident_decode(&decoded,r,WIRE,1));
    CHECK(decoded.relationships[31].uid==0x12000000ffffffffULL);
    CHECK(decoded.relationships[31].values[0]==-0.75f && decoded.scales[15]==0.25f);
    garden_init(331,SCREENED);
    CHECK(garden_load(SNAPSHOT));
    CHECK(garden_save()==SNAPSHOT && !memcmp(previous,p,SNAPSHOT));
    CHECK(!garden_load(SNAPSHOT+1) && !garden_load(SNAPSHOT-1) && !garden_load(-1));
    corrupt(4,2,0);                           // future snapshot version
    corrupt(16,2,1);                          // unavailable policy
    corrupt(ENVELOPE+4,2,1);                 // future resident
    corrupt(ENVELOPE+WIRE+8,1,1);            // wrong wire size
    corrupt(ENVELOPE+26,68,1);               // wrong padded model shape
    corrupt(ENVELOPE+WIRE+33,0xff,1);        // unsupported socket
    corrupt(ENVELOPE+MIND-1,0xff,1);         // invalid adapter scale
    corrupt(ENVELOPE+RELATIONS+32,1,1);      // duplicate ID
    corrupt(ENVELOPE+SKILLS,0xff,0);         // media corruption
    corrupt(ENVELOPE+136+15*4,0xff,1);       // ring cursor out of bounds
    puts("C02 WEB-15 PASS 65536-byte LE v1, 32 exact links, rank-4 shapes, staged rejection and last-good bytes");
}

static void behavior_tests(void) {
    garden_init(42,0);
    CHECK(!garden_visit());
    CHECK(garden_step(OFFER)&ACCEPT);
    CHECK(garden_step(RECALL)&ACCEPT);
    CHECK(garden_get(OFFER_OK) && g.owner==0);
    active(48);
    CHECK(garden_get(BRIN+ACTION)==FORAGE && garden_get(BRIN+REASON)==HUNGRY);
    int trust=garden_get(PIP+TRUST);
    CHECK(garden_step(PET_PIP)&ACCEPT);
    CHECK(garden_get(PIP+TRUST)>trust && garden_get(BRIN+TRUST)==500);
    CHECK(g.residents[0].relationships[1].values[0]==0);
    CHECK(garden_get(PIP+HISTORY)==0);
    puts("POLICY-01 POLICY-03 PASS hungry Brin forages, recall and per-keeper trust remain separate from body history");

    garden_init(42,0);
    int recipe[2][30];
    for (int i=0;i<2;++i) for (int n=0;n<30;++n) recipe[i][n]=garden_morph(i,n);
    garden_init(42,0);
    for (int i=0;i<2;++i) for (int n=0;n<30;++n) CHECK(recipe[i][n]==garden_morph(i,n));
    CHECK(garden_step(OFFER)&ACCEPT);
    int awards=0;
    for (int k=1;k<900;++k) {
        int result=garden_step(k==275 ? CUE : NONE);
        if (result&AWARD) ++awards;
        if (result&CHANGE) CHECK(garden_load(garden_save()));
    }
    CHECK(g.phase==SETTLED && g.owner==0 && g.witness==3 && g.episode==152);
    CHECK(g.residents[1].history==0 && g.residents[0].history==1 && awards==1);
    CHECK(garden_visit() && !garden_visit());
    CHECK(g.reed==2 && g.observed_reed==1 && !g.owner);
    active(235);
    CHECK(g.successes==3 && g.attempts==3 && g.residents[1].history==1);
    CHECK(garden_morph(1,2)==recipe[1][2] && garden_morph(1,3)==recipe[1][3]);
    CHECK(garden_load(garden_save()));
    puts("SHOAL-01/02/10 FORM-06 MODEL-01 PASS baseline history, identity recipe + sockets, observation never grants execution credit");

    // Same sensory barrier, moved unseen reed. Compare Brin's outward
    // observation and behavior, including gaze and reason, at both positions.
    garden_init(42,SCREENED);
    garden_step(OFFER);
    active(56);
    CHECK(garden_save()==SNAPSHOT);
    int blind[13];
    active(25);
    for (int i=0;i<13;++i) blind[i]=garden_get(BRIN+i);
    CHECK(garden_load(SNAPSHOT));
    g.residents[0].x=-1560;
    g.residents[0].target_x=-1560;
    active(25);
    for (int i=0;i<13;++i) CHECK(blind[i]==garden_get(BRIN+i));
    puts("POLICY-02 PARTIAL hidden peer shift leaves Brin's local behavior and gaze unchanged");
}

enum { STEPS=3000, RECORD_BYTES=8 };
static uint32_t commands[STEPS], words[STEPS];
static uint8_t snapshots[10][SNAPSHOT];

static int first_diff(const uint8_t *a, const uint8_t *b) {
    int checksum=-1;
    for (int i=0;i<SNAPSHOT;++i) if (a[i]!=b[i]) {
        int local=i<ENVELOPE ? i : (i-ENVELOPE)%WIRE;
        if (local<12 || local>=16) return i;
        checksum=i;
    }
    return checksum;
}

static void fixture(int write_files) {
    FILE *f=NULL,*checkpoints=NULL;
    if (write_files) {
        f=fopen("build/fixture.bin","wb");
        checkpoints=fopen("build/native.bin","wb");
        CHECK(f && checkpoints);
    }
    garden_init(42,0);
    for (int n=0;n<STEPS;++n) {
        int cmd=n==0 ? OFFER : n==900 ? 6 : n==2010 ? PET_BRIN : NONE;
        if (cmd==6) CHECK(garden_visit());
        garden_step(cmd==6 ? NONE : cmd);
        commands[n]=cmd;
        words[n]=garden_record();
        if (write_files) {
            uint8_t data[RECORD_BYTES];
            put32(data,commands[n]);
            put32(data+4,words[n]);
            CHECK(fwrite(data,sizeof(data),1,f)==1);
        }
        if ((n+1)%300==0) {
            CHECK(garden_save()==SNAPSHOT);
            memcpy(snapshots[n/300],garden_buffer(),SNAPSHOT);
        }
    }
    // Discard every live choice. Feed the recorded actions and contacts into
    // the native reactor. These replay bytes are the browser reference.
    garden_init(42,0);
    int commits=0,decisions=0;
    for (int n=0;n<STEPS;++n) {
        int cmd=(int)commands[n];
        if (cmd==6) CHECK(garden_visit());
        int result=garden_replay(cmd==6 ? NONE : cmd,words[n]);
        CHECK(result>=0);
        commits+=(result&COMMIT)!=0;
        decisions+=(result&DECISION)!=0;
        if ((n+1)%300==0) {
            CHECK(garden_save()==SNAPSHOT);
            int bad=first_diff(snapshots[n/300],garden_buffer());
            if (bad>=0) {
                fprintf(stderr,"tick %d motor %d record %08x core %d field %s byte %d\n",
                        g.tick,n,words[n],SCHEMA,wire_field(bad),bad);
                exit(1);
            }
            if (write_files) CHECK(fwrite(garden_buffer(),SNAPSHOT,1,checkpoints)==1);
        }
    }
    CHECK(commits==1000 && decisions==200 && g.tick==1000);
    if (write_files) { CHECK(fclose(f)==0); CHECK(fclose(checkpoints)==0); }
    garden_init(42,0);
    CHECK(garden_replay(OFFER,words[0] ^ (1<<20))<0);
    puts("C03 WEB-16/17 GCP-01 native PASS 3000 motor / 1000 commits / 200 decisions, 10 replay checkpoints, divergence rejected");
}

static const int flags[]={0,SCREENED,NO_DEMO,NO_MEMORY,SCREENED|NO_MEMORY};
static const char *const names[]={"visible","screened","no_demo","no_memory","screened_no_memory"};

static void study(int write_file) {
    FILE *f=write_file ? fopen("build/trials.csv","w") : NULL;
    CHECK(!write_file || f);
    if (f) fprintf(f,"release,policy,fixture,seed,arm,contact,outcome,witness,episode,choice,candidates,excluded,reed,hunger,score,alternative,reason,attempt,success\n");
    int attempts[5]={0}, successes[5]={0};
    clock_t start=clock();
    for (unsigned seed=0;seed<200;++seed) {
        for (int arm=0;arm<5;++arm) {
            garden_init(seed,flags[arm]);
            for (int k=0;k<900;++k) garden_step(k==0 && arm!=2 ? OFFER : NONE);
            CHECK(g.visit==1 && !g.residents[1].history);
            CHECK(g.witness==(arm==0 || arm==3 ? 3 : 0));
            CHECK(garden_load(garden_save()));
            CHECK(garden_visit());
            // The matched fixture fixes current, bank poses, hunger, fatigue
            // and trust before the 60s observation window. No player input.
            CHECK(g.flow==1000 && g.residents[1].relationships[0].values[0]==0.5f);
            g.residents[1].hunger=600;
            g.residents[1].fatigue=300;
            active(50);
            int hunger=g.residents[1].hunger;
            CHECK(hunger==640 && g.residents[1].fatigue==330);
            active(1150);
            int attempt=!!(g.attempts & 2), success=!!(g.successes & 2);
            CHECK(success<=attempt && g.residents[1].history==success);
            attempts[arm]+=attempt;
            successes[arm]+=success;
            if (f) fprintf(f,"%d,%d,1,%u,%s,%d,%d,%d,%d,%d,%d,%d,%d,%d,%d,%d,%s,%d,%d\n",
                SCHEMA,POLICY,seed,names[arm],g.contact_tick,g.outcome_tick,g.witness,g.recalled,
                g.choice_tick,g.candidates,g.excluded,g.reed,hunger,g.utility,g.competitor,
                g.reason==MEMORY_CUE ? "bend_memory" : g.reason==NOVELTY ? "curious" : "forage",
                attempt,success);
        }
    }
    double elapsed=(double)(clock()-start)/CLOCKS_PER_SEC;
    if (f) CHECK(fclose(f)==0);
    for (int a=0;a<5;++a) printf("  %-20s %3d attempts %3d successes / 200\n",names[a],attempts[a],successes[a]);
    printf("SHOAL-03 POLICY-13 baseline only, single process 1000 x 75 simulated seconds in %.3f CPU seconds (%.1f episodes/s)\n",
           elapsed,1000/elapsed);
    CHECK(attempts[0]>attempts[1]+40);
    for (int a=2;a<5;++a) CHECK(attempts[1]==attempts[a] && successes[1]==successes[a]);
}

int main(int argc, char **argv) {
    if(argc==4&&!strcmp(argv[1],"lot")){
        long cell[2];
        for(int k=0;k<2;k++){
            char *tail;
            cell[k]=strtol(argv[k+2],&tail,10);
            if(tail==argv[k+2]||*tail||cell[k]<-16384||cell[k]>16383)return 2;
        }
        return survey((int)cell[0],(int)cell[1],NULL,NULL)?0:1;
    }
    if (argc==3 && !strcmp(argv[1],"field")) {
        int offset=atoi(argv[2]);
        if (offset<0 || offset>=MAX_SNAPSHOT) return 2;
        printf("%s.%s",offset<ENVELOPE || offset>=SNAPSHOT ? "world" : offset<ENVELOPE+WIRE ? "Pip" : "Brin",wire_field(offset));
        return 0;
    }
    if (argc!=2 || (strcmp(argv[1],"test") && strcmp(argv[1],"test-gcc"))) {
        fprintf(stderr,"Usage: build/garden test | field OFFSET | lot I J\n");
        return 2;
    }
    int write_files=!strcmp(argv[1],"test");
    cartridge();
    behavior_tests();
    fixture(write_files);
    study(write_files);
    return 0;
}
