#include "api.h"
#include "survey.h"
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <time.h>

static void fail(int c,int n){
    fprintf(stderr,"Census mismatch at county %d farm %d\n",c,n);
    exit(1);
}
int main(int argc,char **argv){
    const int full=argc==2&&!strcmp(argv[1],"--all");
    const int work=argc==2&&!strcmp(argv[1],"--work");
    const int index=work||(argc==2&&!strcmp(argv[1],"--index"));
    if(!full&&!index&&argc!=1)return 2;
    if(garden_farm(0,1)||garden_farm(1001,1)||garden_farm(1,0)||garden_farm(1,4097))fail(0,0);
    uint32_t sum=2166136261u;
    int count=0;
    clock_t start=clock();
    for(int c=1;c<=1000;c++){
        // Counties occupy disjoint ranges. Check every address inside its
        // range and reject duplicates, including duplicates across pages.
        static unsigned char seen[768*768/8];
        memset(seen,0,sizeof seen);
        int first=work?2:(index||full)?1:1+((c*683)%4096);
        for(int n=first;n<=(full?4096:first);n++){
            int a=garden_farm(c,n),i=((a>>15)&32767)-16384,j=(a&32767)-16384;
            int u=i-((c-1)%40-20)*768,v=j-((c-1)/40-12)*768;
            if(!a||(unsigned)u>=768||(unsigned)v>=768||!survey(i,j,NULL,NULL))fail(c,n);
            int k=u+768*v,mask=1<<(k%8);
            if(seen[k/8]&mask)fail(c,n);
            seen[k/8]|=mask;
            if(index)printf("%d %d %d\n",c,i,j);
            sum=(sum^(uint32_t)a)*16777619u;
            count++;
        }
        if(full&&c%100==0)fprintf(stderr,"Checked %d counties in %.2f CPU seconds\n",c,(clock()-start)/(double)CLOCKS_PER_SEC);
    }
    if(!index)printf("PASS native census, 1000 counties, %d distinct surveyed homes, %08x in %.2f CPU seconds\n",count,sum,(clock()-start)/(double)CLOCKS_PER_SEC);
    return 0;
}
