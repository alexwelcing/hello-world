#pragma once
#include <stdint.h>

// Fields are in wire order. County lots are aggregate stores used by
// every farm in that county. Cargo and purses are out of circulation.
#define COUNTY_FIELDS(F) F(stock[0]) F(stock[1]) F(stock[2]) F(stock[3]) F(cash) F(dry) F(hardship) F(visits)
#define TRADER_FIELDS(F) F(phase) F(age) F(span) F(county) F(farm) F(good) F(load) F(hunger) F(fatigue) \
    F(reason) F(distance) F(trades) F(trips) F(purse) F(target) F(cost) F(gain) F(meals) F(rests) F(aid) \
    F(gifts) F(returned) F(last) F(risk) F(merchant) F(observed) F(shortfall) F(relief) \
    F(memory[0]) F(memory[1]) F(memory[2]) F(value[0]) F(value[1]) F(value[2])
#define CARAVAN_FIELDS(F) F(ready) F(sent) F(received) F(relays) F(hungry) F(rain) F(storms) F(last_county) F(discarded) F(home_aid)
#define I32(name) int32_t name;
typedef struct { uint8_t stock[4],cash,dry,hardship,visits; } County;
typedef struct {
    int32_t phase,age,span,county,farm,good,load,hunger,fatigue,reason,distance,trades,trips;
    int32_t purse,target,cost,gain,meals,rests,aid,gifts,returned,last,risk,merchant,observed;
    int32_t shortfall,relief,memory[3],value[3];
} Trader;
typedef struct {
    CARAVAN_FIELDS(I32)
    Trader trader[3];
    County county[1000];
} Caravan;
#undef I32
enum RoadPhase { AT_STALL, ROAD_OUT, BARGAIN, ROAD_IN, BEDDOWN, SUPPER, UNLOAD, LAYOVER };
enum RoadReason { SEEK_STOCK, SELL_SURPLUS, RELIEF_RUN, SEEK_MEAL, AVOID_STORM, KEEP_WATCH, DEPLETED, RETURN_EMPTY, REVISIT };
void caravan_start(void);
void caravan_tick(int ticks);
void caravan_dawn(void);
int caravan_action(int intent);
int caravan_local(void);
int caravan_price_pressure(int good);
int county_price(const County *c,int good);
