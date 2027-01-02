#pragma once
#include "compound.h"
#include "physics.h"

// A single contact island includes the room, sill, porch and loading deck.
// A handle is a 1-based index in the shared catalogue, zero means free.
enum { PIECES=6, THINGS=9, HAND_STATE=208, PIECE_BASE=212, HAND_BASE=266,
       GO_OUT=0x30000001, GO_IN=0x30000002 };
enum Task { BROWSE, BAT, FETCH_OBJECT, MOVE_LOAD, SHOVE, CLIMB, TRAVEL };
typedef struct {
    int32_t y,vy,support,held,task,tx,tz,grips,placed,pushes,launches;
    int32_t aim_x,aim_z,time,until,target,strain,last,steps,landings,transfers;
} Handler;
typedef struct {
    int32_t ready,outside,door,crossings;
    Compound piece[PIECES];
    Handler actor[2];
} Handling;
#define COMPOUND_WORDS(F,b) F(b.kind) F(b.x) F(b.y) F(b.z) F(b.vx) F(b.vy) F(b.vz) F(b.yaw) F(b.spin)
#define HAND_POSE(F,h) F(h.y) F(h.vy) F(h.support) F(h.held) F(h.task) F(h.tx) F(h.tz) F(h.grips) F(h.placed) F(h.pushes) F(h.launches)
#define HAND_WORDS(F,h) HAND_POSE(F,h) F(h.aim_x) F(h.aim_z) F(h.time) F(h.until) F(h.target) F(h.strain) F(h.last) F(h.steps) F(h.landings) F(h.transfers)
#define HANDLING_FIELDS(F) F(handling.ready) F(handling.outside) F(handling.door) F(handling.crossings) \
    COMPOUND_WORDS(F,handling.piece[0]) COMPOUND_WORDS(F,handling.piece[1]) COMPOUND_WORDS(F,handling.piece[2]) \
    COMPOUND_WORDS(F,handling.piece[3]) COMPOUND_WORDS(F,handling.piece[4]) COMPOUND_WORDS(F,handling.piece[5]) \
    HAND_WORDS(F,handling.actor[0]) HAND_WORDS(F,handling.actor[1])

void handling_step(int intent, const Solid *fixed,int count,const Surface *surface);
int handling_get(int field);
int handling_record(void);
int spotting_distance(int i);

// Both the local den and streamed walks use the same contact and grip motor.
int wood_impulse(Compound *c,int intent);
void takeoff(Handler *h,Playmate *p,Compound *pieces,int speed);
void land(Handler *h,Playmate *p,Compound *pieces);
int constrain_load(Handler *h,const Playmate *p,Body *balls,Compound *pieces,const Surface *mat);
int shove(Compound *c,const Playmate *p,int i);
int rotation_get(const Compound *c,int offset);
