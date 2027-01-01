// The reference run never reloads. Wasm must reproduce it both live and
// from action records, with or without discarding its state at checkpoints.
#include "api.h"
#include <stdio.h>
#include <stdlib.h>

enum { VISIT_INPUT=6 };
static const struct { int input,ticks; } spans[]={
    {OFFER,300}, {TOGETHER,1}, {BRIN_BID+SHARE-1,159}, // queued during arrival
    {PIP_BID+CHASE-1,140}, {BRIN_BID+CHASE-1,140}, {PIP_BID+CHASE-1,140},
    {PART,45}, {VISIT_INPUT,300}, {TOGETHER,45},
    {BRIN_BID+REPAIR-1,140}, {THEY_CHOOSE,160}, {NONE,900}
};
static void word(uint32_t value) {
    for(int k=0;k<32;k+=8)if(putchar((value>>k)&255u)==EOF)exit(1);
}
static void frame(int input,int checkpoint) {
    if(input==VISIT_INPUT && !garden_visit())exit(1);
    int events=garden_step(input==VISIT_INPUT?NONE:input);
    word(input);
    word(events);
    word(garden_record());
    for(int k=TOGETHER_ACTIVE;k<BOND_END;k++)word(garden_get(k));
    int size=checkpoint || (events&(AWARD|RESOLVED)) ? garden_save() : 0;
    word(size);
    if(size && fwrite(garden_buffer(),1,size,stdout)!=(size_t)size)exit(1);
}
int main(void) {
    int count=sizeof(spans)/sizeof(*spans),frames=0;
    for(int j=0;j<count;j++)frames+=3*spans[j].ticks;
    word(frames);
    for(int flags=0;flags<=NO_MEMORY;flags+=NO_MEMORY) {
        garden_init(42,flags);
        for(int j=0;j<count;j++) {
            int motors=3*spans[j].ticks;
            for(int n=0;n<motors;n++)
                frame(n?NONE:spans[j].input,!n || n==120 || n==motors-1);
        }
    }
    return 0;
}
