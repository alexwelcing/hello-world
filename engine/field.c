// A reduced, causal soil column for a 40 × 25 survey. The day is an
// artistic time compression. These coefficients are game units, not a
// fitted atmospheric model. Pre-day-one draws supply the warm start.
#include "internal.h"
#include "field.h"

static int clamp(int x,int hi){return x<0?0:x>hi?hi:x;}
Soil field_soil(int index,int day){
    // A shallow pulse can settle loose dust well before roots recover.
    // Rebuild a bounded twelve-day window from the same sky used by trade.
    const int loss[]={43,72,96,18};
    int root=550,skin=260,damage=200;
    int capacity=210+(int)(garden_draw(3274,index)%91);
    for(int k=11;k>=0;k--){
        int sky=county_sky(index,day-k);
        int rain=sky==3?690:0;
        skin=clamp(skin+rain,1000);
        int soak=clamp(skin-110,capacity);
        root=clamp(root+soak-loss[sky],1000);
        skin=clamp(skin-soak-3*loss[sky],1000);
        int unmet=clamp(510-root,500)*2;
        damage=(damage*3+unmet)/4;
    }
    // Lift is a potential source. A windy sky can still bring dust from
    // elsewhere even when this soil is protected or just received rain.
    int sky=county_sky(index,day);
    int forcing=sky==2?1000:sky==1?520:0;
    int bare=200+damage*4/5;
    int lift=forcing*(1000-skin)/1000*bare/1000;
    return (Soil){root,damage,lift};
}

int straw_lots(int index,int day,int i,int j){
    // Each of the two strips ripens every other dawn. Straw goes to the
    // fiber stock. Never convert a harvested stalk into a fresh fruit.
    Soil s=field_soil(index,day);
    int margin=(int)(seeded_draw(0x7511u,(unsigned)i,(unsigned)j)%141)-70;
    return (s.stress<760+margin)+(s.stress<260+margin);
}
