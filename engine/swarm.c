// The camp lives entirely in the 30 m survey frame. The terrain renderer,
// frustum and browser clock have no bearing on contacts or decisions.
#include "yard.h"
#include <stdint.h>

enum { EDGE=30000, OBSTACLES=6, CORNERS=OBSTACLES*4, FAR=1000000 };
typedef struct { int x,z; } Point;
typedef struct { int l,t,r,b; } Box;
// The last box is the conservative trunk envelope, not its canopy.
static const Box solid[OBSTACLES]={
    {12600,9000,12900,15000},{12600,18300,12900,21500},
    {14000,6000,18000,9000},{21000,10000,26000,14000},
    {10150,17900,10350,19180},{11168,24070,12076,24978}
};
static int min(int a,int b){return a<b?a:b;}
static int max(int a,int b){return a>b?a:b;}
static int bound(int v,int lo,int hi){return min(hi,max(lo,v));}
static int square(int x){return x*x;}
static int dist2(int x,int z,int u,int v){return square(x-u)+square(z-v);}
// Inputs within the survey frame. Integer square root keeps both targets exact.
static int length(int x,int z){
    unsigned d=(unsigned)(square(x)+square(z)),n=0;
    for(unsigned b=32768;b;b>>=1)if((n+b)*(n+b)<=d)n+=b;
    return (int)n;
}
static Box expand(int index,int radius){
    Box s=solid[index];
    return (Box){s.l-radius,s.t-radius,s.r+radius,s.b+radius};
}
static int inside(Box s,int x,int z){return x>s.l&&x<s.r&&z>s.t&&z<s.b;}
int yard_clear(int x,int z,int radius){
    if(x<radius||z<radius||x>EDGE-radius||z>EDGE-radius)return 0;
    for(int k=0;k<OBSTACLES;k++)if(inside(expand(k,radius),x,z))return 0;
    return 1;
}
// Separating axes of the swept segment and each inflated obstacle. Touching
// an edge is legal. A dash cannot hit a victim on the far side of a fence.
static int line(int x,int z,int u,int v,int radius){
    int a=z-v,b=u-x;
    for(int k=0;k<OBSTACLES;k++){
        Box s=expand(k,radius);
        if(max(x,u)<=s.l||min(x,u)>=s.r||max(z,v)<=s.t||min(z,v)>=s.b)continue;
        int lo=a*((a<0?s.r:s.l)-x)+b*((b<0?s.b:s.t)-z);
        int hi=a*((a<0?s.l:s.r)-x)+b*((b<0?s.t:s.b)-z);
        if(lo<0&&hi>0)return 0;
    }
    return 1;
}

int yard_line(int x,int z,int u,int v){return line(x,z,u,v,0);}

