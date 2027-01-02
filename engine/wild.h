#pragma once
#include "atlas.h"

// Survey addresses own band membership. The active farm additionally owns
// fixed-step movement, attacks and observations. No render-frame inputs.
enum { WILD_TRACK=171, WILD_LEAVE, WILD_FEED, WILD_GUARD, WILD_FAREWELL, WILD_TARGET=180, WILD_SEVENTH=240,
       WILD_LIMIT=6, WILD_CAPACITY=7, WILD_FIRST=1382, WILD_BODY=1400, WILD_ROUTE=1520, WILD_GUEST=1540, WILD_SHOTS=1560, WILD_TOUCH=1602, WILD_RELEASE=WILD_TOUCH+9*16, WILD_END=WILD_RELEASE+WILD_CAPACITY };
#define PACK_FIELDS(F) F(slot) F(count) F(age) F(food) F(fx) F(fz) F(swing) F(who) F(move) F(aim) \
 F(hit[0]) F(hit[1]) F(event) F(actor) F(when) F(threat) F(cool) F(order) F(wait) F(raided) \
 F(pressure) F(pushx[0]) F(pushx[1]) F(pushz[0]) F(pushz[1])
#define CRITTER_FIELDS(F) F(id) F(x) F(z) F(vx) F(vz) F(phase) F(age) F(target) F(ax) F(az) \
 F(fear) F(trust) F(hunger) F(tired) F(cool) F(sx) F(sz) F(life) F(intent) F(variant) \
 F(dx) F(dz) F(struck) F(choose) F(rest) F(dig)
// Kept apart from the six WLD1/WLD2 body records to preserve old saves.
#define JOURNEY_FIELDS(F) F(home) F(member) F(keeper) F(legs) F(assists) F(depart) F(tired) F(rest) F(provision)
#define TRAVEL_FIELDS(F) F(provision) F(fanX) F(fanZ) F(fan)
#define VF(f) int32_t f;
// Heading and last local contact travel together in the replay. Coordinates
// use mm in the threshold frame. Direction cosines use thousandths.
enum { FACE_X,FACE_Z,LIFT_Y,REACTION,CONTACT_AGE,FORCE,NORMAL_X,NORMAL_Z,
       LOCAL_X,LOCAL_Y,LOCAL_Z,LINK,PARTNER,POINT_X,POINT_Y,POINT_Z,TOUCH_WORDS };
enum { NO_TOUCH,BRUSH,MELEE_HIT,CHECKED,GUARD_LOAD,LANDED,INTERRUPTED,STUMBLE,PARRIED,
       WAVE_HIT,SEED_HIT,INTERPOSE,SWEEP_HIT };
typedef struct { int16_t v[TOUCH_WORDS]; } Touch;
typedef struct { CRITTER_FIELDS(VF) TRAVEL_FIELDS(VF) } Critter;
typedef struct { JOURNEY_FIELDS(VF) } Journey;
typedef struct {
    int32_t slot,count,age,food,fx,fz,swing,who,move,aim,hit[2],event,actor,when,threat,cool;
    int32_t order,wait,raided,pressure,pushx[2],pushz[2];
    int32_t snare[2],broken[2];
    int32_t release[WILD_CAPACITY];
    Critter b[WILD_CAPACITY];
    Touch touch[2+WILD_CAPACITY];
} Pack;
#undef VF
typedef struct {
    int32_t ready,following,revision;
    Pack pack;
    Journey road;
    uint32_t memory[PATCH_LIMIT][WILD_LIMIT];
    // Derived on arrival and restore, never serialized.
    int32_t region,next,county,farm,seen,first;
} Wildlife;
// Three independent values 0..100 have 1,030,301 possible states. A
// 12-bit identity still fits in the same four bytes as the old 8-bit id.
static inline uint32_t wild_memory(int id,int trust,int hunger,int fear){
    return (uint32_t)id+4096u*(trust+101u*(hunger+101u*fear));
}
void wild_index(void);
int wild_intent(int intent);
void wild_begin(void);
void wild_step(void);
int wild_get(int field);
int wild_steer(int who,int *x,int *z);
uint32_t wild_record(void);
