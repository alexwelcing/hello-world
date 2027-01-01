#pragma once
#include "internal.h"

enum { EXPLORE=1, GATHER, TRAVELLING, STAY, STOP_NEXT, RETURNING };
enum { DYNAMIC=4, LEAD=9050, REAR=6900, CELL_LIMIT=8000000 };
static inline int travelling(int phase) {return phase==TRAVELLING || phase==STOP_NEXT;}
static inline int gathering(int phase) {return phase==GATHER || phase==RETURNING;}
int trail_valid(const FarmWalk *w);
int trail_route(FarmWalk *w);
int trail_motor(FarmWalk *w);
int trail_left(const FarmWalk *w);
int trail_address(int command,int *i,int *j);
int trail_home(int i,int j);
void trail_origin(FarmWalk *w);
int trail_return(const struct Trail *p,int *i,int *j);
void trail_anchor(const FarmWalk *w,int part,int total,int *x,int *z);
