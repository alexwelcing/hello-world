// Reconstructible cross-country routes. No pointer, route array, map or
// floating-point position is part of a save. The addresses and both
// distances along the route are sufficient to resume in a new reactor.
#include "trail.h"
#include "survey.h"
#include <math.h>
#include <string.h>
#include <stdlib.h>

static const int first[3][2]={{3,11},{-3,-5},{-9,-1}};
int trail_home(int i,int j) {
    for (int k=0;k<3;k++) if (first[k][0]==i && first[k][1]==j) return k+1;
    return DYNAMIC;
}
int trail_address(int command,int *i,int *j) {
    if (command<0x40000000) return 0;
    *i=((command>>15)&32767)-16384; *j=(command&32767)-16384;
    return survey(*i,*j,NULL,NULL);
}
void trail_origin(FarmWalk *w) {
    if (w->site<DYNAMIC) {
        w->path.i=first[w->site-1][0]; w->path.j=first[w->site-1][1];
        int shift=3*(w->site-1);
        w->path.rooms=((w->memory[0]>>shift)&7)|(((w->memory[1]>>shift)&7)<<3);
    }
}
int trail_return(const struct Trail *p,int *i,int *j) {
    if (!p->previous) return 0;
    *i=p->i+((p->previous>>6)&63)-32;
    *j=p->j+(p->previous>>12)-32;
    return 1;
}