// A tiny visibility graph for each body width. The crate changes which
// corners exist, especially between the tree and the southern slat fence.
// This cache contains only immutable geometry and can be dropped at load.
typedef struct { int radius,count; Point p[CORNERS]; int cost[CORNERS][CORNERS]; } Graph;
static Graph cache[5];
static Graph *graph(int r){
    Graph *g=&cache[r==370?0:r==1370?1:r==235?2:r==410?3:4];
    if(g->count&&g->radius==r)return g;
    g->count=0;g->radius=r;
    for(int k=0;k<OBSTACLES;k++){
        Box s=expand(k,r+36);
        for(int j=0;j<4;j++){
            Point p={j&1?s.r:s.l,j&2?s.b:s.t};
            if(yard_clear(p.x,p.z,r))g->p[g->count++]=p;
        }
    }
    for(int i=0;i<g->count;i++)for(int j=0;j<=i;j++){
        Point a=g->p[i],b=g->p[j];
        g->cost[i][j]=g->cost[j][i]=line(a.x,a.z,b.x,b.z,r)?length(a.x-b.x,a.z-b.z):FAR;
    }
    for(int k=0;k<g->count;k++)for(int i=0;i<g->count;i++)for(int j=0;j<g->count;j++)
        g->cost[i][j]=min(g->cost[i][j],g->cost[i][k]+g->cost[k][j]);
    return g;
}
// An item can fall against a wall where its centre is inaccessible to
// a wider body. Approach a clear point on the nearest accessible edge.
static Point clip(int x,int z,int r){
    x=bound(x,r,EDGE-r);z=bound(z,r,EDGE-r);
    Point dest={x,z};
    int best=FAR;
    for(int k=0;k<OBSTACLES;k++){
        Box s=expand(k,r);
        if(!inside(s,x,z))continue;
        Point p[4]={{s.l,z},{s.r,z},{x,s.t},{x,s.b}};
        for(int i=0;i<4;i++){
            int d=length(p[i].x-x,p[i].z-z);
            if(d<best&&yard_clear(p[i].x,p[i].z,r)){best=d;dest=p[i];}
        }
    }
    return dest;
}
static Point turn(int x,int z,int u,int v,int r){
    if(line(x,z,u,v,r))return (Point){u,v};
    Graph *g=graph(r);
    int tail[CORNERS];
    for(int i=0;i<g->count;i++){
        Point a=g->p[i];
        tail[i]=line(u,v,a.x,a.z,r)?length(a.x-u,a.z-v):FAR;
    }
    Point choice={x,z};
    int best=FAR;
    for(int i=0;i<g->count;i++){
        Point a=g->p[i];
        if((x==a.x&&z==a.z)||!line(x,z,a.x,a.z,r))continue;
        int start=length(x-a.x,z-a.z);
        for(int j=0;j<g->count;j++){
            int d=start+g->cost[i][j]+tail[j];
            if(d<best){choice=a;best=d;}
        }
    }
    return choice;
}
void yard_steer(int x,int z,int gx,int gz,int radius,int speed,int *dx,int *dz){
    Point dest=clip(gx,gz,radius);
    int clear=yard_clear(x,z,radius);
    if(!clear)dest=clip(x,z,radius);
    else dest=turn(x,z,dest.x,dest.z,radius);
    int a=dest.x-x,b=dest.z-z,d=length(a,b);
    *dx=d>speed?a*speed/d:a;
    *dz=d>speed?b*speed/d:b;
    // Integer rounding near a tangent can clip a corner by a millimetre.
    if(clear&&!line(x,z,x+*dx,z+*dz,radius)){
        if(*dx&&line(x,z,x+*dx,z,radius))*dz=0;
        else *dx=0;
    }
}

// Public poses. The lookout's wind-up and the attacking wind-up are
// distinct so a player can recognise which danger to interrupt.
enum { RESTING, MOVING, RINGING, WARNING, CHARGE, HAUL, REEL, FEED };
enum { LOOKOUT=2, BRACE, HAULER, FIRST, END=29, IRON_X=10250, IRON_Z=18550,
       FOOD_X=16000, FOOD_Z=23500, RUTS=6100, WINDUP=18, RING=28 };
static const Point mouths[3]={{8200,6800},{24000,5400},{24300,23500}};
static const Point posts[3]={{11550,16350},{15250,16080},{18900,10190}};
static const Point rim[8]={{-980,0},{-710,-710},{0,-980},{710,-710},
                            {980,0},{710,710},{0,980},{-710,710}};
