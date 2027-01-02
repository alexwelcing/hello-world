#pragma once
#include <stdint.h>
// One main correspondence and one optional route can each be interrupted.
// A bit per step preserves the selected arm of every fork on both roads.
enum { MAIN_COUNT=150, SIDE_COUNT=75, LETTER_COUNT=MAIN_COUNT+SIDE_COUNT };
#define POST_FIELDS(F) F(track) F(done[0]) F(done[1]) F(step[0]) F(step[1]) F(serial) F(delivered) F(used) F(start) F(local) F(aid)
typedef struct {
    int32_t track,done[2],step[2],serial,delivered,used,start,local,aid;
    uint8_t choices[LETTER_COUNT],rounds[MAIN_COUNT],work[MAIN_COUNT];
} Post;
typedef struct {int32_t day,site,legs,activity,den,result,loaded;} MailBefore;
MailBefore mail_before(void);
int mail_intent(int intent);
void mail_observe(int intent, MailBefore old);
int mail_get(int field);
void mail_relief(int shortfall);
int mail_valid(const Post *p);
uint32_t mail_record(void);
