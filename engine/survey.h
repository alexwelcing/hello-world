#pragma once
#include <stdint.h>

// Draws here are always indexed by the land seed, never the trial seed.
typedef struct { double x,z,yaw,size; } Lot;
typedef void (*Mark)(double x,double z,double yaw,double width,double depth);
int survey(int i,int j,Lot *house,Mark mark);
void plan_rooms(int i,int j,int bars[10][4]);
double road_x(int net,int side,double z);
double bank_x(int net,double z,double *width);
double terrain(double x,double z);
