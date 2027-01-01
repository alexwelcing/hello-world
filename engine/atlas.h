#pragma once
#include "handling.h"
#include "physics.h"

// Persistent sites are addressed by survey cell. A trail has two ends in
// lexicographic order so the return leg finds the same physical objects.
enum { PATCH_LIMIT=4096, ROTATION_FIRST=290, LIVE_MASK=326, ID_FIRST=327 };
typedef struct {
    int32_t road,i,j,u,v,mask;
    int32_t id[THINGS];
    Body ball[ITEMS];
    Compound piece[PIECES];
} Patch;
typedef struct {
    int32_t ready,count,active;
    Handler actor[2];
    Patch records[PATCH_LIMIT];
} Atlas;
enum { PATCH_WORDS=6+THINGS+10*ITEMS+15*PIECES };
static_assert(sizeof(Patch)==4*PATCH_WORDS);

void atlas_step(int intent,const Solid *walls,int n,const Surface *mat);
void atlas_leave(void);
int atlas_record(void);
int atlas_get(int field,const Surface *mat);
void physics_seed(Body *items,int i,int j);
void physics_input(Body *items,int scene,int command);
