// Emit every sampled channel for both skeletons from the FTLC reference.
// Drive the public ABI, including rejected inputs and independent cooldowns.
#include "api.h"
#include <stdio.h>
#include <stdlib.h>

static void write_word(uint32_t n) {
    for(int k=0;k<32;k+=8)if(putchar((n>>k)&255u)==EOF)exit(1);
}
static int command(int t) {
    if(!t)return START_PRACTICE;
    if(t==1490)return END_PRACTICE;
    if(t==1650)return PRACTICE;
    if(t>2100)return NONE; // residents choose their own actions
    int i=t%2,b=i?MOVE_BRIN:MOVE_PIP,mask=garden_get(b+3);
    int count=garden_get(b+14)+garden_get(b+15)+garden_get(b+16)+garden_get(b+17);
    if(mask&1)return (count%5==1?MOVE_SWEEP:MOVE_JUMP)+4*i;
    if((mask&2)&&count%5>=2)return MOVE_JUMP+4*i;
    if((mask&8)&&count%5==4)return MOVE_DIVE+4*i;
    return t%17==0?MOVE_DIVE+4*i:NONE;
}
int main(void) {
    int steps=4200;
    garden_init(42,0);
    write_word(steps);
    for(int t=0;t<steps;t++){
        int cmd=command(t);
        garden_step(cmd);
        write_word(cmd);
        write_word(garden_record());
        for(int k=MOVE_PIP;k<MOVE_EXTENDED;k++)write_word(garden_get(k));
    }
    int n=garden_save();
    return fwrite(garden_buffer(),1,n,stdout)==(size_t)n?0:1;
}
