#pragma once
#include "dynamics.h"

// Positions and speeds use the same millimetres as the native survey.
// Sleeping rooms have no timers. They resume only on a real visit.
enum { ITEMS=3, BODY_SCENE=144, BODY_FIRST=145, PLAYER_FIRST=175, RADIUS_FIRST=193,
       DEN_OBJECTS=1, FARM_OBJECTS=2, CREEK_OBJECTS=3 };
typedef struct {
    int32_t x,z,vx,vz,focus,delay,effort,reach,hits;
} Playmate;
typedef struct {
    int32_t valid,i,j;
    Body item[ITEMS];
} Collection;
typedef struct {
    int32_t furnished;
    Body den[ITEMS];
    Playmate pet[2];
    Collection farm[2];
    Body ball;
} Physics;

#define BODY_WORDS(F,b) F(b.x) F(b.y) F(b.z) F(b.vx) F(b.vy) F(b.vz) F(b.rx) F(b.ry) F(b.rz) F(b.sleep)
#define TOYS(F,b) BODY_WORDS(F,b[0]) BODY_WORDS(F,b[1]) BODY_WORDS(F,b[2])
#define PLAY_WORDS(F,p) F(p.x) F(p.z) F(p.vx) F(p.vz) F(p.focus) F(p.delay) F(p.effort) F(p.reach) F(p.hits)
#define VISIT_WORDS(F,a) F(a.valid) F(a.i) F(a.j) TOYS(F,a.item)
#define PHYSICS_FIELDS(F) F(physics.furnished) TOYS(F,physics.den) \
    PLAY_WORDS(F,physics.pet[0]) PLAY_WORDS(F,physics.pet[1]) \
    VISIT_WORDS(F,physics.farm[0]) VISIT_WORDS(F,physics.farm[1]) BODY_WORDS(F,physics.ball)

void physics_step(int intent);
int physics_get(int field);
int physics_record(void);
void physics_bat(Playmate *p,const Playmate *peer,Body *b,int tempo,uint32_t u);