static int radius(int i){return i<FIRST?410:235;}
static int pack(int i){return (i-FIRST)/8;}
static int role(int i){return (i-FIRST)%8;}
static Point offset(Point p,int slot,int reach){
    Point a=rim[slot%8];
    return (Point){p.x+a.x*reach/1000,p.z+a.z*reach/1000};
}
static Point post(int i){
    if(i<LOOKOUT||i>=END)return (Point){0};
    if(i<FIRST)return posts[i-LOOKOUT];
    return offset(mouths[pack(i)],role(i),1050+role(i)*148);
}
static int near(const YardBody *b,int x,int z,int r){
    return dist2(b->x,b->z,x,z)<=square(r);
}
static int closer(const Yard *y,int x,int z){
    return dist2(x,z,y->b[1].x,y->b[1].z)<dist2(x,z,y->b[0].x,y->b[0].z);
}
static void face(YardBody *b,int x,int z){
    int d=length(x,z);
    if(d){
        if(d*d<square(x)+square(z))++d;
        b->aimx=x*1000/d;b->aimz=z*1000/d;
    }
}
static void phase(YardBody *b,int state){
    if(state!=b->phase){b->age=0;b->phase=state;}
}
static void place(YardBody *b,int dx,int dz){
    b->x+=dx;b->z+=dz;
    b->vx=dx;b->vz=dz;
}
static int free_step(const YardBody *b,int r,int dx,int dz){
    int x=b->x+dx,z=b->z+dz;
    return yard_clear(x,z,r)&&line(b->x,b->z,x,z,r);
}
// Body lengths and shell variation follow resident-geometry and rattleback.
// Navigation deliberately has more clearance than these contact surfaces.
// A paw can pass over a low shell or beside a turned chest.
enum { UNIT=1024, MISS=UNIT+1 };
static int scale(int i){
    if(i<FIRST)return 1000;
    int k=i-FIRST;
    return (950+(k*7%13)*9)*(role(i)>=6?1180:role(i)<2?910:1000)/1000;
}
static int trunk(int i){
    if(i<LOOKOUT)return i?200:222;
    if(i<FIRST)return i==BRACE?364:i==HAULER?315:280;
    return 213*scale(i)/1000;
}
static Point heading(const Yard *y,int i){
    const YardBody *a=y->b+i;
    if(i>=LOOKOUT)return (Point){a->aimx,a->aimz};
    if(y->load==1)return (Point){0,i?-1000:1000};
    int x=a->aimx,z=a->aimz;
    if(a->phase==4){x=-x;z=-z;}
    int d=length(x,z);
    if(!d)return (Point){0,1000};
    return (Point){x*1000/d,z*1000/d};
}
// Time of first intersection with a disc along a short sweep in 1/1024
// of a tick. The projection is bounded before multiplying. Return the
// last whole fraction outside the disc, never a point beyond contact.
static int touch(int x,int z,int dx,int dz,int u,int v,int r){
    int a=u-x,b=v-z;
    if(max(a,-a)>r+max(dx,-dx)||max(b,-b)>r+max(dz,-dz))return MISS;
    int c=square(a)+square(b)-square(r);
    if(c<=0)return 0;
    int d=square(dx)+square(dz),p=a*dx+b*dz;
    if(p<=0||(p>=d&&c+d>2*p))return MISS;
    int64_t disc=(int64_t)p*p-(int64_t)d*c;
    if(disc<0)return MISS;
    int root=0;
    for(int bit=1<<23;bit;bit>>=1){
        int n=root+bit;
        if((int64_t)n*n<=disc)root=n;
    }
    return min(UNIT,(int)((int64_t)(p-root)*UNIT/d));
}
static int contact(const Yard *y,int i,int x,int z,int dx,int dz,int reach){
    const YardBody *a=y->b+i;
    int r=trunk(i);
    int first=touch(x,z,dx,dz,a->x,a->z,r+reach);
    if((i>=LOOKOUT&&i<FIRST)||first==0)return first;
    Point dir=heading(y,i);
    int step=i<LOOKOUT?(i?252:278):scale(i)*155/1000;
    int ux=dir.x*step/1000,uz=dir.z*step/1000;
    first=min(first,touch(x,z,dx,dz,a->x-ux,a->z-uz,r+reach));
    first=min(first,touch(x,z,dx,dz,a->x+ux,a->z+uz,r+reach));
    if(i>=FIRST){
        // Head shield short of the actual tusk tips.
        first=min(first,touch(x,z,dx,dz,a->x+2*ux,a->z+2*uz,145*scale(i)/1000+reach));
    }
    return first;
}
static int crate(const Yard *y,int x,int z,int dx,int dz,int r){
    if(y->load>=3)return MISS;
    // Four round corners joined by the actual slatted faces. The load
    // stays aligned to the local survey even when its carriers turn.
    int u=x-y->x,v=z-y->z,first=MISS;
    if((max(u,-u)<=412+r&&max(v,-v)<=550)||(max(u,-u)<=412&&max(v,-v)<=550+r))return 0;
    for(int s=-1;s<=1;s+=2){
        if(u*s>412+r&&dx*s<0&&u*s+dx*s<=412+r){
            int t=(u*s-412-r)*UNIT/(-dx*s);
            if(square(v+dz*t/UNIT)<=square(550))first=min(first,t);
        }
        if(v*s>550+r&&dz*s<0&&v*s+dz*s<=550+r){
            int t=(v*s-550-r)*UNIT/(-dz*s);
            if(square(u+dx*t/UNIT)<=square(412))first=min(first,t);
        }
        for(int q=-1;q<=1;q+=2)first=min(first,touch(u,v,dx,dz,412*s,550*q,r));
    }
    return first;
}
// Recoil stores the direction to the point of impact, independent of
// where the other animal goes during the following half second.
static void stagger(Yard *y,int j,int x,int z,int duration){
    YardBody *b=y->b+j;
    int dx=x-b->x,dz=z-b->z;
    face(b,dx,dz);
    b->hit=duration;b->cool=68;b->age=0;b->phase=REEL;
    if(j==HAULER){b->aux=0;if(y->load==2)y->load=0;}
}

