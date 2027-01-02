#pragma once
#include <stdint.h>
#include "atlas.h"

// A farm record shares its index with its immutable survey key in ATLS.
// Opposite sides of a relationship are allowed to disagree.
#define KIN_FIELDS(F,k) F(kin[k].hunger) F(kin[k].fatigue) F(kin[k].peer) \
    F(kin[k].trust[0]) F(kin[k].trust[1]) F(kin[k].regard[0]) F(kin[k].regard[1])
#define HOME_RECORD_FIELDS(F) F(visits) F(day) F(stock[0]) F(stock[1]) F(stock[2]) F(stock[3]) \
    F(cash) F(sales) F(yielded) F(gifts) KIN_FIELDS(F,0) KIN_FIELDS(F,1) F(link) F(credit) F(swaps)
typedef struct {
    int32_t hunger,fatigue,peer,trust[2],regard[2];
} Kin;
typedef struct {
    int32_t visits,day,stock[4],cash,sales,yielded,gifts;
    Kin kin[2];
    int32_t link,credit,swaps;
} Homestead;
static_assert(sizeof(Homestead)==108);
#define HOST_FIELDS(F,k) F(live[k].x) F(live[k].z) F(live[k].vx) F(live[k].vz) \
    F(live[k].tx) F(live[k].tz) F(live[k].action) F(live[k].age) F(live[k].span) F(live[k].goal) \
    F(live[k].focus) F(live[k].commodity) F(live[k].load) F(live[k].choices) F(live[k].stuck) \
    F(live[k].last) F(live[k].cool) F(live[k].company) F(live[k].helped) F(live[k].chores) \
    F(live[k].talks) F(live[k].trades) F(live[k].meals) F(live[k].received) F(live[k].rests)
typedef struct {
    int32_t x,z,vx,vz,tx,tz,action,age,span,goal,focus,commodity,load,choices,stuck;
    int32_t last,cool,company,helped,chores,talks,trades,meals,received,rests;
} Host;
#define HOME_FIELDS(F) F(ready) F(active) F(serial) F(event) F(speaker) F(partner) F(good) F(qty) F(when) \
    F(offscreen) F(neighbour) F(encounters) F(calls) F(paid) F(request) F(wait) F(address) \
    HOST_FIELDS(F,0) HOST_FIELDS(F,1)
typedef struct {
    int32_t ready,active,serial,event,speaker,partner,good,qty,when;
    int32_t offscreen,neighbour,encounters,calls,paid,request,wait,address;
    Host live[2];
    Homestead records[PATCH_LIMIT];
} Households;

enum FarmAction { H_IDLE, H_WALK, H_WORK, H_EAT, H_REST, H_TRADE, H_GREET, H_SHARE, H_HELP, H_CHAT, H_RECEIVE };
int household_intent(int intent);
void household_step(void);
void household_dawn(void);
void household_delivery(int id);
int household_get(int field);
uint32_t household_record(void);

int household_door(void);
void household_yard(int visitor,int *x,int *z);
int farm_clear(int x,int z);
int farm_route(const Host *self,const Host *other,int *x,int *z);
