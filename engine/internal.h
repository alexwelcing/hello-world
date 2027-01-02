#pragma once
#include "api.h"
#include "yard.h"
#include "physics.h"
#include "handling.h"
#include "atlas.h"
#include "moves.h"
#include "bond.h"
#include "market.h"
#include "caravan.h"
#include "household.h"
#include "letters.h"
#include "consign.h"
#include "help.h"
#include "wild.h"

// One list is shared by the codec and checkpoint mismatch reporter. Wire fields
// have fixed widths. Their order must stay frozen for save version 1.
#define WORLD_FIELDS(F) \
    F(seed) F(flags) F(tick) F(substep) F(visit) F(arrival) F(phase) F(since) \
    F(reed) F(owner) F(seed_z) F(flow) F(witness) F(episode) F(attempts) \
    F(successes) F(contact_tick) F(outcome_tick) F(choice_tick) F(events) \
    F(record) F(recalled) F(keeper) F(contact_observer) F(outcome_observer) \
    F(remembered_bend) F(observed_reed) F(candidates) F(excluded) F(utility) \
    F(competitor) F(reason) F(grip_error) F(offer_tick) F(trail_z)
#define RESIDENT_FIELDS(F) \
    F(x) F(z) F(target_x) F(target_z) F(look_x) F(look_z) F(action) F(since) \
    F(until) F(hunger) F(fatigue) F(affinity) F(history) F(reason) \
    F(temperament) F(rolling_head) F(greetings) F(last_touch) \
    F(leaps) F(doubles) F(sweeps) F(dives) F(contact_xp) \
    F(latest_xp) F(latest_skill) F(award_tick) F(award_substep)
// Optional v1 extension in the original zero-filled envelope. Never touch
// these words on the two-visit baseline or the canonical checkpoints change.
#define GROWTH_FIELDS(F,i) \
    F(progress.stats[i][0]) F(progress.stats[i][1]) F(progress.stats[i][2]) F(progress.stats[i][3]) \
    F(progress.stats[i][4]) F(progress.stats[i][5]) F(progress.stats[i][6]) F(progress.stats[i][7])
#define WALKER_FIELDS(F,i) \
    F(walk.agent[i].x) F(walk.agent[i].z) F(walk.agent[i].vx) F(walk.agent[i].vz) \
    F(walk.agent[i].goal) F(walk.agent[i].tx) F(walk.agent[i].tz) F(walk.agent[i].pause) \
    F(walk.agent[i].seen) F(walk.agent[i].stuck)
#define WALK_FIELDS(F) \
    F(walk.site) F(walk.age) F(walk.open) WALKER_FIELDS(F,0) WALKER_FIELDS(F,1)
#define TRAIL_FIELDS(F) \
    F(walk.path.i) F(walk.path.j) F(walk.path.to_i) F(walk.path.to_j) \
    F(walk.path.phase) F(walk.path.legs) F(walk.path.rooms) F(walk.path.previous)
#define PROGRESS_FIELDS(F) \
    F(progress.version) F(progress.mode) F(progress.tier) F(progress.entered) \
    F(progress.result) F(progress.selected) F(progress.bag[0]) F(progress.bag[1]) \
    F(progress.bag[2]) F(progress.bag[3]) F(progress.bag[4]) F(progress.wins[0]) \
    F(progress.wins[1]) F(progress.decor) F(progress.activity) F(progress.started) \
    GROWTH_FIELDS(F,0) GROWTH_FIELDS(F,1) \
    F(progress.x) F(progress.lane) F(progress.pickups) F(progress.gates) F(progress.signal) \
    F(progress.noticed) F(progress.best) F(progress.tries) F(progress.bed) F(progress.blocked) \
    F(progress.refused) F(progress.rush_ticks) F(progress.departure) F(progress.away_ticks) F(progress.armed) F(progress.stamps) \
    F(progress.den_phase) F(progress.den_since) F(progress.den_claimed) \
    F(walk.starts) F(walk.memory[0]) F(walk.memory[1]) WALK_FIELDS(F) TRAIL_FIELDS(F)
