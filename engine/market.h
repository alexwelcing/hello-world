#pragma once
#include <stdint.h>

// All inventories are integer lots. The books belong to the settlement,
// so neither resident can clone the county or take its cash on export.
#define STALL(F,i) F(stock[i][0]) F(stock[i][1]) F(stock[i][2]) F(stock[i][3]) \
    F(till[i]) F(standing[i][0]) F(standing[i][1]) F(services[i]) F(freight[i])
#define ENTRY(F,i) F(log[i][0]) F(log[i][1]) F(log[i][2]) F(log[i][3])
#define LEDGER(F) F(day) F(clock) F(pump) F(pantry) F(signal) F(served) F(missed) F(shortage) \
    F(debt) F(due) F(defaulted) F(consignor) F(courier) F(county) F(number) F(loaded) F(deadline) \
    F(deals) F(serial) F(daily) F(traded) F(lost) F(incoming) F(consumed) F(cash_spent) \
    STALL(F,0) STALL(F,1) STALL(F,2) \
    ENTRY(F,0) ENTRY(F,1) ENTRY(F,2) ENTRY(F,3) ENTRY(F,4) ENTRY(F,5) ENTRY(F,6) ENTRY(F,7)
typedef struct {
    int32_t day,clock,pump,pantry,signal,served,missed,shortage;
    int32_t debt,due,defaulted,consignor,courier,county,number,loaded,deadline;
    int32_t deals,serial,daily,traded,lost,incoming,consumed,cash_spent;
    int32_t stock[3][4],till[3],standing[3][2],services[3],freight[3],log[8][4];
} Market;