static Point striker(void){return (Point){10071,18770};}
static void aim(YardBody *a,int x,int z){
    int d=length(x,z);
    if(d){a->aimx=bound(x*115/d,-115,115);a->aimz=bound(z*115/d,-115,115);}
}
void swarm_aim(Yard *y,int who){
    YardBody *a=y->b+who;
    Point p=striker();
    int chain=y->iron&&near(a,p.x,p.z,1150);
    if(!(chain&&y->goal==1)){
        int best=chain?dist2(a->x,a->z,p.x,p.z):square(2100);
        for(int i=LOOKOUT;i<END;i++){
            const YardBody *b=y->b+i;
            int d=dist2(a->x,a->z,b->x,b->z);
            if(b->hit||d>=best||!yard_line(a->x,a->z,b->x,b->z))continue;
            p=(Point){b->x,b->z};best=d;chain=0;
        }
        if(!chain&&best==square(2100)){
            if(a->aimx||a->aimz)return;
            p=(Point){y->x,y->z};
        }
    }
    // During a sweep aux marks a high stroke toward the hanging
    // striker. A low passing shell can move underneath that stroke.
    a->aux=chain;
    aim(a,p.x-a->x,p.z-a->z);
}
// Five committed claw samples, mirrored for the two lead paws. The
// display follows these same 30 degree steps. No turn after commitment.
static Point paw(const YardBody *a,int who,int step){
    static const Point arc[]={{-866,500},{-500,866},{0,1000},{500,866},{866,500}};
    int u=arc[step].x*(who?-1:1),v=arc[step].z;
    int r=who?738:818;
    int d=max(1,length(a->aimx,a->aimz));
    int x=(a->aimz*u+a->aimx*v)/d,z=(a->aimz*v-a->aimx*u)/d;
    return (Point){a->x+x*r/1000,a->z+z*r/1000};
}
int swarm_strike(Yard *y,int who,int dive){
    const YardBody *a=y->b+who;
    Point p={a->x,a->z},q=p,iron=striker();
    int r=who?565:630;
    if(!dive){
        int k=a->age-3;
        if(k<0||k>4||a->focus)return 0;
        p=paw(a,who,max(0,k-1));q=paw(a,who,k);
        r=117;
    }
    if(!dive&&(!yard_line(a->x,a->z,q.x,q.z)||!yard_line(p.x,p.z,q.x,q.z)))return 0;
    int dx=q.x-p.x,dz=q.z-p.z;
    int limit=dive?MISS:crate(y,p.x,p.z,dx,dz,r);
    int hit=-1,best=limit,mask=0;
    if(!dive&&a->aux&&y->iron&&yard_line(a->x,a->z,iron.x,iron.z)){
        int t=touch(p.x,p.z,dx,dz,iron.x,iron.z,r+95);
        if(t<best){best=t;hit=1;}
    }
    for(int j=LOOKOUT;j<END;j++){
        const YardBody *b=y->b+j;
        if((dive&&b->hit)||(!dive&&a->aux&&j>=FIRST))continue;
        if(!near(a,b->x,b->z,1700)||!yard_line(a->x,a->z,b->x,b->z))continue;
        if(crate(y,a->x,a->z,b->x-a->x,b->z-a->z,0)<=UNIT)continue;
        int t=contact(y,j,p.x,p.z,dx,dz,r);
        if(t>=best)continue;
        if(dive){stagger(y,j,a->x,a->z,35);mask|=1;}
        else {hit=j;best=t;}
    }
    if(hit==1)mask|=2;
    if(hit>=LOOKOUT){
        // A body in recovery still catches the paw. Consume the stroke
        // without refreshing its stun or awarding another contact.
        if(y->b[hit].hit)return 4;
        stagger(y,hit,a->x,a->z,24);mask|=1;
    }
    return mask;
}

void swarm_init(Yard *y){
    for(int i=LOOKOUT;i<END;i++){
        Point p=post(i);
        YardBody *b=y->b+i;
        *b=(YardBody){.x=p.x,.z=p.z};
        face(b,IRON_X-p.x,IRON_Z-p.z);
    }
}

