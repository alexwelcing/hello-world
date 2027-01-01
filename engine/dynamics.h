#pragma once
#include <stdint.h>

// Room-local, right-handed, +Y up. All dimensions are mm. The complete
// dynamic state is serialisable. There is no solver history between calls.
typedef struct {
    int32_t x,y,z;            // sphere centre
    int32_t vx,vy,vz;         // mm/s, each limited to [-6000,6000]
    int32_t rx,ry,rz;         // rolling angles, milliradians modulo 6283
    int32_t sleep;            // consecutive quiet, supported ticks (saturates at 60)
} Body;
typedef struct {
    int32_t radius,mass;      // [60,1000] mm, [1,100000] g
    int32_t bounce,drag;      // [0,1000] restitution ‰, [0,10000] rolling drag in mm/s²
} Surface;
typedef struct { int32_t x0,y0,z0,x1,y1,z1; } Solid; // closed axis-aligned box
// Upright moving cylinder. Positive radius and nonnegative height up to 10 m.
typedef struct { int32_t x,z,vx,vz,radius,height; } Pusher;

enum { DYNAMICS_CAPACITY=16 };
// One 60 Hz step on a small island, with an implicit floor at Y=0.
// Supply the same stable body and collider order on replay. Pusher positions
// are sampled at the start of this step, with velocities in mm/s.
// List outer shell boxes before furniture to prioritise enclosure.
void dynamics_step(Body *b,const Surface *properties,int count,
                   const Solid *walls,int nwall,const Pusher *movers,int nmover);