// A metre lattice in a floating origin. Reused for the next leg.
// The heap stores indices, with at most one entry per walkable node.
enum { MAX_W=208, MAX_H=480, N=MAX_W*MAX_H, MAX_POINTS=2048 };
typedef struct { int x,z,d; } Point;
static struct {
    int i,j,ni,nj,valid,count,sum;
    Point node[MAX_POINTS];
} route;
static int width,height,x0,z0,tx,tz,*heap,used;
static struct Node { int dist,score,slot,parent,altitude; } *cells;
static double ox,oz;
static int low(int a,int b){return a<b?a:b;}
static int high(int a,int b){return a>b?a:b;}
static int mm(double x){return (int)floor(1000*x+.5);}
static int whole(int x){return x<0?-((-x+500)/1000):(x+500)/1000;}
static int index_at(int x,int z){return (z-z0)*width+x-x0;}
static int east(int k){return x0+k%width;}
static int south(int k){return z0+k/width;}
static void block(double x,double z,double angle,double w,double d){
    double c=cos(angle),s=sin(angle);
    x-=ox; z-=oz;
    // Room for a body, rounding to the lattice and the smoothed line.
    w=w*.5+1.08;d=d*.5+1.08;
    int r=(int)(w+d+2);
    for(int b=high(z0,(int)z-r);b<=low(z0+height-1,(int)z+r);b++)
        for(int a=high(x0,(int)x-r);a<=low(x0+width-1,(int)x+r);a++)
            if(fabs((a-x)*c-(b-z)*s)<w && fabs((a-x)*s+(b-z)*c)<d)
                cells[index_at(a,b)].slot=-1;
}
static void map(void){
    memset(cells,0,sizeof(*cells)*width*height);
    int a0=(int)floor((ox+x0-16)/32),a1=(int)floor((ox+x0+width+16)/32);
    int b0=(int)floor((oz+z0-16)/32),b1=(int)floor((oz+z0+height+16)/32);
    for(int a=a0;a<=a1;a++)for(int b=b0;b<=b1;b++)survey(a,b,NULL,block);
    int west=(int)floor((ox+x0)/228+.5),eastmost=(int)floor((ox+x0+width)/228+.5);
    for(int net=west;net<=eastmost;net++){
        for(int z=z0;z<z0+height;z++){
            double r,x=bank_x(net,oz+z,&r)-ox;
            for (int a=high(x0,(int)floor(x-r-2));a<=low(x0+width-1,(int)ceil(x+r+2));a++)
                cells[index_at(a,z)].slot=-1;
        }
        for(int side=-1;side<=1;side+=2)for(int b=b0;b<=b1;b++){
            // Telephone poles are set at most 4 m from the station.
            double z=b*32.,x=road_x(net,side,z)+side*3.91;
            block(x,z,0,1.65,8.5);
        }
    }
}
static int before(int a,int b){
    return cells[a].score<cells[b].score || (cells[a].score==cells[b].score && a<b);
}
static void place(int s,int n){heap[s]=n;cells[n].slot=s;}
static void push(int n,int cost,int parent){
    int dx=abs(tx-east(n)),dz=abs(tz-south(n));
    cells[n].score=cost+10*high(dx,dz)+4*low(dx,dz);
    cells[n].dist=cost;cells[n].parent=parent;
    int s=cells[n].slot;
    if(!s)s=++used;
    while(s>1 && before(n,heap[s/2])){place(s,heap[s/2]);s/=2;}
    place(s,n);
}
static int pop(void){
    int n=heap[1],last=heap[used--],s=1;
    while(s*2<=used){
        int k=s*2;
        if(k<used && before(heap[k+1],heap[k]))++k;
        if(!before(heap[k],last))break;
        place(s,heap[k]);s=k;
    }
    if(used)place(s,last);
    cells[n].slot=-2;
    return n;
}
static int visible(int a,int b){
    int dx=east(b)-east(a),dz=south(b)-south(a);
    int count=2*high(abs(dx),abs(dz));
    for(int i=1;i<count;i++){
        int x=east(a)+(dx*i+(dx>0?1:-1)*count/2)/count;
        int z=south(a)+(dz*i+(dz>0?1:-1)*count/2)/count;
        if(cells[index_at(x,z)].slot==-1)return 0;
    }
    return 1;
}
static int append(Point p){
    if(route.count>=MAX_POINTS)return 0;
    if(route.count){
        Point q=route.node[route.count-1];
        int d=(int)(hypot(p.x-q.x,p.z-q.z)+.5);
        if(!d)return 1;
        route.sum+=d;
    }
    p.d=route.sum;
    route.node[route.count++]=p;
    return 1;
}
static Point yard(Lot site,int offset);
static int altitude(int node){
    int v=cells[node].altitude;
    if(!v)cells[node].altitude=v=1000+mm(terrain(ox+east(node),oz+south(node)));
    return v;
}
// Rounding a clear porch landing can put its nearest metre mark inside
// a cart's safety margin. Connect to the closest clear adjacent centre.
static int landing(Point p){
    int x=whole(p.x),z=whole(p.z),node=index_at(x,z);
    if(!cells[node].slot)return node;
    int best=-1,limit=1250*1250;
    for(int a=x-1;a<=x+1;a++)for(int b=z-1;b<=z+1;b++){
        int dx=a*1000-p.x,dz=b*1000-p.z,n=index_at(a,b);
        if(!cells[n].slot && dx*dx+dz*dz<limit){
            limit=dx*dx+dz*dz;
            best=n;
        }
    }
    return best;
}
static int pathfind(Point a,Point b){
    int sx=whole(a.x),sz=whole(a.z);
    tx=whole(b.x);tz=whole(b.z);
    x0=low(sx,tx)-24;z0=low(sz,tz)-22;
    width=abs(tx-sx)+49;height=abs(tz-sz)+45;
    if(width>MAX_W || height>MAX_H)return 0;
    map();
    // Reserve both approaches behind the foremost paw. A short path
    // around a house must not reverse through the following resident.
    Lot lot;
    int i=(int)(ox/32),j=(int)(oz/32);
    if(survey(i,j,&lot,NULL)){
        Point q=yard(lot,LEAD);
        block(ox+q.x*.001-2.25*sin(lot.yaw),oz+q.z*.001-2.25*cos(lot.yaw),lot.yaw,1.6,.3);
    }
    if(survey(route.ni,route.nj,&lot,NULL)){
        Point q=yard(lot,LEAD);
        block(ox+q.x*.001-2.25*sin(lot.yaw),oz+q.z*.001-2.25*cos(lot.yaw),lot.yaw,1.6,.3);
    }
    int start=landing(a),end=landing(b);
    if(start<0 || end<0)return 0;
    tx=east(end);tz=south(end);
    used=0;push(start,0,-1);
    while(used){
        int n=pop();
        if(n==end)break;
        int x=east(n),z=south(n);
        int rise=altitude(n);
        for(int dz=-1;dz<=1;dz++)for(int dx=-1;dx<=1;dx++){
            if((!dx&&!dz)||x+dx<=x0||x+dx>=x0+width-1||z+dz<=z0||z+dz>=z0+height-1)continue;
            int k=n+dx+width*dz;
            if(cells[k].slot<0)continue;
            if(dx && dz && (cells[n+dx].slot==-1 || cells[n+width*dz].slot==-1))continue;
            int cost=cells[n].dist+(dx&&dz?14:10);
            if(cells[k].slot && cells[k].dist<=cost)continue;
            int grade=abs(altitude(k)-rise);
            cost+=high(0,grade-(dx&&dz?355:250))/38;
            if(!cells[k].slot || cost<cells[k].dist)push(k,cost,n);
        }
    }
    if(cells[end].slot!=-2)return 0;
    int chain[MAX_POINTS],count=0;
    for(int n=end;n>=0;n=cells[n].parent){
        if(count==MAX_POINTS)return 0;
        chain[count++]=n;
    }
    if(!append(a))return 0;
    // Pull taut around obstructions, retaining the survey's grade choices.
    for(int k=count-1;k>0;){
        int next=k-1;
        while(next>0 && k-next<8 && visible(chain[k],chain[next-1]))--next;
        k=next;
        if(k && !append((Point){east(chain[k])*1000,south(chain[k])*1000,0}))return 0;
    }
    return append(b);
}
// Only the final route outlives a search. The survey callback block()
// uses this workspace synchronously. Reuse FTLC's fixed 8 MiB Wasm
// stack for the lattice, leaving room for the complete household atlas.
// On native targets keep using static storage for smaller thread stacks.
static int search(Point a,Point b){
    typedef struct { struct Node nodes[N]; int queue[N+1]; } Workspace;
#ifdef __wasm32__
    static_assert(sizeof(Workspace)+sizeof(Garden)<6*1024*1024);
    Workspace work;
#else
    static Workspace work;
#endif
    cells=work.nodes;heap=work.queue;
    int found=pathfind(a,b);
    cells=NULL;heap=NULL;
    return found;
}
static Point yard(Lot site,int offset){
    double v=site.size*(2.23+offset*.001);
    return (Point){mm(site.x-ox+sin(site.yaw)*v),mm(site.z-oz+cos(site.yaw)*v),0};
}
// A sparse stretch has a temporary waypoint on the dry county lane.
// It is derived from the station and never instantiated as a building.
static int locate(int i,int j,Lot *lot){
    if(survey(i,j,lot,NULL))return 1;
    int net=(int)floor(i*32./228+.5);
    double x=road_x(net,i*32.<net*228.?-1:1,j*32.);
    if((int)floor(x/32+.5)!=i)return 0;
    *lot=(Lot){x,j*32.,0,1};
    return 2;
}
static int build(int i,int j,int ni,int nj){
    if(route.valid && route.i==i && route.j==j && route.ni==ni && route.nj==nj)return 1;
    Lot from,to;
    int a=locate(i,j,&from),b=locate(ni,nj,&to);
    if(!a||!b)return 0;
    // No bridge on this stretch. Reject the opposite bank cheaply,
    // instead of exhausting an entire inaccessible floodplain.
    int left=(int)floor(fmin(from.x,to.x)/228+.5);
    int right=(int)floor(fmax(from.x,to.x)/228+.5);
    for(int n=left;n<=right;n++){
        double r;
        int side=from.x>bank_x(n,from.z,&r);
        if(side!=(to.x>bank_x(n,to.z,&r)))return 0;
    }
    route.valid=0;route.count=route.sum=0;
    route.ni=ni;route.nj=nj;
    ox=i*32.;oz=j*32.;
    if(!append(yard(from,a==1?REAR:-2230)))return 0;
    if(!search(yard(from,a==1?LEAD:-4380),yard(to,b==1?LEAD:-2230)))return 0;
    if(!append(yard(to,b==1?REAR:-4380)))return 0;
    route.i=i;route.j=j;route.ni=ni;route.nj=nj;
    route.valid=1;
    return 1;
}
static int select_next(struct Trail *p){
    int i=p->i,j=p->j;
    if(j< -CELL_LIMIT+12)return 0;
    // Look up to twelve rows ahead, never back toward a visited row.
    // Pick the nearest reachable address in the same drainage divide.
    for(int distance=1;distance<=160;distance++){
        for(int u=-4;u<=4;u++){
            int v=1;
            while(v<=12 && u*u+v*v<distance)++v;
            if(v>12 || u*u+v*v!=distance)continue;
            int a=i+u,b=j-v;
            if(abs(a)>CELL_LIMIT||!survey(a,b,NULL,NULL))continue;
            if(build(i,j,a,b)){p->to_i=a;p->to_j=b;return 1;}
        }
    }
    int net=(int)floor(i*32./228+.5);
    for(int v=6;v<=12;v++)for(int k=0;k<2;k++){
        int side=(i*32.<net*228.?-1:1)*(k?-1:1);
        int a=(int)floor(road_x(net,side,(j-v)*32.)/32+.5);
        if(abs(a)<=CELL_LIMIT && abs(a-i)<=4 && build(i,j,a,j-v)){p->to_i=a;p->to_j=j-v;return 1;}
    }
    return 0;
}
static Point sample(int d) {
    int l=0,r=route.count-1;
    if(d>=route.sum)return route.node[r];
    while(r-l>1){int m=(r+l)/2;if(route.node[m].d<=d)l=m;else r=m;}
    Point a=route.node[l],b=route.node[r];
    double f=(double)(d-a.d)/(b.d-a.d);
    return (Point){a.x+mm((b.x-a.x)*f*.001),a.z+mm((b.z-a.z)*f*.001),d};
}
static void set_position(Walker *p,int d){
    Point q=sample(d);
    p->vx=q.x-p->x;p->vz=q.z-p->z;p->x=q.x;p->z=q.z;p->tx=d;
}
int trail_route(FarmWalk *w){
    struct Trail *p=&w->path;
    if(p->phase==RETURNING){
        if(!trail_return(p,&p->to_i,&p->to_j) || !build(p->i,p->j,p->to_i,p->to_j))return 0;
        p->phase=STOP_NEXT;
    }else{
        if(!select_next(p))return 0;
        p->phase=TRAVELLING;
    }
    for(int i=0;i<2;i++){
        Walker *v=&w->agent[i];
        *v=(Walker){.goal=TREK};
        set_position(v,i?0:route.node[1].d);
        v->vx=v->vz=0;
    }
    return 1;
}
int trail_left(const FarmWalk *w) {
    const struct Trail *p=&w->path;
    if(!travelling(p->phase)||!build(p->i,p->j,p->to_i,p->to_j))return 0;
    return (route.node[route.count-2].d-w->agent[1].tx+999)/1000;
}
int trail_motor(FarmWalk *w){
    struct Trail *p=&w->path;
    if(!build(p->i,p->j,p->to_i,p->to_j))return 0;
    int lead=route.sum,lag=route.node[route.count-2].d;
    Walker *a=&w->agent[0],*b=&w->agent[1];
    // They have different cadences. The leader waits on long stretches
    // and the second walker closes the gap before a threshold.
    int gap=a->tx-b->tx;
    int speed=gap>4100?55:gap>3300?94:112;
    // Close to a loaded companion on an unobstructed straight. Reserve
    // enough route beyond the contact to reopen the gap before any turn.
    // A short chord relative to arc length means a bend or an obstacle.
    int offer=0;
    if(a->tx+4600<lag&&(spotting_distance(0)>gap||spotting_distance(1)>gap)){
        Point edge=sample(a->tx+4500);
        if(hypot(edge.x-b->x,edge.z-b->z)>=edge.d-b->tx-45){
            offer=1;
            speed=72;
        }
    }
    set_position(a,low(lead,a->tx+speed));
    // Leave turning room at the yard's sharp corners. As the leader
    // reaches the steps the follower can close up on the straight.
    int spacing=high(low(3000,lead-a->tx),low(1700,lead-lag));
    if(offer)spacing=1040;
    int limit=low(lag,a->tx-spacing);
    set_position(b,high(b->tx,low(limit,b->tx+(offer?112:gap>3500?101:92))));
    if(a->tx<lead || b->tx<lag)return 0;
    int i=p->to_i,j=p->to_j,oldi,oldj;
    int remembered=trail_return(p,&oldi,&oldj)&&i==oldi&&j==oldj ? p->previous&63 : 0;
    int rest=p->phase==STOP_NEXT;
    int farm=survey(i,j,NULL,NULL);
    p->previous=survey(p->i,p->j,NULL,NULL)?
        ((p->j-j+32)<<12)|((p->i-i+32)<<6)|p->rooms : 0;
    p->rooms=remembered;
    p->i=i;p->j=j;
    p->to_i=p->to_j=0;
    if(!farm){
        if(trail_route(w)){
            p->phase=rest?STOP_NEXT:TRAVELLING;
            return 1;
        }
        // At a survey limit a lay-by has no room plan to stop in.
        // End the excursion as a unit instead of saving a broken leg.
        walk_intent(END_WALK);
        return 1;
    }
    p->phase=rest?STAY:EXPLORE;
    ++p->legs;
    bond_journey(ON_TRAIL,p->legs%2);
    int id=trail_home(i,j);
    if(id<DYNAMIC){
        int shift=3*(id-1);
        p->rooms=((w->memory[0]>>shift)&7)|(((w->memory[1]>>shift)&7)<<3);
    }
    for(int n=0;n<2;n++)w->agent[n]=(Walker){.z=n?LEAD:REAR,.goal=INBOUND,.tz=-2430};
    return 1;
}
static int valid_memory(int i,int j,int bits){
    if(!bits)return 1;
    if(!survey(i,j,NULL,NULL))return 0;
    int bounds[10][4];
    plan_rooms(i,j,bounds);
    int mask=1 | (bounds[0][2]?2:0) | (bounds[1][2]?4:0);
    for(int k=0;k<2;k++){
        int seen=(bits>>(k*3))&7;
        if(seen && (!(seen&1) || (seen&~mask)))return 0;
    }
    return 1;
}
int trail_valid(const FarmWalk *w){
    const struct Trail *p=&w->path;
    if(!p->phase)return !p->i&&!p->j&&!p->to_i&&!p->to_j&&!p->legs&&!p->rooms&&!p->previous && w->site!=DYNAMIC;
    if(w->site!=DYNAMIC || p->phase<1 || p->phase>RETURNING || p->legs<0 || p->legs>w->age ||
       p->rooms<0 || p->rooms>63 || p->previous<0 || p->previous>=262144)return 0;
    const int v[4]={p->i,p->j,p->to_i,p->to_j};
    for(int k=0;k<4;k++)if(v[k]<-CELL_LIMIT || v[k]>CELL_LIMIT)return 0;
    int ai,aj;
    if(!valid_memory(p->i,p->j,p->rooms))return 0;
    if(trail_return(p,&ai,&aj)){
        if(abs(ai)>CELL_LIMIT||abs(aj)>CELL_LIMIT||abs(ai-p->i)>4||abs(aj-p->j)>12||
           aj==p->j||!survey(ai,aj,NULL,NULL)||!valid_memory(ai,aj,p->previous&63))return 0;
    }else if(p->phase==RETURNING)return 0;
    if(!travelling(p->phase))return !p->to_i&&!p->to_j&&survey(p->i,p->j,NULL,NULL);
    if(abs(p->i-p->to_i)>4||abs(p->j-p->to_j)>12||p->j==p->to_j||
       !build(p->i,p->j,p->to_i,p->to_j)||w->open)return 0;
    for(int k=0;k<2;k++){
        const Walker *a=&w->agent[k];
        if(a->tx<0||a->tx>route.sum||a->goal!=TREK||a->tz||a->pause||a->seen||a->stuck||
           a->vx< -120||a->vx>120||a->vz< -120||a->vz>120)return 0;
        Point b=sample(a->tx);
        if(a->x!=b.x||a->z!=b.z)return 0;
    }
    return w->agent[0].tx>w->agent[1].tx;
}

void trail_anchor(const FarmWalk *w,int part,int total,int *x,int *z){
    const struct Trail *p=&w->path;
    if(!build(p->i,p->j,p->to_i,p->to_j)){*x=*z=0;return;}
    Point q=sample((int)((int64_t)route.sum*part/total));
    *x=q.x;*z=q.z;
}
