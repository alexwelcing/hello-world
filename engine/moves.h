#pragma once
#include "handling.h"

// On wire and in the pose sampler. Times are 60 Hz motor steps.
enum MoveKind { MOVE_NONE, LEAP, DOUBLE_LEAP, TAIL_SWEEP, PLUNGE };
enum MoveStage { AT_REST, WINDUP, ACTIVE, RECOVERY };
typedef struct {
    int32_t kind,stage,age,span,cooldown,contacts,struck,automatic,queued;
    int32_t facing_x,facing_z,rest,peak;
} Move;
#define MOVE_FIELDS(F,i) \
    F(move[i].kind) F(move[i].stage) F(move[i].age) F(move[i].span) \
    F(move[i].cooldown) F(move[i].contacts) F(move[i].struck) F(move[i].automatic) \
    F(move[i].queued) F(move[i].facing_x) F(move[i].facing_z) F(move[i].rest) F(move[i].peak)

// The island owns these arrays. Moves supply impulses before the common
// contact step and use the same object slots as grip, flight and support.
typedef struct {
    Body *balls;
    Compound *pieces;
    const Surface *material;
    Handler *actors;
    const Solid *walls;
    int n,mask;
} MoveSpace;
void steady_pair(const MoveSpace *space,const Pusher *bodies);
int move_begin(const MoveSpace *space,Playmate *p,int i,int intent);
void move_finish(const MoveSpace *space,Playmate *p,int i);
