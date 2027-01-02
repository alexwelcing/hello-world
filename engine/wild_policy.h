#pragma once
#include <stdint.h>

// Each profile fits a separate six-action value network.  Q8 parameters,
// observations in hundredths and an intermediate rounded to 1/200.
// All weights (including bias) are bounded by 2047 at export. The hidden
// dot is <= 13*100*2047 and the output dot < 855 million in magnitude.
typedef struct {
    int16_t hidden[20][13];
    int16_t value[6][21];
} WildPolicy;
#ifdef WILD_SEED
#include "build/wild_base.inc"
#else
#include "wild_weights.inc"
#endif
#ifdef WILD_CAPTURE
void wild_capture(int i,int model,const int *features,int intent);
#endif

static int wild_choose(int model,const int *features){
    if((unsigned)model>=WILD_MODEL_COUNT)return 0;
    const WildPolicy *p=wild_policies+model;
    int x[13],h[21];
    for(int k=0;k<10;k++)x[k]=features[k]<0?0:features[k]>100?100:features[k];
    x[10]=x[5]?100:0; // A last morsel can still be reached
    x[11]=x[6]?100:0;
    x[12]=100;
    for(int j=0;j<20;j++){
        int s=0;
        for(int k=0;k<13;k++)s+=x[k]*p->hidden[j][k];
        h[j]=s>0?(s+64)/128:0;
    }
    h[20]=200;
    int best=0,score=0;
    for(int i=0;i<6;i++){
        int s=0;
        for(int j=0;j<21;j++)s+=h[j]*p->value[i][j];
        if(!i||s>score){best=i;score=s;}
    }
    return best;
}
