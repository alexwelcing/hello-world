#pragma once
#include <stdint.h>

// Directional, owned by each resident. The last eight encounters retain
// *that resident's* impressions, even when the shared outcome is the same.
#define BOND_HEADER(F) \
    F(trust) F(delight) F(respect) F(strain) F(episodes) F(offers) F(gifts) F(wins) \
    F(lessons) F(repairs) F(tandems) F(paths) F(owed) F(repeat) F(last) F(trips) \
    F(phase) F(elapsed) F(kind) F(actor) F(outcome) F(reason) F(winner) F(pending) F(turn) F(games) F(rests) F(taught)
#define BOND_PAGE(F,i) F(book[i][0]) F(book[i][1]) F(book[i][2]) F(book[i][3]) F(book[i][4])
#define BOND_FIELDS(F) BOND_HEADER(F) \
    BOND_PAGE(F,0) BOND_PAGE(F,1) BOND_PAGE(F,2) BOND_PAGE(F,3) \
    BOND_PAGE(F,4) BOND_PAGE(F,5) BOND_PAGE(F,6) BOND_PAGE(F,7)
#define BOND_DECLARE(name) int32_t name;
typedef struct {
    BOND_HEADER(BOND_DECLARE)
    int32_t book[8][5]; // event, tick, visit, impressions, paths earned
} Bond;
#undef BOND_DECLARE
