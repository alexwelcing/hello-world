#pragma once
#include "atlas.h"

// Survey addresses own band membership. The active farm additionally owns
// fixed-step movement, attacks and observations. No render-frame inputs.
enum { WILD_TRACK=171, WILD_LEAVE, WILD_FEED, WILD_GUARD, WILD_TARGET=180,
       WILD_LIMIT=6, WILD_FIRST=1382, WILD_BODY=1400, WILD_END=1520 };
#define PACK_FIELDS(F) F(slot) F(count) F(age) F(food) F(fx) F(fz) F(swing) F(who) F(move) F(aim) \
 F(hit[0]) F(hit[1]) F(event) F(actor) F(when) F(threat) F(cool) F(order) F(wait) F(raided) \
 F(pressure) F(pushx[0]) F(pushx[1]) F(pushz[0]) F(pushz[1])
#define CRITTER_FIELDS(F) F(id) F(x) F(z) F(vx) F(vz) F(phase) F(age) F(target) F(ax) F(az) \
 F(fear) F(trust) F(hunger) F(tired) F(cool) F(sx) F(sz) F(life) F(intent) F(variant) \
 F(dx) F(dz) F(struck) F(choose) F(rest) F(dig)
#define VF(f) int32_t f;
typedef struct { CRITTER_FIELDS(VF) } Critter;
typedef struct {
    int32_t slot,count,age,food,fx,fz,swing,who,move,aim,hit[2],event,actor,when,threat,cool;
    int32_t order,wait,raided,pressure,pushx[2],pushz[2];
    Critter b[WILD_LIMIT];
} Pack;
#undef VF
typedef struct {
    int32_t ready,following,revision;
    Pack pack;
    uint8_t memory[PATCH_LIMIT][WILD_LIMIT][4]; // species, trust, hunger, fear
} Wildlife;
int wild_intent(int intent);
void wild_step(void);
int wild_get(int field);
int wild_steer(int who,int *x,int *z);
uint32_t wild_record(void);
