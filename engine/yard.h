#pragma once
#include <stdint.h>

// Clatter Yard, millimetres from the surveyed north-west corner. 20 Hz.
typedef struct {
    int32_t x,z,vx,vz,phase,age,aux,y,hit,cool,aimx,aimz,focus;
} YardBody;

typedef struct {
    int32_t state,time,iron,alarm,lure,load,x,z,goal,serial,event,when;
    int32_t tx,tz,stage,preview,visits,owner,dx,dz,roll,route,rest,brace,winded;
    YardBody b[29];
} Yard;
enum { YARD_START=160,YARD_IRON,YARD_CRATE,YARD_RUTS,YARD_FRUIT,
       YARD_SWEEP,YARD_JUMP,YARD_DIVE,YARD_SOUTH,YARD_DROP,
       YARD_BASE=978,YARD_BODIES=1000,YARD_END=1290 };
int yard_clear(int x,int z,int radius);
int yard_line(int x,int z,int u,int v);
void yard_steer(int x,int z,int gx,int gz,int radius,int speed,int *dx,int *dz);
void swarm_init(Yard *y);
void swarm_step(Yard *y);
void swarm_watch(Yard *y);
void swarm_aim(Yard *y,int who);
int swarm_strike(Yard *y,int who,int dive);
int swarm_valid(const Yard *y);
void yard_hit(Yard *y,int victim,int attacker);
int yard_intent(int intent);
void yard_tick(void);
int yard_get(int field);
int yard_record(void);

// Explicit field order, independent of padding. The physical atlas stays last.
#define YARD_FIELDS(F) \
 F(state) F(time) F(iron) F(alarm) F(lure) F(load) F(x) F(z) F(goal) F(serial) F(event) F(when) \
 F(tx) F(tz) F(stage) F(preview) F(visits) F(owner) F(dx) F(dz) F(roll) F(route) F(rest) F(brace) F(winded)
#define YARD_BODY_FIELDS(F) \
 F(x) F(z) F(vx) F(vz) F(phase) F(age) F(aux) F(y) F(hit) F(cool) F(aimx) F(aimz) F(focus)