// Separate proposals use pre-move positions. A packed gate pushes its
// rear ranks outward. Fixed IDs disambiguate exact overlap after a dash.
static Point separate(const Yard *y,int i){
    const YardBody *b=&y->b[i];
    int x=0,z=0;
    for(int j=0;j<END;j++){
        if(j==i)continue;
        const YardBody *other=y->b+j;
        int dx=b->x-other->x,dz=b->z-other->z;
        int width=radius(i)+radius(j)+140;
        if(square(dx)+square(dz)>=square(width))continue;
        if(!dx&&!dz)dx=i<j?-1:1;
        int d=length(dx,dz),f=(width-d)/4;
        x+=dx*f/d;z+=dz*f/d;
    }
    return (Point){bound(x,-58,58),bound(z,-58,58)};
}
static void go(YardBody *b,int i,Point target,int speed,Point push){
    int dx,dz,r=radius(i);
    yard_steer(b->x,b->z,target.x,target.z,r,speed,&dx,&dz);
    if(free_step(b,r,dx+push.x,dz+push.z)){
        dx+=push.x;dz+=push.z;
    }
    if(i>=FIRST&&b->x+dx<RUTS)dx=b->x<RUTS?min(speed,RUTS-b->x):RUTS-b->x;
    if(square(dx)+square(dz)<25||!free_step(b,r,dx,dz))dx=dz=0;
    place(b,dx,dz);
    phase(b,dx||dz?MOVING:RESTING);
    face(b,dx,dz);
}

// The chain must still be attached at the end of the stroke. Reaching
// and winding it up take time even if a trespass is immediately obvious.
static void watch(Yard *y,Point push){
    YardBody *b=&y->b[LOOKOUT];
    int visible=0;
    for(int k=0;k<2;k++){
        YardBody *a=y->b+k;
        if(a->x>RUTS&&near(a,b->x,b->z,5100)&&line(a->x,a->z,b->x,b->z,0))visible=1;
    }
    if(y->iron&&!y->alarm&&(visible||y->load==1||b->phase==RINGING)){
        if(near(b,IRON_X,IRON_Z,760)){
            phase(b,RINGING);
            face(b,IRON_X-b->x,IRON_Z-b->z);
            if(b->age>=RING){
                y->alarm=1;
                phase(b,RESTING);
            }
        }else go(b,LOOKOUT,(Point){10800,18250},92,push);
    }else{
        Point p=post(LOOKOUT);
        if(!y->iron||y->alarm)p=(Point){15400,10800};
        go(b,LOOKOUT,p,85,push);
    }
}

// Work accumulates only while the hauler is close enough to lash the
// load. Merely walking past never starts this contested shipment.
static void haul(Yard *y,Point push){
    YardBody *b=&y->b[HAULER];
    if(y->load==2){
        int dx,dz;
        yard_steer(y->x,y->z,16100,10500,1370,54,&dx,&dz);
        y->x+=dx;y->z+=dz;
        // The worker pulls with the strap on the south end.
        go(b,HAULER,(Point){y->x,y->z+1000},102,(Point){0});
        phase(b,HAUL);
        face(b,dx,dz);
        if(dist2(y->x,y->z,16100,10500)<square(100))y->load=4;
        return;
    }
    if(y->load==0&&(y->alarm||b->aux||near(&y->b[0],y->x,y->z,6900)||near(&y->b[1],y->x,y->z,6900))){
        go(b,HAULER,(Point){y->x,y->z+1000},96,push);
        if(near(b,y->x,y->z,1360)&&line(b->x,b->z,y->x,y->z,0)){
            face(b,y->x-b->x,y->z-b->z);
            if(++b->aux>=152){
                b->aux=0;y->load=2;
                phase(b,HAUL);
            }
        }
    }else{
        b->aux=0;
        Point p=y->load==1?(Point){y->x+1800,y->z}:post(HAULER);
        go(b,HAULER,p,74,push);
    }
}