typedef struct {
    int32_t x,z,vx,vz,goal,tx,tz,pause,seen,stuck;
} Walker;
typedef struct {
    int32_t starts,memory[2],site,age,open;
    Walker agent[2];
    struct Trail { int32_t i,j,to_i,to_j,phase,legs,rooms,previous; } path;
} FarmWalk;
typedef struct {
    int32_t version, mode, tier, entered, result, selected, bag[5], wins[2], decor;
    int32_t activity, started, stats[2][8];
    int32_t x, lane, pickups, gates, signal, noticed, best, tries, bed, blocked;
    int32_t refused, rush_ticks, departure, away_ticks, armed, stamps;
    int32_t den_phase, den_since, den_claimed;
} Progress;
#define DECLARE(field) int32_t field;
typedef struct {
    RESIDENT_FIELDS(DECLARE)
    Bond bond;
    Help help;
    int32_t morph[24];
    uint8_t socket[6];
    // Exact IDs and values are separate from current needs and morphology.
    // Six little-endian IEEE 754 values follow each uint64 ID on wire.
    struct { uint64_t uid; float values[6]; } relationships[32];
    uint8_t adapter[4032];
    float scales[16];
    uint8_t utility[49152], skills[4096], experience[6640];
} Resident;
typedef struct {
    WORLD_FIELDS(DECLARE)
    Resident residents[2];
    Progress progress;
    FarmWalk walk;
    Physics physics;
    Handling handling;
    int32_t practice;
    Move move[2];
    Market market;
    Caravan caravan;
    Households homes;
    Post post;
    Yard yard;
    int32_t help_control;
    Consign consign;
    Wildlife wild;
    Atlas atlas;
} Garden;
#undef DECLARE

enum {
    WIRE=65536, ENVELOPE=512, SNAPSHOT=ENVELOPE+2*WIRE,
    PHYSICAL_SNAPSHOT=SNAPSHOT+512, HANDLING_SNAPSHOT=PHYSICAL_SNAPSHOT+512,
    ATLAS_SNAPSHOT=HANDLING_SNAPSHOT+512, PATCH_BYTES=4*PATCH_WORDS,
    MARKET_SNAPSHOT=ATLAS_SNAPSHOT+512, CARAVAN_SNAPSHOT=MARKET_SNAPSHOT+9216,
    HOME_SNAPSHOT=CARAVAN_SNAPSHOT+512, HOME_BYTES=108, HOME_STRIDE=PATCH_BYTES+HOME_BYTES,
    HOME_MAX=HOME_SNAPSHOT+PATCH_LIMIT*HOME_STRIDE,
    YARD_BYTES=4092, YARD_SNAPSHOT=HOME_SNAPSHOT+YARD_BYTES,
    YARD_MAX=YARD_SNAPSHOT+PATCH_LIMIT*HOME_STRIDE,
    CONSIGN_BYTES=9216, CONSIGN_SNAPSHOT=YARD_SNAPSHOT+CONSIGN_BYTES,
    CONSIGN_MAX=CONSIGN_SNAPSHOT+PATCH_LIMIT*HOME_STRIDE,
    WILD_BYTES=99384, WILD_SNAPSHOT=CONSIGN_SNAPSHOT+WILD_BYTES,
    MAX_SNAPSHOT=WILD_SNAPSHOT+PATCH_LIMIT*HOME_STRIDE,
    STATE=16, RELATIONS=528, MOTOR=1552, MIND=5648, SKILLS=54800, TRACE=58896,
    SCHEMA=1, MODEL=1, POLICY=1, BASIS=1, MATERIAL=1, BEND=1,
    MAX_TICK=0x3fffffff
};

// Old patch-only schemas have distinct residues modulo PATCH_BYTES.
// The new household and patch stride has a common divisor of 12 with the
// old stride. Its unique starting residue keeps all lengths unambiguous.
static_assert(WILD_BYTES%12==0 && WILD_BYTES%HOME_STRIDE!=0 &&
              (WILD_BYTES+CONSIGN_BYTES)%HOME_STRIDE!=0 &&
              (WILD_BYTES+CONSIGN_BYTES+YARD_BYTES)%HOME_STRIDE!=0);
static_assert(CONSIGN_BYTES%12==0 && CONSIGN_BYTES%HOME_STRIDE!=0 &&
              (YARD_BYTES+CONSIGN_BYTES)%HOME_STRIDE!=0);
