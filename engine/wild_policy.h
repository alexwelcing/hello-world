#pragma once
#include <stdint.h>

// Eighteen senses plus bins, offering and hostile presence bits and bias.
// Q8 coefficients bounded by 1792 at export. With activations rounded
// to 1/200 the accumulators cannot exceed 3,942,400 and 1,766,553,600.
typedef struct {
    int16_t hidden[32][22];
    int16_t value[12][33];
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
    int x[22],h[33];
    for(int k=0;k<18;k++)x[k]=features[k]<0?0:features[k]>100?100:features[k];
    x[18]=x[5]?100:0; // A last morsel can still be reached
    x[19]=x[6]?100:0;
    x[20]=x[15]?100:0;
    x[21]=100;
    for(int j=0;j<32;j++){
        int s=0;
        for(int k=0;k<22;k++)s+=x[k]*p->hidden[j][k];
        h[j]=s>0?(s+64)/128:0;
    }
    h[32]=200;
    int best=0,score=0;
    for(int i=0;i<12;i++){
        int s=0;
        for(int j=0;j<33;j++)s+=h[j]*p->value[i][j];
        if(!i||s>score){best=i;score=s;}
    }
    return best;
}