static void recover(YardBody *b){
    phase(b,REEL);
    b->cool=68;
}
// Commit aim for the last six ticks of the warning and for the whole
// charge. A dodged ram can bowl over a collector standing behind its mark.
static void attack(Yard *y,int i){
    YardBody *b=&y->b[i];
    YardBody *victim=&y->b[b->focus];
    if(b->phase==WARNING){
        if(b->age<12)face(b,victim->x-b->x,victim->z-b->z);
        if(b->age<WINDUP)return;
        phase(b,CHARGE);
    }
    int speed=i==BRACE?282:role(i)>=6?390:317;
    int dx=b->aimx*speed/1000,dz=b->aimz*speed/1000;
    if(b->age>=11||!free_step(b,radius(i),dx,dz)){
        recover(b);return;
    }
    int r=i==BRACE?216:scale(i)*118/1000;
    int front=i==BRACE?255:scale(i)*(role(i)>=6?355:420)/1000;
    int x=b->x+b->aimx*front/1000,z=b->z+b->aimz*front/1000;
    int first=crate(y,x,z,dx,dz,r),victimId=-1;
    int high=i==BRACE?920:scale(i)*362/1000;
    for(int j=0;j<END;j++){
        if(j==i)continue;
        YardBody *a=&y->b[j];
        if(a->y>high||!near(b,a->x,a->z,1850))continue;
        // A ram already beside another body cannot strike it in the back
        // on departure. A cooldown stops damage but the body stays solid.
        if((a->x-b->x)*dx+(a->z-b->z)*dz<=0)continue;
        if(!yard_line(b->x,b->z,a->x,a->z))continue;
        int t=contact(y,j,x,z,dx,dz,r);
        if(t<first){first=t;victimId=j;}
    }
    if(first==MISS){place(b,dx,dz);return;}
    place(b,dx*first/UNIT,dz*first/UNIT);
    if(victimId>=0){
        YardBody *a=y->b+victimId;
        if(victimId<LOOKOUT){
            if(!a->cool)yard_hit(y,victimId,i);
        }else if(!a->hit){
            int ally=(victimId<FIRST)==(i<FIRST);
            stagger(y,victimId,b->x,b->z,ally?7:22);
        }
    }
    recover(b);
}

static Point sniff(int i,int tick,int spread){
    if(i<FIRST||i>=END)return post(i);
    Point p=post(i);
    int slot=(tick+i*11)%12;
    return slot<4?offset(p,slot+role(i),spread):p;
}

// Roadside observation never admits a new attacker, latches a load or
// emits a signal. Each worker paces a different side of the yard. Members
// of a brood leave the rim for short, staggered foraging excursions.
void swarm_watch(Yard *y){
    static const int reach[3]={350,850,790};
    Point push[END];
    for(int i=LOOKOUT;i<END;i++)push[i]=separate(y,i);
    for(int i=LOOKOUT;i<END;i++){
        YardBody *b=&y->b[i];
        if(b->age<900)++b->age;
        if(b->cool)--b->cool;
        if(b->hit)--b->hit;
        b->aux=0;
        if(i==HAULER&&y->load==2){
            b->vx=b->vz=0;
            phase(b,HAUL);
        }else if(i<FIRST){
            int turn=(y->time+21*i)/(41+i*2);
            Point p=offset(post(i),turn*3+i,reach[i-LOOKOUT]);
            go(b,i,p,30+i*3,push[i]);
        }else{
            int tick=(y->time+13*i)/25;
            go(b,i,sniff(i,tick,780),43+role(i)*2,push[i]);
        }
    }
}

// A brood responds after the iron pulse has reached its own run. Weak
// floor noise from the dragged load reaches the west burrows only. The
// fixture's easterly scent plume splits the two downhill broods from it.
static void forage(Yard *y,int i,Point push){
    YardBody *b=y->b+i;
    int group=pack(i),job=role(i);
    Point home=mouths[group];
    int arrival=length(home.x-IRON_X,home.z-IRON_Z)/510+job;
    int signal=y->alarm>arrival&&y->alarm<=arrival+170;
    int intruder=near(&y->b[0],home.x,home.z,3200)||near(&y->b[1],home.x,home.z,3200);
    int scrape=!group&&y->load==1&&y->x<14500&&y->z<18000;
    if(signal||intruder||scrape)b->aux=140;
    else if(b->aux)--b->aux;
    if(y->lure&&home.x>FOOD_X){
        Point p=offset((Point){FOOD_X,FOOD_Z},job,group==1?910:1610);
        go(b,i,p,100+job*6,push);
        if(near(b,p.x,p.z,240)){
            phase(b,FEED);
            face(b,FOOD_X-b->x,FOOD_Z-b->z);
        }
        return;
    }
    if(!b->aux){
        // Unalarmed families nose about their home rim in staggered shifts.
        go(b,i,sniff(i,y->time/48,340),31,push);
        return;
    }
    YardBody *target=&y->b[closer(y,b->x,b->z)];
    Point p={12750,16650};
    int reach=1080+group*720;
    if(job<2){
        // Listeners hang back at the opening rather than joining every run.
        reach=2500+group*780;
    }else if(target->x>RUTS&&(near(b,target->x,target->z,4900)||y->load==1)){
        p=(Point){target->x,target->z};
        reach=(job>=6?1680:880)+group*270;
    }
    go(b,i,offset(p,(job+group*3)%8,reach),93+job*6,push);
}

