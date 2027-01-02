// Planning plate only. Print the terrain, surveyed marks and trail in a
// 30 m square beside the first outgoing leg at County 921, Farm 4.
#include "../../engine/trail.h"
#include "../../engine/survey.h"
#include <math.h>
#include <stdio.h>

static double ox,oz;
static int marks;
static void mark(double x,double z,double yaw,double width,double depth) {
    double r=hypot(width,depth)*.5;
    x-=ox; z-=oz;
    if(x+r<0 || x-r>30 || z+r<0 || z-r>30)return;
    printf("%s[%.3f,%.3f,%.3f,%.3f,%.3f]",marks++?",":"",x,z,yaw,width,depth);
}
int main(void) {
    FarmWalk w={0};
    if(!trail_address(garden_farm(921,4),&w.path.i,&w.path.j) || !trail_route(&w))return 1;
    int i=w.path.i,j=w.path.j;
    ox=32.*i+13; oz=32.*j-120;
    printf("{\"leg\":[%d,%d,%d,%d],\"metresLeft\":%d,\"origin\":[%.0f,%.0f],\n",
           i,j,w.path.to_i,w.path.to_j,trail_left(&w),ox,oz);
    printf("\"marks\":[");
    for(int a=i-1;a<=i+3;a++)for(int b=j-5;b<=j-1;b++)survey(a,b,NULL,mark);
    printf("],\n\"anchors\":[");
    for(int k=1;k<=6;k++) {
        if(k==4)continue; // atlas.c seeds only five of the six sevenths
        int x,z;
        trail_anchor(&w,k,7,&x,&z);
        printf("%s[%.3f,%.3f]",k==1?"":",",x*.001-13,z*.001+120);
    }
    printf("],\n\"trail\":[");
    int count=0;
    for(int k=0;k<=100;k++){
        int x,z;
        trail_anchor(&w,k,100,&x,&z);
        if(z>=-123000 && z<=-87000)
            printf("%s[%.3f,%.3f]",count++?",":"",x*.001-13,z*.001+120);
    }
    printf("],\n\"cm\":[");
    for(int z=0;z<=30;z++){
        printf("%s\n[",z?",":"");
        for(int x=0;x<=30;x++)printf("%s%d",x?",":"",(int)floor(100*terrain(ox+x,oz+z)+.5));
        printf("]");
    }
    puts("]}");
    return count ? 0 : 2;
}
