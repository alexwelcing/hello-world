#pragma once
#include <stdint.h>
#include "atlas.h"

// The household slot is a stable one-based survey key. A mark identifies
// one material lot, never extra inventory. Open manifests are pinned.
enum { CLAIM_LIMIT=16, CONSIGN_BASE=1370, CONSIGN_END=1382 };
enum CargoState { LOT_TRANSIT=1, IN_BIN, CREW_MEAL, FAMILY_MEAL, PASSED_ON, AT_DEPOT, WRITTEN_OFF };
enum CargoKind { YARD_LOT=1, FREIGHT_LOT, NEIGHBOUR_LOT };
enum CargoSource { FROM_COUNTY=1, FROM_ADA, FROM_ORRIS, FROM_MOTH, FROM_GUEST, FROM_FARM };
#define CLAIM_FIELDS(F) F(serial) F(slot) F(day) F(visit) F(kind) F(source) F(state) F(good) \
    F(courier) F(kin) F(witness) F(diner) F(issuer) F(paid) F(assisted)
#define CONSIGN_FIELDS(F) F(ready) F(serial) F(revision)
#define CARGO_WORD(name) int32_t name;
typedef struct { CLAIM_FIELDS(CARGO_WORD) } Claim;
typedef struct {
    CONSIGN_FIELDS(CARGO_WORD)
    Claim lot[CLAIM_LIMIT];
    uint16_t work[PATCH_LIMIT];
} Consign;
#undef CARGO_WORD

void consign_sighting(int mask);
void consign_claim(int slot,int source);
void consign_yard(int slot,int saved,int witness,int courier,int source);
void consign_gift(int slot,int kin,int courier,int eaten);
void consign_parcel(int slot,int courier,int good);
void consign_debit(int slot,int good,int diner);
int consign_collect(void);
void consign_carry(void);
int consign_approach(int helper);
void consign_close(int delivered);
int consign_interest(int slot,int kin,int visitor);
int consign_watch(int county);
int consign_stop(int trader);
int consign_bias(int trader,int county);
uint32_t consign_record(void);
int consign_get(int field);