// A single commitment across both sides, awarded to a body that can
// actually reach a victim. Stable iteration order settles exact ties.
static void threaten(Yard *y){
    int score=FAR,winner=0,focus=0;
    for(int i=BRACE;i<END;i++){
        YardBody *b=&y->b[i];
        if(i==HAULER||b->hit||b->cool||b->phase>MOVING)continue;
        if(i==BRACE){
            if(!y->alarm&&y->load!=1)continue;
        }else if(!b->aux||role(i)<2||(y->lure&&pack(i)))continue;
        int reach=i==BRACE?2850:role(i)>=6?3830:2950;
        for(int j=0;j<2;j++){
            YardBody *a=&y->b[j];
            if(a->x<RUTS||a->cool||a->y>(i==BRACE?920:scale(i)*362/1000)||!near(b,a->x,a->z,reach))continue;
            int dx=a->x-b->x,dz=a->z-b->z;
            if((!dx&&!dz)||!line(b->x,b->z,a->x,a->z,radius(i)))continue;
            int d=length(dx,dz);
            if(d<score){winner=i;focus=j;score=d;}
        }
    }
    if(winner){
        YardBody *b=&y->b[winner],*a=&y->b[focus];
        b->focus=focus;
        face(b,a->x-b->x,a->z-b->z);
        phase(b,WARNING);
    }
}

// A moving crate and the two grip sockets form one long capsule.
// Yield to its leading edge, including a body still in recovery.
// Charges resolve at the actual contact before separation.
static void yield_load(Yard *y,int i){
    YardBody *b=y->b+i;
    if(b->phase==CHARGE)return;
    int x=b->x-y->x,z=b->z-bound(b->z,y->z-950,y->z+950);
    int width=465+radius(i);
    if(square(x)+square(z)>=square(width))return;
    if(!x&&!z)x=i&1?1:-1;
    int d=length(x,z),move=min(width-d,210);
    int dx=bound(x*move/d,-400-b->vx,400-b->vx);
    int dz=bound(z*move/d,-400-b->vz,400-b->vz);
    if(free_step(b,radius(i),dx,dz)){
        b->x+=dx;b->z+=dz;
        b->vx+=dx;b->vz+=dz;
    }
}

// Resolve actual body contact separately from the long-range steering
// preferences. A fixed number of projected corrections keeps the same
// answer in native and Wasm. A wall absorbs the blocked part of an impulse.
static int shift(YardBody *a,int i,int x,int z){
    int cap=i<LOOKOUT?250:400,r=i<LOOKOUT?370:radius(i);
    x=bound(x,-cap-a->vx,cap-a->vx);
    z=bound(z,-cap-a->vz,cap-a->vz);
    if(!free_step(a,r,x,z)){
        if(x&&free_step(a,r,x,0))z=0;
        else if(z&&free_step(a,r,0,z))x=0;
        else return 0;
    }
    a->x+=x;a->z+=z;a->vx+=x;a->vz+=z;
    return 1;
}
static void block(Yard *y,int i,int j){
    YardBody *a=y->b+i,*b=y->b+j;
    int x=b->x-a->x,z=b->z-a->z;
    if(square(x)+square(z)>square(1170))return;
    if(a->y-b->y>(j<FIRST?950:410*scale(j)/1000)||b->y-a->y>950)return;
    if(!x&&!z)x=1;
    int d=length(x,z);
    int width=trunk(i)+trunk(j);
    // Project each long body onto the separating normal. Tail, ears and
    // horns are flexible. Shoulders and hips carry the contact force.
    for(int k=0;k<2;k++){
        int n=k?j:i;
        if(n>=LOOKOUT&&n<FIRST)continue;
        Point f=heading(y,n);
        int along=(x*f.x+z*f.z)/d;
        int extra=n<LOOKOUT?(n?220:255):scale(n)*148/1000;
        width+=extra*max(along,-along)/1000;
    }
    if(d>=width||!yard_line(a->x,a->z,b->x,b->z))return;
    int step=min(145,width-d+1);
    // A carried load or a committed attack keeps its line. On foot,
    // walkers shoulder past lighter animals and yield to one another.
    int hold=i<LOOKOUT&&(y->load==1||y->state==3);
    int move=hold||(a->phase==CHARGE&&i>=LOOKOUT)?0:
             j>=LOOKOUT&&b->phase==CHARGE?step:
             i<LOOKOUT&&j>=LOOKOUT?step/6:step/2;
    if(move&&!shift(a,i,-x*move/d,-z*move/d))move=0;
    if(move<step&&!shift(b,j,x*(step-move)/d,z*(step-move)/d)&&!hold)
        shift(a,i,-x*(step-move)/d,-z*(step-move)/d);
}
static void solid_load(Yard *y,int i){
    YardBody *b=y->b+i;
    if(y->load>=3||(y->load==1&&i<LOOKOUT)||b->y>=(y->load?905:560))return;
    int x=b->x-y->x,z=b->z-y->z;
    int u=x-bound(x,-412,412),v=z-bound(z,-550,550);
    int width=trunk(i);
    if(square(u)+square(v)>=square(width))return;
    if(!u&&!v){
        if(412-max(x,-x)<550-max(z,-z))u=x<0?-1:1;
        else v=z<0?-1:1;
    }
    int d=length(u,v),step=min(145,width-d+1);
    shift(b,i,u*step/d,v*step/d);
}
static void contacts(Yard *y){
    for(int pass=0;pass<2;pass++){
        for(int i=0;i<END;i++)for(int j=i+1;j<END;j++)block(y,i,j);
        for(int i=0;i<END;i++)solid_load(y,i);
    }
}

