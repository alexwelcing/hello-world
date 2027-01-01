// A county is 768x768 survey cells. Each of its 64 sections gets 64
// independently addressable houses. Visit a full-cycle permutation of the
// section's 9216 cells. The native census verifies sufficient houses in
// every section. Rebuild one small page on demand; no giant address table.
#include "survey.h"
#include "api.h"

enum { WIDTH=96, AREA=WIDTH*WIDTH, PAGE=64 };
static uint32_t scatter(uint32_t n){
    n=(n^(n>>16))*0x7feb352du;
    n=(n^(n>>15))*0x846ca68bu;
    return n^(n>>16);
}

int garden_farm(int county,int number){
    if(county<1||county>1000||number<1||number>4096)return 0;
    static int current,cache[PAGE];
    const int section=(number-1)/PAGE;
    const int key=1+64*(county-1)+section;
    if(key!=current){
        const int x=((county-1)%40-20)*768+(section%8)*WIDTH;
        const int z=((county-1)/40-12)*768+(section/8)*WIDTH;
        const int first=(int)(scatter((uint32_t)key)%AREA);
        int n=0;
        // 3571 is coprime to 96 squared. Every candidate occurs once.
        for(int k=0;k<AREA&&n<PAGE;k++){
            const int m=(first+k*3571)%AREA;
            int i=x+m%WIDTH,j=z+m/WIDTH;
            if(survey(i,j,0,0))cache[n++]=0x40000000|((i+16384)<<15)|(j+16384);
        }
        while(n<PAGE)cache[n++]=0;
        current=key;
    }
    return cache[(number-1)%PAGE];
}
