#pragma once
#include "dynamics.h"

// +Y up, mm. Position is the local base origin transformed to world
// coordinates; linear velocity (mm/s) is at the centre of mass. Angular
// velocity is world (wx,spin,wz) in mrad/s. The unit quaternion is XYZW
// scaled by 1,000,000. A zero quaternion means upright at legacy yaw.
// Yaw accumulates world Y rotation, wrapping at 6283 mrad.
enum { STEP_STOOL=1, LOW_BENCH=2, FORK=3, COMPOUND_CAPACITY=12 };
typedef struct {
    int32_t kind,x,y,z,vx,vy,vz,yaw,spin;
    int32_t qx,qy,qz,qw,wx,wz;
} Compound;

int compound_valid(const Compound *c);
int compound_center(const Compound *c);
int compound_bottom(const Compound *c);
int compound_top(const Compound *c);

int compound_radius(int kind);
int compound_height(int kind);
int compound_mass(int kind);
// Top of the highest part whose footprint overlaps the given disc,
// or INT32_MIN for no support. Pass zero radius to probe a single foot.
int compound_support(const Compound *c,int x,int z,int radius);
// Upright cylinder against each actual part, excluding pure tangency.
int compound_hit(const Compound *c,int x,int z,int radius,int low,int high);

// Call after dynamics_step for the same island. This advances the rotating
// bodies by 1/60 s and couples impacts to the already advanced spheres.
// All movers are kinematic. Their feet default to Y=0 for a null feet array.
void compound_step(Compound *c,int n,const Solid *boxes,int nwall,
                   const Pusher *pushers,const int *feet,int nmover,
                   Body *balls,const Surface *properties,int nball);