void swarm_step(Yard *y){
    Point push[END];
    int committed=0;
    for(int i=LOOKOUT;i<END;i++)push[i]=separate(y,i);
    for(int i=LOOKOUT;i<END;i++){
        YardBody *b=&y->b[i];
        if(b->age<900)++b->age;
        if(b->cool)--b->cool;
        b->vx=b->vz=0;
        if(b->hit){
            if(i==HAULER&&y->load==2)y->load=0;
            if(i==HAULER)b->aux=0;
            int force=max(0,8-b->age)*(i<FIRST?14:22);
            if(force)shift(b,i,-b->aimx*force/1000,-b->aimz*force/1000);
            --b->hit;
            recover(b);
        }else if(y->state!=2||y->load>=3){
            if(i==HAULER&&y->load==2)haul(y,push[i]);
            else go(b,i,post(i),81,push[i]);
        }else if(b->phase==WARNING||b->phase==CHARGE){
            committed=1;
            attack(y,i);
        }else if(b->phase==REEL&&b->age<15){
            // A blocked or missed charge arrests and rocks back.
            int force=max(0,5-b->age)*17;
            if(force)shift(b,i,-b->aimx*force/1000,-b->aimz*force/1000);
        }else if(i==LOOKOUT)watch(y,push[i]);
        else if(i==HAULER)haul(y,push[i]);
        else if(i==BRACE){
            Point p=post(i);
            // Brace defends the opening. An intact second route around the
            // southern fence has value precisely because the post stays here.
            if(y->load==1)p=(Point){bound(y->x-1200,12100,15300),bound(y->z+750,15500,17700)};
            else if(y->alarm)p=(Point){13500,16500};
            go(b,i,p,85,push[i]);
        }else forage(y,i,push[i]);
    }
    if(y->load==1)for(int i=LOOKOUT;i<END;i++)yield_load(y,i);
    contacts(y);
    if(!committed&&y->state==2&&y->load<3)threaten(y);
}

int swarm_valid(const Yard *y){
    int committed=0;
    for(int i=LOOKOUT;i<END;i++){
        const YardBody *b=&y->b[i];
        if((unsigned)b->x>EDGE||(unsigned)b->z>EDGE||!yard_clear(b->x,b->z,radius(i))||
           b->vx< -400||b->vx>400||b->vz< -400||b->vz>400||
           (unsigned)b->phase>FEED||(unsigned)b->age>900||(unsigned)b->aux>151||b->y||
           (unsigned)b->hit>40||(unsigned)b->cool>68||
           b->aimx< -1000||b->aimx>1000||b->aimz< -1000||b->aimz>1000||
           (unsigned)b->focus>1)return 0;
        if(b->phase==RINGING&&(i!=LOOKOUT||b->age>=RING))return 0;
        if(b->phase==HAUL&&i!=HAULER)return 0;
        if(b->phase==FEED&&i<FIRST)return 0;
        if(b->phase==WARNING||b->phase==CHARGE){
            if(++committed>1||(i<FIRST&&i!=BRACE)||(!b->aimx&&!b->aimz)||
               b->age>=(b->phase==WARNING?WINDUP:11))return 0;
        }
    }
    return 1;
}
