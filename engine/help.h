#pragma once
#include <stdint.h>

// Each resident keeps eight local impressions in the first 300 bytes of
// the skill bank. Identities are the two fixed GRES roles, never render IDs.
enum { HELP_DEN=1, HELP_FARM, HELP_TRAIL, HELP_YARD, HELP_FREIGHT,
       HELP_BASE=1348, HELP_LIMIT=8, HELP_WORDS=9, HELP_BYTES=12+4*HELP_LIMIT*HELP_WORDS,
       HELP_CRATE=0x60000001 };
#define IMPRESSION_FIELDS(F) F(serial) F(tick) F(place) F(visit) F(object) F(helper) F(origin) F(seen) F(reply)
#define HELP_WORD(x) int32_t x;
typedef struct { IMPRESSION_FIELDS(HELP_WORD) } Impression;
#undef HELP_WORD
typedef struct {
    int32_t count;
    Impression book[HELP_LIMIT]; // newest first
} Help;
int help_motive(int helper);
int help_busy(void);
void help_contact(int helper,int object,int seen,int recalled);
void help_freight(int helper,int object,int seen,int recalled);
int help_get(int field);
uint32_t help_record(void);
int help_book_valid(const Help *book,int id);
