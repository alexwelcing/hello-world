#pragma once
#include <stdint.h>

// Each role fits nine action values from fourteen sensory values, two
// presence flags and a bias. Signed Q8 parameters are bounded by 2047
// at export. With hidden activations rounded to 1/200 the two worst-case
// accumulators are <= 3,479,900 and < 1,337,000,000. No floating point.
typedef struct {
    int16_t hidden[24][17];
    int16_t value[9][25];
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
    int x[17],h[25];
    for(int k=0;k<14;k++)x[k]=features[k]<0?0:features[k]>100?100:features[k];
    x[14]=x[5]?100:0; // A last morsel can still be reached
    x[15]=x[6]?100:0;
    x[16]=100;
    for(int j=0;j<24;j++){
        int s=0;
        for(int k=0;k<17;k++)s+=x[k]*p->hidden[j][k];
        h[j]=s>0?(s+64)/128:0;
    }
    h[24]=200;
    int best=0,score=0;
    for(int i=0;i<9;i++){
        int s=0;
        for(int j=0;j<25;j++)s+=h[j]*p->value[i][j];
        if(!i||s>score){best=i;score=s;}
    }
    return best;
}
