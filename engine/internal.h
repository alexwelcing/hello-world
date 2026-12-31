#pragma once
#include "api.h"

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
    F(temperament) F(rolling_head) F(greetings) F(last_touch)
#define DECLARE(field) int32_t field;
typedef struct {
    RESIDENT_FIELDS(DECLARE)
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
} Garden;
#undef DECLARE

enum {
    WIRE=65536, ENVELOPE=512, SNAPSHOT=ENVELOPE+2*WIRE,
    STATE=16, RELATIONS=528, MOTOR=1552, MIND=5648, SKILLS=54800, TRACE=58896,
    SCHEMA=1, MODEL=1, POLICY=1, BASIS=1, MATERIAL=1, BEND=1,
    MAX_TICK=0x3fffffff
};

extern Garden g;
void put32(uint8_t *p, uint32_t word);
const char *wire_field(int offset);
uint32_t digest(const uint8_t *data, int bytes);
void resident_encode(uint8_t *bytes, const Resident *r, int id);
int resident_decode(Resident *staging, const uint8_t *bytes, int length, int id);