static_assert(YARD_BYTES%12==0 && YARD_BYTES%HOME_STRIDE!=0);
static_assert(PATCH_BYTES%12==0 && HOME_STRIDE%12==0);
static_assert((HOME_SNAPSHOT-ATLAS_SNAPSHOT)%12!=0);
static_assert((HOME_SNAPSHOT-MARKET_SNAPSHOT)%12!=0);
static_assert((HOME_SNAPSHOT-CARAVAN_SNAPSHOT)%12!=0);
static_assert((CARAVAN_SNAPSHOT-ATLAS_SNAPSHOT)%PATCH_BYTES!=0);
static_assert((CARAVAN_SNAPSHOT-MARKET_SNAPSHOT)%PATCH_BYTES!=0);
static_assert((MARKET_SNAPSHOT-ATLAS_SNAPSHOT)%PATCH_BYTES!=0);
static inline int fits_atlas(int length,int start) {
    return length>=start && length<=start+PATCH_LIMIT*PATCH_BYTES &&
        (length-start)%PATCH_BYTES==0;
}
static inline int snapshot_schema(int length) {
    return length==SNAPSHOT ? SCHEMA : length==PHYSICAL_SNAPSHOT ? 2 :
        length==HANDLING_SNAPSHOT ? 3 :
        length>=WILD_SNAPSHOT && length<=MAX_SNAPSHOT && (length-WILD_SNAPSHOT)%HOME_STRIDE==0 ? 10 :
        length>=CONSIGN_SNAPSHOT && length<=CONSIGN_MAX && (length-CONSIGN_SNAPSHOT)%HOME_STRIDE==0 ? 9 :
        length>=YARD_SNAPSHOT && length<=YARD_MAX && (length-YARD_SNAPSHOT)%HOME_STRIDE==0 ? 8 :
        length>=HOME_SNAPSHOT && length<=HOME_MAX && (length-HOME_SNAPSHOT)%HOME_STRIDE==0 ? 7 :
        fits_atlas(length,CARAVAN_SNAPSHOT) ? 6 :
        fits_atlas(length,MARKET_SNAPSHOT) ? 5 :
        fits_atlas(length,ATLAS_SNAPSHOT) ? 4 : 0;
}

extern Garden g;
int wild_valid(const Garden *s);
uint32_t seeded_draw(uint32_t seed,uint32_t stream,uint32_t counter);
uint32_t garden_draw(uint32_t stream,uint32_t counter);
void put32(uint8_t *p, uint32_t word);
const char *wire_field(int offset);
uint32_t digest(const uint8_t *data, int bytes);
void resident_encode(uint8_t *bytes, const Resident *r, int id);
int resident_decode(Resident *staging, const uint8_t *bytes, int length, int id);


void behavior(Resident *r, int action, int why, int duration);
void focus(Resident *r, int x, int z);
int progress_get(int field);
int progress_valid(const Garden *s);
void progress_intent(int intent);
void progress_tick(void);
int progress_pose(int i);
int den_duration(int phase);
int den_valid(const Garden *s);
void den_intent(int intent);
void den_tick(void);
void walk_intent(int intent);
void walk_tick(void);
int walk_get(int field);
int walk_valid(const Garden *s);
int yard_valid(const Garden *s);
int consign_valid(const Garden *s);
int help_valid(const Garden *s);
int walk_record(void);
int physics_valid(const Garden *s);
int handling_valid(const Garden *s);
int atlas_valid(const Garden *s);
int household_valid(const Garden *s);
int moves_valid(const Garden *s);
void moves_idle(void);
int move_get(int i,int k);
int practice_enabled(void);
int practice_live(void);
int practice_level(int i);
int practice_level_of(const Garden *s,int i);
void practice_reward(int i,int skill,int bonus);
int practice_intent(int intent);
void practice_finish(void);
int practice_get(int field);
int practice_valid(const Garden *s);
int training_valid(const Resident *r);
int practice_record(void);
void practice_invalidate(void);
int bond_valid(const Garden *s);
int bond_resident_valid(const Resident *r);
int market_get(int field);
int market_intent(int intent);
int market_valid(const Garden *s);
void market_tick(void);
int caravan_valid(const Garden *s);
int caravan_get(int field);
uint32_t caravan_record(void);
int bond_active(void);
int bond_intent(int intent);
int bond_get(int field);
void bond_tick(void);
int bond_record(void);
void bond_journey(int kind, int i);
void progress_begin(void);
