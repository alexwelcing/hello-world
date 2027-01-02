// Geometric audit of direct farm legs, isolated from the running world.
#include "trail.h"
#include "survey.h"
#include <math.h>
#include <stdio.h>
#include <stdlib.h>

enum { FIRST = 1, LAST = 1000, STEPS = 65536 };
typedef struct { int county; double metres; } Reading;
static int compare(const void *a,const void *b){
    double d=((const Reading *)a)->metres-((const Reading *)b)->metres;
    return (d>0)-(d<0);
}
static void stats(const char *label,Reading *v,int n){
    qsort(v,n,sizeof(*v),compare);
    int over2=0, over5=0, clear2=0, clear5=0;
    for(int i=0;i<n;i++){
        over2+=v[i].metres>2;
        over5+=v[i].metres>5;
        clear2+=v[i].metres>2.01;
        clear5+=v[i].metres>5.01;
    }
    printf("%s metres p50 %.3f p95 %.3f max %.3f at %d.4  >2m %d >5m %d\n",
        label,v[(n-1)/2].metres,v[(95*n-1)/100].metres,
        v[n-1].metres,v[n-1].county,over2,over5);
    printf("With 1 cm margin >2.01m %d >5.01m %d\n",clear2,clear5);
}

int main(void){
    Reading mid[LAST-FIRST+1], near[LAST-FIRST+1];
    int n=0, missing=0, layby=0, failed=0;
    double largest=0;
    garden_init(42,0);
    for(int c=FIRST;c<=LAST;c++){
        FarmWalk w={.site=DYNAMIC};
        struct Trail *p=&w.path;
        if(!trail_address(garden_farm(c,4),&p->i,&p->j)||!trail_route(&w)){
            missing++;continue;
        }
        if(!survey(p->to_i,p->to_j,NULL,NULL)){layby++;continue;}
        int i=p->i,j=p->j,x,z;
        if(j<=p->to_j)return 2; // atlas.c uses the greater j as origin.
        trail_anchor(&w,1,2,&x,&z);
        for(int tick=0;!trail_motor(&w);tick++)if(tick>=100000)return 3;
        p->phase=RETURNING;
        if(!trail_route(&w)){failed++;continue;}
        if(p->to_i!=i||p->to_j!=j)return 4;
        double best=INFINITY, middle=0;
        int lastX=0,lastZ=0,index=0,bx=0,bz=0;
        for(int k=0;k<=STEPS;k++){
            int u,v;
            trail_anchor(&w,k,STEPS,&u,&v);
            u+=(p->i-i)*32000;
            v+=(p->j-j)*32000;
            if(k)largest=fmax(largest,hypot(u-lastX,v-lastZ));
            lastX=u;lastZ=v;
            double d=hypot(u-x,v-z)*.001;
            if(k==STEPS/2)middle=d;
            if(d<best){best=d;index=k;bx=u;bz=v;}
        }
        mid[n]=(Reading){c,middle};
        near[n++]=(Reading){c,best};
        if(c==921)printf("921.4 (%d,%d) -> (%d,%d) midpoint (%d,%d) mm, reverse midpoint gap %.3f m, nearest (%d,%d) mm at %d/%d gap %.3f m\n",
            i,j,p->i,p->j,x,z,middle,bx,bz,index,STEPS,best);
    }
    printf("Counties %d..%d paired %d no outbound %d lay-by %d no return %d largest sample chord %.1f mm\n",
        FIRST,LAST,n,missing,layby,failed,largest);
    if(!n)return 5;
    stats("midpoint",mid,n);
    stats("nearest",near,n);
    return 0;
}
