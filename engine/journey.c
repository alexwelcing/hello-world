// Native integration fixtures. Every input is timestamped by its motor step,
// including the explicit change of visit, and every award must survive reload.
#include "internal.h"
#include "trail.h"
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

#define REQUIRE(x) do { if (!(x)) { \
    fprintf(stderr,"journey:%d tick %d mode %d task %d %s\n", __LINE__,g.tick, \
            garden_get(MODE),garden_get(ACTIVITY),#x); exit(1); } } while (0)
#define GET(x) garden_get(x)

enum { VISIT_INPUT=6 };
static FILE *trace, *expected;
static int motors;
static uint8_t valid[MAX_SNAPSHOT];

static int snapshot(void) {
    int length=garden_save();
    REQUIRE(snapshot_schema(length));
    return length;
}

static void reload(void) {
    int length=snapshot();
    garden_init(999,SCREENED);
    REQUIRE(garden_load(length));
}

// One command per span, consumed before motion on its first motor step.
static int span(int command,int ticks) {
    int first=0;
    REQUIRE(g.substep==0 && ticks>0);
    for (int n=0;n<ticks*3;++n) {
        int intent=n ? NONE : command;
        if (intent==VISIT_INPUT) REQUIRE(garden_visit());
        int event=garden_step(intent==VISIT_INPUT ? NONE : intent);
        if (!n) first=event;
        if (trace) {
            uint8_t record[8];
            put32(record,intent);
            put32(record+4,garden_record());
            REQUIRE(fwrite(record,8,1,trace)==1);
            if (++motors%300==0) {
                int length=snapshot();
                REQUIRE(fwrite(garden_buffer(),length,1,expected)==1);
            }
        }
        if (event & (AWARD|CHANGE|ACCEPT|RESOLVED)) reload();
    }
    return first;
}
static void accept(int intent,int ticks) { REQUIRE(span(intent,ticks)&ACCEPT); }
static void ignore(int intent,int ticks) { REQUIRE(!(span(intent,ticks)&ACCEPT)); }

static void family(int light,int expected_family) {
    garden_init(42,0);
    accept(ORCHARD,1);
    for (int i=0;i<6;++i) accept(PICK,80);
    accept(SHOALS,1);
    for (int i=0;i<light;++i) accept(LIGHT,100);
    accept(MOONWOOD,1);
    for (int i=0;i<12-light;++i) {
        REQUIRE(GET(PIP_STATS+MANTLE)==0);
        accept(WEAVE,100);
    }
    REQUIRE(GET(PIP_STATS+MANTLE)==expected_family);
    int trust=GET(PIP+TRUST);
    REQUIRE(trust==781 && GET(BRIN+TRUST)==500);
    REQUIRE(GET(PIP_STATS+LIGHT_COUNT)==light && GET(PIP_STATS+SHELTER_COUNT)==12-light);
    REQUIRE(GET(BRIN_STATS+MANTLE)==0);
    accept(WEAVE,100);
    REQUIRE(GET(PIP_STATS+MANTLE)==expected_family && GET(PIP_STATS+SHELTER_COUNT)==13-light);
    reload();
    REQUIRE(GET(PIP_STATS+MANTLE)==expected_family);
}

static void activities(void) {
    garden_init(42,0);
    REQUIRE(GET(FRUIT)==5 && GET(REEDS)==3 && GET(SHELLS)==4);
    accept(FEED,60);
    REQUIRE(GET(PIP_STATS+MEALS)==1 && GET(FRUIT)==4 && GET(PIP+HUNGER)<300);
    int trust=GET(PIP+TRUST);
    accept(FEED,2);
    REQUIRE(GET(REFUSED_AT)>0 && !GET(ACTIVITY) && GET(FRUIT)==4 && GET(PIP+TRUST)==trust);
    accept(SELECT_BRIN,1);
    accept(REST,120);
    REQUIRE(GET(BRIN+FATIGUE)<10 && GET(BRIN_STATS+STAMINA)==2);
    accept(PLAY,100);
    REQUIRE(GET(BRIN_STATS+REST_PLAY)==2 && GET(BRIN_STATS+AGILITY)==2);
    span(NONE,117);
    REQUIRE(g.tick==400 && GET(REEDS)==4);
    accept(DECOR_1,1);
    ignore(DECOR_1,1);
    ignore(DECOR_3,1);
    REQUIRE(GET(DECOR)==1 && GET(SHELLS)==1);
    accept(SELL,1);
    accept(BUY_FRUIT,1);
    REQUIRE(GET(SHELLS)==2 && GET(FRUIT)==7 && GET(FIBER)==1 && GET(GLOW)==1);
    ignore(PICK,1);
    accept(SHOALS,1);
    ignore(WEAVE,1);
    accept(LIGHT,10);
    for (int i=0;i<40;++i) ignore(LIGHT,1);
    ignore(SELECT_PIP,1);
    ignore(HOME,1);
    ignore(DECOR_2,1);
    REQUIRE(GET(ACTIVITY_ELAPSED)==53 && GET(BRIN_STATS+LIGHT_COUNT)==0);
    reload();
    span(NONE,47);
    REQUIRE(GET(ACTIVITY)==0 && GET(BRIN_STATS+LIGHT_COUNT)==1);
    reload();
    span(NONE,50);
    REQUIRE(GET(BRIN_STATS+LIGHT_COUNT)==1 && GET(PIP_STATS+LIGHT_COUNT)==0);
    puts("SHOAL-04/06/07 FORM-03 PASS refused portion retained, regrowth, trade, 40 repeat inputs, staged completion");
    family(3,2);
    family(4,3);
    family(6,3);
    family(8,3);
    family(9,1);
    family(12,1);
    puts("FORM-01/02/04/06/07 progression PASS equal care, 9:3 and 8:4 boundary, permanent mantle and separate histories");
}

static void basket_trial(int tier,int catches) {
    accept(BASKET_1+tier,1);
    REQUIRE(!GET(ARMED) && GET(MODE)==BASKET && GET(TOTAL)==480);
    for (int i=0;i<catches;++i) {
        int lane=(2*i+tier+i/3)%3;
        int before=GET(BASKET_X);
        accept(LEFT_LANE+lane,1);
        REQUIRE(GET(ARMED) && GET(TARGET_LANE)==lane);
        int dx=GET(BASKET_X)-before;
        if (before!=(lane-1)*1000) REQUIRE(abs(dx)==100-20*tier);
        span(NONE,60+45*i-GET(ELAPSED));
        REQUIRE(!GET(ARMED) && GET(CATCH_COUNT)==i+1);
    }
    reload();
    span(NONE,480-GET(ELAPSED));
    REQUIRE(GET(CATCH_COUNT)==catches);
    REQUIRE(GET(RESULT)==(catches>=(tier==2 ? 3 : 2) ? 1 : 2));
}

static void courses(void) {
    // Adjacent pickups 2 and 3 both pass down the centre lane.
    garden_init(42,0);
    accept(BASKET_1,110);
    accept(CENTER_LANE,40);
    REQUIRE(GET(PICKUPS)==4 && !GET(ARMED));
    accept(CENTER_LANE,45);
    REQUIRE(GET(PICKUPS)==12 && !GET(ARMED));
    span(NONE,285);
    REQUIRE(GET(CATCH_COUNT)==2);
    garden_init(42,0);
    ignore(BASKET_2,1);
    ignore(CROSSING_3,1);
    basket_trial(0,0);
    REQUIRE(GET(REEDS)==4 && GET(SHELLS)==4 && !GET(BASKET_WINS));
    basket_trial(0,2);
    REQUIRE(GET(BASKET_WINS)==1 && GET(FRUIT)==6 && GET(REEDS)==5 && GET(SHELLS)==6);
    basket_trial(1,3);
    REQUIRE(GET(BASKET_WINS)==3 && GET(SHELLS)==9);
    basket_trial(2,2);
    REQUIRE(GET(BASKET_WINS)==3 && GET(SHELLS)==9);
    basket_trial(2,3);
    REQUIRE(GET(BASKET_WINS)==7 && GET(SHELLS)==13);
    accept(HOME,1);
    int stalks=GET(REEDS);
    accept(BASKET_1,1);
    accept(LEFT_LANE,70);
    accept(HOME,1);
    REQUIRE(GET(REEDS)==stalks && GET(SHELLS)==13);
    puts("SHOAL-05 PASS all three speeds, unlocks, lane rearming, cargo, missed and abandoned runs");

    garden_init(42,0);
    accept(CROSSING_1,106);
    accept(SIGNAL,10);
    REQUIRE(GET(SIGNAL_RESULT)==2 && GET(SIGNAL_TICK)==106);
    ignore(SIGNAL,1);
    span(NONE,303);
    REQUIRE(GET(RESULT)==2 && GET(GATES)==3 && GET(BLOCKED_GATE)==3 && GET(BEST_GATES)==2);
    REQUIRE(GET(CREW)==2 && GET(TRIES)==1 && GET(FIBER)==2 && GET(SHELLS)==4);
    accept(CROSSING_1,10);
    accept(SIGNAL,100);
    REQUIRE(GET(SIGNAL_RESULT)==1);
    ignore(SIGNAL,1);
    span(NONE,309);
    REQUIRE(GET(GATES)==7 && GET(SEED_BED)==1 && GET(BEST_GATES)==3 && GET(CROSSING_WINS)==1);
    REQUIRE(GET(TRIES)==2 && GET(FIBER)==3 && GET(SHELLS)==7);
    span(NONE,420);
    REQUIRE(GET(TRIES)==2 && GET(SHELLS)==7);
    accept(HOME,400);
    REQUIRE(GET(FIBER)==4 && GET(REEDS)==4);
    accept(SHOALS,1);
    for (int j=0;j<12;++j) accept(LIGHT,100);
    accept(CROSSING_2,420);
    REQUIRE(GET(CROSSING_WINS)==3 && GET(CREW)==30);
    accept(CROSSING_3,420);
    REQUIRE(GET(CROSSING_WINS)==7 && GET(TRIES)==4 && GET(SHELLS)==31);
    puts("SHOAL-09/10/11/12 mechanics PASS timed gates, deferred cue, practice XP, seed-bed income, all tiers");
}

static void visits(void) {
    garden_init(42,0);
    accept(OFFER,100);
    ignore(ORCHARD,1);
    span(NONE,120);
    REQUIRE(GET(CAN_VISIT) && GET(WITNESS)==3);
    int episode=GET(MEMORY), age=GET(VISIT_AGE);
    accept(ORCHARD,10);
    REQUIRE(!GET(CAN_VISIT) && !garden_visit());
    accept(PICK,80);
    accept(HOME,1);
    REQUIRE(GET(VISIT_AGE)==age+1 && GET(MEMORY)==episode && GET(CAN_VISIT));
    span(VISIT_INPUT,245);
    REQUIRE(GET(ATTEMPTS)==3 && GET(SUCCESSES)==3 && GET(CREW)==7);
    int missed=0;
    for (int seed=0;seed<200 && !missed;++seed) {
        garden_init(seed,0);
        accept(OFFER,220);
        span(VISIT_INPUT,186);
        if (GET(PHASE)!=MISSED) continue;
        span(NONE,54);
        REQUIRE(GET(PHASE)==SETTLED && GET(ACTIONS_ALLOWED));
        accept(MOONWOOD,1);
        missed=1;
    }
    REQUIRE(missed);
    puts("SHOAL-01/02 PASS home timer paused away, memory retained, failed brace releases travel");
}

static void migration(void) {
    garden_init(42,0);
    // Count wire words instead of using compiler struct offsets.
#define WORD(field) +1
    enum { START=32+4*(0 WORLD_FIELDS(WORD)), END=START+4*(0 PROGRESS_FIELDS(WORD)),
           TRAIL_START=END-4*(0 TRAIL_FIELDS(WORD)) };
#undef WORD
    uint8_t *bytes=garden_buffer();
    REQUIRE(garden_save()==SNAPSHOT && START==172 && TRAIL_START==480 && END==512);
    for (int i=START;i<ENVELOPE;++i) REQUIRE(!bytes[i]);
    reload();
    REQUIRE(GET(FRUIT)==5 && GET(REEDS)==3 && GET(SHELLS)==4);
    accept(MOONWOOD,1);
    accept(WEAVE,20);
    REQUIRE(garden_save()==SNAPSHOT);
    memcpy(valid,bytes,SNAPSHOT);
    const int offsets[]={START,START+4,START+7*4,START+14*4,START+21*4,356,360,364,368,372,
                         TRAIL_START-20,TRAIL_START-16,TRAIL_START-12,TRAIL_START-8,TRAIL_START-4,
                         480,484,488,492,496,500,504,508};
    for (unsigned n=0;n<sizeof(offsets)/sizeof(*offsets);++n) {
        put32(bytes+offsets[n],0xffffffffu);
        put32(bytes+12,digest(bytes+16,SNAPSHOT-16));
        REQUIRE(!garden_load(SNAPSHOT));
        REQUIRE(garden_save()==SNAPSHOT && !memcmp(bytes,valid,SNAPSHOT));
    }
    puts("WEB-15 PASS zero-extension migration and rejection of invalid progress without mutation");
}

static void stamps(void) {
    garden_init(42,0);
    int actions[]={DANCE,WATCH,GAZE};
    int skills[]={AGILITY,STAMINA,CRAFT};
    REQUIRE(STAMPS==114 && WINDMILL==46 && STARS==48 && !GET(STAMPS));
    ignore(FIRST_STAMP,1);
    ignore(WINDMILL,1);
    for (int place=0;place<3;++place) {
        int first=FIRST_STAMP+3*place;
        int resident=place%2;
        int stats=resident ? BRIN_STATS : PIP_STATS;
        int task=WINDMILL+place;
        accept(ORCHARD+place,1);
        accept(SELECT_PIP+resident,1);
        ignore(FIRST_STAMP+(place+1)%3*3,1);
        for (int n=0;n<3;++n) {
            if (n==2) {
                accept(HOME,1);
                ignore(task,1);
                accept(ORCHARD+place,1);
            }
            REQUIRE((span(first+n,1)&(ACCEPT|AWARD))==(ACCEPT|AWARD));
            reload();
            ignore(first+n,1);
            REQUIRE(GET(SHELLS)==5+place*3+n && GET(CREW)==1+place*3+n);
            REQUIRE(GET(stats+skills[place])==n+1);
            REQUIRE(GET(STAMPS)==(1<<(3*place+n+1))-1);
        }
        ignore(task,1);
        accept(HOME,1);
        int xp=GET(CREW), money=GET(SHELLS), stalks=GET(REEDS);
        accept(task,52);
        reload();
        REQUIRE(GET(ACTIVITY)==task && GET(ACTIVITY_ELAPSED)==52 && GET(ACTIVITY_DURATION)==120);
        REQUIRE(GET(PIP+ACTION)==actions[place] && GET(BRIN+ACTION)==actions[place]);
        ignore(OFFER,1);
        ignore(task,1);
        ignore(ORCHARD,1);
        span(NONE,64);
        REQUIRE(GET(ACTIVITY)==task && GET(ACTIVITY_ELAPSED)==119);
        span(NONE,1);
        REQUIRE(!GET(ACTIVITY) && GET(ACTIONS_ALLOWED));
        REQUIRE(GET(CREW)==xp && GET(SHELLS)==money && GET(REEDS)==stalks);
    }
    reload();
    REQUIRE(GET(STAMPS)==511 && GET(SHELLS)==13 && GET(CREW)==9);
    REQUIRE(GET(PIP+TRUST)==500 && GET(BRIN+TRUST)==500);
    accept(BASKET_1,1);
    ignore(WINDMILL,1);
    accept(CROSSING_1,1);
    ignore(BUBBLES,1);
    accept(HOME,1);
    accept(OFFER,5);
    ignore(STARS,1);
    garden_init(42,0);
    accept(BASKET_1,1);
    ignore(FIRST_STAMP,1);
    accept(CROSSING_1,1);
    ignore(LAST_STAMP,1);
    REQUIRE(!GET(STAMPS) && GET(CREW)==0 && GET(SHELLS)==4);
    puts("Exploration PASS nine once-only stamps, selected-resident bonuses, three shared rituals, reloads and course isolation");
}

// Exercise every interruption point, transaction boundary and input gate.
static void den_checks(void) {
    garden_init(42,0);
    REQUIRE(GET(DEN_AVAILABLE) && !GET(DEN_CLAIMED));
    ignore(OPEN_DOOR,1);
    ignore(MOVE_IN,1);
    ignore(LEAVE_DEN,1);
    ignore(BACK_TO_BEND,1);
    REQUIRE(!g.progress.version);
    accept(REST,1);
    ignore(FIND_HOUSE,119);
    REQUIRE(GET(DEN_AVAILABLE));
    accept(ORCHARD,1);
    ignore(FIND_HOUSE,1);
    accept(HOME,1);
    accept(OFFER,1);
    ignore(FIND_HOUSE,244);
    REQUIRE(GET(MEMORY)>0 && GET(CAN_VISIT));
    int keys[]={VISIT_AGE,AGE,SEED_Z,TRAIL_Z,RUSH_TICKS,MEMORY,PIP+HUNGER,
                PIP+FATIGUE,BRIN+HUNGER,BRIN+FATIGUE,REEDS,SHELLS,CREW,PIP+X,BRIN+X};
    int snapshot[sizeof(keys)/sizeof(int)];
    for (unsigned i=0;i<sizeof(keys)/sizeof(int);++i) snapshot[i]=GET(keys[i]);
    accept(FIND_HOUSE,1);
    REQUIRE(!GET(DEN_AVAILABLE) && !GET(CAN_VISIT) && !GET(ACTIONS_ALLOWED));
    ignore(FIND_HOUSE,1);
    ignore(OPEN_DOOR,1);
    ignore(MOVE_IN,1);
    ignore(PET_BRIN,1);
    ignore(CUE,1);
    ignore(LEAVE_DEN,1);
    ignore(BASKET_1,1);
    ignore(SELECT_BRIN,1);
    ignore(SELL,1);
    span(NONE,169);
    REQUIRE(GET(DEN_PHASE)==APPROACH && GET(DEN_DURATION)==180 && GET(DEN_AGE)==179);
    span(NONE,1);
    REQUIRE(GET(DEN_PHASE)==AT_DOOR && !GET(DEN_DURATION) && !GET(DEN_AGE));
    ignore(MOVE_IN,700);
    REQUIRE(GET(DEN_AGE)==700 && !garden_visit());
    accept(OPEN_DOOR,1);
    ignore(OPEN_DOOR,43);
    ignore(MOVE_IN,1);
    REQUIRE(GET(DEN_PHASE)==OPENING && GET(DEN_DURATION)==46 && GET(DEN_AGE)==45);
    span(NONE,1);
    REQUIRE(GET(DEN_PHASE)==DOOR_OPEN && !GET(DEN_DURATION) && !GET(DEN_AGE));
    ignore(OPEN_DOOR,1);
    accept(MOVE_IN,17);
    reload();
    ignore(MOVE_IN,120);
    REQUIRE(GET(DEN_PHASE)==ENTERING_DEN && GET(DEN_DURATION)==138 && GET(DEN_AGE)==137);
    REQUIRE(!GET(DEN_CLAIMED));
    span(NONE,1);
    REQUIRE(GET(DEN_PHASE)==IN_DEN && !GET(DEN_DURATION) && !GET(DEN_AGE) && GET(DEN_CLAIMED));
    REQUIRE(!garden_visit() && GET(BRIN+TRUST)==500);
    ignore(BACK_TO_BEND,1);
    ignore(ORCHARD,1);
    ignore(FEED,1);
    ignore(OFFER,1);
    int priorTrust=GET(PIP+TRUST);
    accept(PET_PIP,1);
    int trusted=GET(PIP+TRUST);
    REQUIRE(GET(PIP+ACTION)==GREET && trusted>priorTrust && GET(BRIN+TRUST)==500);
    accept(PET_PIP,30);
    REQUIRE(GET(PIP+ACTION)!=GREET && GET(PIP+TRUST)==trusted);
    accept(PET_BRIN,1);
    REQUIRE(GET(BRIN+ACTION)==GREET && GET(BRIN+TRUST)==531);
    span(NONE,300);
    reload();
    accept(LEAVE_DEN,1);
    ignore(BACK_TO_BEND,88);
    REQUIRE(GET(DEN_PHASE)==LEAVING_DEN && GET(DEN_AGE)==89 && GET(DEN_DURATION)==90);
    span(NONE,1);
    REQUIRE(GET(DEN_PHASE)==AT_BEND && !GET(DEN_AGE) && GET(DEN_AVAILABLE) && GET(CAN_VISIT));
    for (unsigned i=0;i<sizeof(keys)/sizeof(int);++i) REQUIRE(GET(keys[i])==snapshot[i]);
    REQUIRE(GET(DEN_CLAIMED) && garden_visit());
    reload();
    REQUIRE(GET(VISIT)==2 && GET(DEN_CLAIMED) && GET(MEMORY)>0);
    span(NONE,270);
    REQUIRE(GET(DEN_AVAILABLE));
    accept(FIND_HOUSE,1);
    accept(BACK_TO_BEND,1);
    REQUIRE(GET(DEN_CLAIMED));

    for (int phase=APPROACH;phase<=ENTERING_DEN;++phase) {
        garden_init(42,NO_DEMO);
        accept(FIND_HOUSE,phase==APPROACH ? 179 : 180);
        if (phase>=OPENING) accept(OPEN_DOOR,phase==OPENING ? 45 : 46);
        if (phase==ENTERING_DEN) accept(MOVE_IN,137);
        REQUIRE(GET(DEN_PHASE)==phase && !GET(DEN_CLAIMED));
        accept(BACK_TO_BEND,1);
        REQUIRE(!GET(DEN_PHASE) && !GET(DEN_CLAIMED) && !GET(CAN_VISIT));
        span(NONE,179);
        REQUIRE(GET(CAN_VISIT) && GET(VISIT_AGE)==180);
    }
    puts("Den PASS timed approach, door and move, five aborts, greetings, frozen creek and saved return");
}

static void den_rejections(void) {
    // Even with valid checksums the decoder must reject an impossible
    // combination of phase, start tick and claim, preserving the old head.
    garden_init(42,0);
    accept(FIND_HOUSE,180);
    accept(OPEN_DOOR,35);
    uint8_t *bytes=garden_buffer();
    int length=snapshot();
    memcpy(valid,bytes,length);
    enum { PH=364, SINCE=368, CLAIMED=372 };
    const int changes[][2]={{PH,AT_BEND},{PH,IN_DEN},{PH,8},{SINCE,216},{SINCE,169},
                            {CLAIMED,1},{CLAIMED,2},{176,GROVE},{228,PLAY}};
    for (unsigned i=0;i<sizeof(changes)/sizeof(changes[0]);++i) {
        put32(bytes+changes[i][0],changes[i][1]);
        put32(bytes+12,digest(bytes+16,length-16));
        REQUIRE(!garden_load(length));
        REQUIRE(garden_save()==length && !memcmp(valid,bytes,length));
    }
    garden_init(42,0);
    REQUIRE(garden_step(FIND_HOUSE)&ACCEPT);
    uint32_t record=garden_record();
    garden_init(42,0);
    REQUIRE(garden_replay(FIND_HOUSE,record^(1u<<10))<0);
    puts("Den PASS staged rejection of invalid saves and divergent recorded phase");
}

// An older garden can arrive immediately after a failed import, even in
// the same room. Its decode must never inherit a body from staging.
static void physics_packets(void) {
    garden_init(42,0);
    accept(FIND_HOUSE,180);
    accept(OPEN_DOOR,46);
    accept(MOVE_IN,138);
    uint8_t *bytes=garden_buffer();
    int length=snapshot();
    REQUIRE(length==ATLAS_SNAPSHOT && GET(BODY_SCENE)==DEN_OBJECTS);
    memcpy(valid,bytes,length);
    REQUIRE(!garden_load(SNAPSHOT) && !garden_load(PHYSICAL_SNAPSHOT) &&
            !garden_load(HANDLING_SNAPSHOT) && !garden_load(length-1) &&
            !garden_load(length+1) && !garden_load(MAX_SNAPSHOT+PATCH_BYTES));
    const int changes[][2]={{4,SCHEMA},{4,2},{4,3},{8,SNAPSHOT},{8,PHYSICAL_SNAPSHOT},
        {SNAPSHOT,0},{SNAPSHOT+4,2},{SNAPSHOT+8,0},{SNAPSHOT+12,2},{SNAPSHOT+16,0x7fffffff},
        {PHYSICAL_SNAPSHOT,0},{PHYSICAL_SNAPSHOT+4,2},{PHYSICAL_SNAPSHOT+8,0},
        {PHYSICAL_SNAPSHOT+12,0},{PHYSICAL_SNAPSHOT+12,2},
        {PHYSICAL_SNAPSHOT+28,0x7fffffff},{HANDLING_SNAPSHOT-4,1},
        {HANDLING_SNAPSHOT,0},{HANDLING_SNAPSHOT+4,2},{HANDLING_SNAPSHOT+8,0},
        {HANDLING_SNAPSHOT+12,1},{HANDLING_SNAPSHOT+12,-1},{HANDLING_SNAPSHOT+16,1},
        {HANDLING_SNAPSHOT+188,0x7fffffff},{ATLAS_SNAPSHOT-4,1}};
    for (unsigned i=0;i<sizeof(changes)/sizeof(*changes);i++) {
        put32(bytes+changes[i][0],changes[i][1]);
        put32(bytes+12,digest(bytes+16,length-16));
        REQUIRE(!garden_load(length));
        REQUIRE(garden_save()==length && !memcmp(bytes,valid,length));
    }
    bytes[length-1]^=1;
    REQUIRE(!garden_load(length));
    REQUIRE(garden_save()==length && !memcmp(bytes,valid,length));

    // Import a legacy den on top of a v4 den in the same instance. Only
    // a motor step can add state. Import and export alone keep every byte.
    const int sizes[]={HANDLING_SNAPSHOT,PHYSICAL_SNAPSHOT,SNAPSHOT};
    static uint8_t older[HANDLING_SNAPSHOT];
    for (int i=0;i<3;i++) {
        int size=sizes[i];
        put32(bytes+4,snapshot_schema(size));
        put32(bytes+8,size);
        put32(bytes+12,digest(bytes+16,size-16));
        memcpy(older,bytes,size);
        REQUIRE(garden_load(size) && g.handling.ready==(size==HANDLING_SNAPSHOT));
        REQUIRE(!g.atlas.ready && !g.atlas.count);
        REQUIRE(garden_save()==size && !memcmp(bytes,older,size));
        garden_step(NONE);
        REQUIRE(garden_save()==ATLAS_SNAPSHOT && garden_load(ATLAS_SNAPSHOT));
        memcpy(bytes,valid,length);
        REQUIRE(garden_load(length));
        REQUIRE(garden_save()==length && !memcmp(bytes,valid,length));
    }
    puts("Physics PASS PHYS, HAND and ATLS trailer integrity, atomic rejection and v1/v2/v3 restore");
}

// Checkpoints at ticks 100, 200, ... exercise every moving stage as well
// as closed and open waits, a pet response, and a return with the claim.
static void den_reference(void) {
    trace=fopen("build/den.fixture","wb");
    expected=fopen("build/den.bin","wb");
    REQUIRE(trace && expected);
    motors=0;
    garden_init(42,0);
    accept(FIND_HOUSE,275);
    accept(OPEN_DOOR,157);
    accept(MOVE_IN,193);
    accept(PET_PIP,55);
    accept(PET_BRIN,69);
    accept(LEAVE_DEN,151);
    REQUIRE(motors==2700 && GET(DEN_CLAIMED) && GET(DEN_PHASE)==AT_BEND);
    REQUIRE(fclose(trace)==0 && fclose(expected)==0);
}

// Real walk commands, not camera navigation. Reload while a door is moving
// and in each room. An interrupted fourth tour must remember the first.
static void walk_checks(void) {
    garden_init(42,0);
    ignore(END_WALK,1);
    accept(ORCHARD,1);
    ignore(START_WALK,1);
    accept(HOME,1);
    accept(FIND_HOUSE,1);
    ignore(START_WALK,1);
    accept(BACK_TO_BEND,1);
    accept(OFFER,1);
    ignore(START_WALK,1);
    accept(RECALL,1);
    int keys[]={AGE,VISIT_AGE,REEDS,FRUIT,SHELLS,RUSH_TICKS,PIP+HUNGER,BRIN+FATIGUE,PIP+X,BRIN+Z};
    int saved[sizeof(keys)/sizeof(int)];
    for (unsigned i=0;i<sizeof(keys)/sizeof(int);i++) saved[i]=GET(keys[i]);
    accept(START_WALK,1);
    REQUIRE(!GET(DEN_AVAILABLE) && !GET(OFFER_OK) && !GET(ACTIONS_ALLOWED) && !garden_visit());
    for (int i=1;i<=START_WALK;i++) ignore(i==VISIT_INPUT ? NONE : i,1);
    for (unsigned i=0;i<sizeof(keys)/sizeof(int);i++) REQUIRE(GET(keys[i])==saved[i]);
    REQUIRE(GET(WALK_AGE)==55 && GET(WALK_STARTS)==1 && !GET(DEN_PHASE));
    accept(END_WALK,1);
    REQUIRE(!GET(WALK_SITE) && GET(DEN_AVAILABLE) && GET(OFFER_OK));
    // Legacy story states remain independent of the walk.
    accept(FIND_HOUSE,180);
    accept(OPEN_DOOR,46);
    accept(MOVE_IN,138);
    accept(LEAVE_DEN,90);
    REQUIRE(GET(DEN_CLAIMED));
    accept(START_WALK,123);
    REQUIRE(GET(WALK_SITE)==2 && GET(DEN_CLAIMED));
    accept(END_WALK,1);
    REQUIRE(GET(DEN_CLAIMED));
}

static void walk_tours(int endurance) {
    int minimum=6000,exits=0;
    for (int run=0;run<(endurance ? 72 : 10);run++) {
        // Seeds 58 and 113 exercise simultaneous arrivals at the aisle
        // after multiple trips. Retain the five-minute timing for them.
        int long_run=endurance || run>=8;
        int seed=!endurance && run>=8 ? (run==8 ? 58 : 113) : 42+run;
        garden_init(seed,0);
        for (int site=1;site<=3;site++) {
            int complete=site==1 ? 7 : site==2 ? 5 : 3;
            int trips[2]={0},inside[2]={0},returned[2]={0},nap=0;
            REQUIRE(GET(DEN_AVAILABLE));
            for (int t=0;t<(long_run ? 6000 : 1800);t++) {
                int before[4]={GET(PIP_WX),GET(PIP_WZ),GET(BRIN_WX),GET(BRIN_WZ)};
                garden_step(t ? NONE : START_WALK);
                garden_step(NONE);
                garden_step(NONE);
                REQUIRE(GET(WALK_SITE)==site && GET(WALK_AGE)==t+1 && walk_valid(&g));
                if (t%271==108) reload();
                int dx=GET(PIP_WX)-GET(BRIN_WX),dz=GET(PIP_WZ)-GET(BRIN_WZ);
                REQUIRE(dx*dx+dz*dz>=930*930);
                for (int i=0;i<2;i++) {
                    int j=i*2,x=GET(PIP_WX+j),z=GET(PIP_WZ+j);
                    if (t) REQUIRE(x-before[j]==GET(PIP_VX+j) && z-before[j+1]==GET(PIP_VZ+j));
                    if (z>=0 && z<=4200) REQUIRE(abs(x)<=590);
                    if (abs(x)<1410 && z> -2100 && z<=540) REQUIRE(abs(x)<=320 && GET(WALK_OPEN)==1000);
                    if (GET(PIP_GOAL+i)==LOOK_AROUND || GET(PIP_GOAL+i)==DOZE) nap|=1<<i;
                    if (z< -500) {
                        inside[i]=1;
                        if (trips[i]) returned[i]=1;
                    }
                    if (GET(PIP_ROOMS+i)==complete && z>4200 && inside[i]) {
                        inside[i]=0;
                        trips[i]++;
                    }
                }
            }
            REQUIRE(nap==3 && returned[0] && returned[1]);
            for (int i=0;i<2;++i) {
                if (trips[i]<minimum) minimum=trips[i];
                exits+=trips[i];
                if (long_run && trips[i]<5) {
                    fprintf(stderr,"Walk seed %d site %d resident %d reached yard %d times\n",seed,site,i,trips[i]);
                    REQUIRE(trips[i]>=5);
                }
            }
            accept(END_WALK,1);
        }
        accept(START_WALK,1);
        REQUIRE(GET(WALK_SITE)==1 && GET(WALK_STARTS)==4);
        REQUIRE(GET(PIP_ROOMS)==7 && GET(BRIN_ROOMS)==7 && GET(WALK_OPEN)==0);
    }
    if (endurance)
        printf("Walk endurance PASS seeds 42-113, 216 five-minute tours, %d yard exits, minimum %d per resident per tour\n",exits,minimum);
    else puts("Walk PASS both residents visit all rooms, leave and re-enter on 30 tours, six endurance trials, old den intact");
}

static void walk_rejections(void) {
    garden_init(42,0);
    accept(START_WALK,140);
    uint8_t *bytes=garden_buffer();
    int length=snapshot();
    memcpy(valid,bytes,length);
    const int changes[][2]={{376,2},{380,2},{384,8},{388,0},{388,4},{392,200},{396,640},
                            {396,999},{400,850},{404,0x7fffffff},{408,400},{416,12},{428,222}};
    for (unsigned i=0;i<sizeof(changes)/sizeof(*changes);i++) {
        put32(bytes+changes[i][0],changes[i][1]);
        put32(bytes+12,digest(bytes+16,length-16));
        REQUIRE(!garden_load(length));
        REQUIRE(garden_save()==length && !memcmp(valid,bytes,length));
    }
    garden_init(42,0);
    garden_step(START_WALK);
    uint32_t record=garden_record();
    garden_init(42,0);
    REQUIRE(garden_replay(START_WALK,record^1u)<0);
    puts("Walk PASS malformed state rejected atomically and divergent recorded goal detected");
}

static void walk_reference(void) {
    trace=fopen("build/walk.fixture","wb");
    expected=fopen("build/walk.bin","wb");
    REQUIRE(trace && expected);
    motors=0;
    garden_init(42,0);
    for (int site=1;site<=3;site++) {
        accept(START_WALK,977);
        REQUIRE(GET(WALK_SITE)==site);
        accept(END_WALK,23);
    }
    accept(START_WALK,100);
    REQUIRE(GET(PIP_ROOMS)==7 && GET(BRIN_ROOMS)==7 && motors==9300);
    REQUIRE(fclose(trace)==0 && fclose(expected)==0);
}

static void reach_phase(int phase,int limit) {
    while (GET(TRAIL_MODE)!=phase && limit-- > 0) {
        span(NONE,1);
        REQUIRE(walk_valid(&g));
    }
    REQUIRE(GET(TRAIL_MODE)==phase);
}

// Check that a replay has to follow the terrain, including after a reload.
// Replace valid fields on a moving route and recompute the outer checksum.
static void trail_rejections(void) {
    uint8_t *bytes=garden_buffer();
    int length=snapshot();
    memcpy(valid,bytes,length);
    const int changes[][2]={{400,0},{420,-1},{480,CELL_LIMIT+1},{484,-CELL_LIMIT-1},
                            {488,10},{492,11},{496,STAY},{500,-1},{504,64},{508,1<<18}};
    for (unsigned i=0;i<sizeof(changes)/sizeof(*changes);i++) {
        put32(bytes+changes[i][0],changes[i][1]);
        put32(bytes+12,digest(bytes+16,length-16));
        REQUIRE(!garden_load(length));
        REQUIRE(garden_save()==length && !memcmp(valid,bytes,length));
    }
}

static void trail_checks(void) {
    garden_init(42,0);
    ignore(FOLLOW_TRAIL,1);
    ignore(RETRACE,1);
    ignore(0x40000000+(16384<<15)+16384,1); // No farmhouse at (0,0).
    REQUIRE(!g.progress.version);
    accept(START_WALK,400);
    accept(FOLLOW_TRAIL,1);
    REQUIRE(GET(WALK_SITE)==DYNAMIC && GET(LAND_I)==3 && GET(LAND_J)==11);
    REQUIRE(GET(TRAIL_MODE)==GATHER && !GET(CAN_RETRACE));
    ignore(RETRACE,1);
    ignore(FOLLOW_TRAIL,1);
    reach_phase(TRAVELLING,600);
    REQUIRE(GET(NEXT_I)==3 && GET(NEXT_J)==10 && GET(METRES_LEFT)>30);
    int pip=GET(PIP_ROOMS),brin=GET(BRIN_ROOMS),distance=GET(METRES_LEFT);
    REQUIRE(pip && brin);
    accept(FOLLOW_TRAIL,50);
    REQUIRE(GET(TRAIL_MODE)==STOP_NEXT && GET(METRES_LEFT)<distance);
    trail_rejections();
    accept(FOLLOW_TRAIL,1);
    REQUIRE(GET(TRAIL_MODE)==TRAVELLING);
    accept(FOLLOW_TRAIL,1);
    ignore(RETRACE,1);
    reach_phase(STAY,600);
    REQUIRE(GET(LAND_I)==3 && GET(LAND_J)==10 && GET(TRAIL_LEGS)==1 && GET(CAN_RETRACE));
    REQUIRE(!GET(PIP_ROOMS) && !GET(BRIN_ROOMS) && !GET(METRES_LEFT));
    span(NONE,800);
    REQUIRE(GET(TRAIL_MODE)==STAY && GET(PIP_ROOMS)==5 && GET(BRIN_ROOMS)==5);
    accept(RETRACE,1);
    REQUIRE(GET(TRAIL_MODE)==RETURNING);
    reach_phase(STOP_NEXT,600);
    REQUIRE(GET(NEXT_I)==3 && GET(NEXT_J)==11);
    reach_phase(STAY,600);
    REQUIRE(GET(TRAIL_LEGS)==2 && GET(LAND_I)==3 && GET(LAND_J)==11);
    REQUIRE(GET(PIP_ROOMS)==pip && GET(BRIN_ROOMS)==brin);
    // This time recall comes from the saved return leg, not a starter plot.
    reload();
    accept(RETRACE,1);
    reach_phase(STOP_NEXT,600);
    reach_phase(STAY,600);
    REQUIRE(GET(TRAIL_LEGS)==3 && GET(LAND_I)==3 && GET(LAND_J)==10);
    REQUIRE(GET(PIP_ROOMS)==5 && GET(BRIN_ROOMS)==5);
    accept(END_WALK,1);
    REQUIRE(GET(WALK_STARTS)==1 && GET(DEN_AVAILABLE));
    for (int n=TRAIL_MODE;n<=CAN_RETRACE;n++) REQUIRE(!GET(n));

    // A signed address picked in free camera bypasses the three starter plots.
    garden_init(42,0);
    int address=0x40000000+((16384-10)<<15)+(16384-6);
    accept(address,400);
    REQUIRE(GET(TRAIL_MODE)==STAY && GET(LAND_I)==-10 && GET(LAND_J)==-6);
    REQUIRE(GET(PIP_ROOMS) && GET(BRIN_ROOMS) && !GET(WALK_STARTS));
    ignore(address,1);
    accept(FOLLOW_TRAIL,1);
    reach_phase(TRAVELLING,600);
    reload();
    REQUIRE(GET(NEXT_J)<GET(LAND_J) && GET(METRES_LEFT)>0);
    accept(END_WALK,1);
    REQUIRE(GET(DEN_AVAILABLE) && !GET(TRAIL_MODE));
    puts("Trail PASS signed address, gather, stop, resume, retrace, room memory and malformed route rejections");
}

// The same uninterrupted two minutes must generate the same next leg
// from a new reactor with no access to the previous reactor's route cache.
static void trail_reference(void) {
    trace=fopen("build/trail.fixture","wb");
    expected=fopen("build/trail.bin","wb");
    REQUIRE(trace && expected);
    motors=0;
    garden_init(42,0);
    accept(START_WALK,20);
    accept(FOLLOW_TRAIL,100);
    span(NONE,2280);
    REQUIRE(motors==7200 && GET(TRAIL_LEGS)==1 && GET(TRAIL_MODE)==TRAVELLING);
    REQUIRE(GET(LAND_I)==3 && GET(LAND_J)==10 && GET(NEXT_I)==4 && GET(NEXT_J)==6);
    REQUIRE(GET(PIP_ROOMS)==5 && GET(BRIN_ROOMS)==5);
    REQUIRE(fclose(trace)==0 && fclose(expected)==0);
}

static void reference(void) {
    trace=fopen("build/journey.fixture","wb");
    expected=fopen("build/journey.bin","wb");
    REQUIRE(trace && expected);
    garden_init(42,0);
    accept(ORCHARD,2);
    accept(PICK,80);
    accept(SELECT_BRIN,1);
    accept(SHOALS,1);
    accept(LIGHT,100);
    accept(MOONWOOD,1);
    accept(WEAVE,100);
    accept(SELL,1);
    accept(DECOR_2,1);
    basket_trial(0,3);
    accept(CROSSING_1,65);
    accept(SIGNAL,355);
    accept(HOME,1);
    accept(OFFER,240);
    span(VISIT_INPUT,250);
    span(NONE,1800-g.tick);
    REQUIRE(motors==5400 && GET(SEED_BED) && GET(SUCCESSES)==3);
    REQUIRE(fclose(trace)==0 && fclose(expected)==0);
}

int main(int argc,char **argv) {
    if (argc==2 && !strcmp(argv[1],"--endurance")) { walk_tours(1); return 0; }
    migration();
    activities();
    courses();
    visits();
    stamps();
    den_checks();
    den_rejections();
    physics_packets();
    walk_checks();
    walk_tours(0);
    walk_rejections();
    trail_checks();
    if (argc==1) { reference(); den_reference(); walk_reference(); trail_reference(); }
    return 0;
}
