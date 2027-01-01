// Test probe for tests/survey-match.mjs. One record per integer address.
// Keep full-precision geometry until the caller compares survey marks.
#include "survey.h"
#include "plots.h"
#include <math.h>
#include <stdio.h>
#include <string.h>

static void mark(double x,double z,double yaw,double width,double depth) {
    printf(" %.17g %.17g %.17g %.17g %.17g",x,z,yaw,width,depth);
}
int main(void) {
    const int legacy[3][2]={{3,11},{-3,-5},{-9,-1}};
    int i,j;
    while (scanf("%d%d",&i,&j)==2) {
        if (i< -8000000 || i>8000000 || j< -8000000 || j>8000000) return 1;
        int net=(int)floor(i*32./228+.5);
        double z=j*32.+.375,width;
        double river=bank_x(net,z,&width);
        Lot lot;
        int found=survey(i,j,&lot,NULL);
        printf("%d %d %.17g %.17g %.17g %.17g %d",i,j,river,width,
               road_x(net,-1,z),road_x(net,1,z),found);
        if (found) {
            mark(lot.x,lot.z,lot.yaw,lot.size,terrain(lot.x,lot.z));
            int bars[10][4];
            plan_rooms(i,j,bars);
            for (int n=0;n<3;n++) {
                if (legacy[n][0]==i && legacy[n][1]==j && memcmp(bars,plots[n],sizeof bars)) {
                    fprintf(stderr,"Survey disagrees with saved farm %d\n",n+1);
                    return 1;
                }
            }
            for (int n=0;n<10;n++) for (int k=0;k<4;k++) printf(" %d",bars[n][k]);
        }
        if (survey(i,j,NULL,mark)!=found) return 1;
        putchar('\n');
    }
    return feof(stdin)?0:1;
}
