// Deterministic resident navigation. Distances are millimetres in the
// threshold frame. The renderer supplies neither contacts nor destinations.
#include "internal.h"
#include "plots.h"
#include "trail.h"
#include "survey.h"

static_assert(START_WALK==54 && END_WALK==55 && WALK_SITE==120 && WALK_AGE==135);
enum { RADIUS=365, GAP=930, SPEED=76, STEP=150, COLS=57, ROWS=115, CELLS=COLS*ROWS };
static int cached,di,dj;
static int rooms[10][4];
static const int *bar(int site,int k){return site==DYNAMIC?rooms[k]:plots[site-1][k];}
static void prepare(const FarmWalk *w){
    if(w->site!=DYNAMIC || (di==w->path.i && dj==w->path.j))return;
    di=w->path.i;dj=w->path.j;
    plan_rooms(di,dj,rooms);
    cached=0;
}
static int mag(int x) { return x<0 ? -x : x; }
static int limit(int x,int n) { return x>n ? n : x< -n ? -n : x; }
static int square(int x) { return x*x; }
static int near(int x,int z,int a,int b,int r) {
    return square(x-a)+square(z-b)<square(r);
}

static int clear(int site,int x,int z) {
    if (mag(x)>4240-RADIUS || z< -6080+RADIUS || z>11000) return 0;
    if (z>4200) return 1;
    if (z>=0) return mag(x)<=(z<=640 ? 310 : 570);
    // Reserve the entire swept volume of the hinged panel. The centre
    // lane below is itself gated by the live aperture in steer().
    if (z> -2100 && mag(x)<1410) return mag(x)<=310;
    if (z> -RADIUS) return 0;
    for (int k=0;k<10;k++) {
        const int *b=bar(site,k);
        if (!b[2] || 2*mag(x-b[0])>=b[2]+2*RADIUS) continue;
        int width=2*mag(z-b[1]);
        if (k<2 ? width>b[3]-2*RADIUS : width<b[3]+2*RADIUS) return 0;
    }
    return 1;
}

static int mask(int site) {
    return 1 | (bar(site,0)[2] ? 2 : 0) | (bar(site,1)[2] ? 4 : 0);
}
static int remembered(const FarmWalk *w,int i) {
    if(w->site==DYNAMIC)return (w->path.rooms>>(3*i))&7;
    return w->site ? (w->memory[i]>>(3*(w->site-1)))&7 : 0;
}
static void remember(FarmWalk *w,int i) {
    Walker *p=&w->agent[i];
    if (p->z>=-RADIUS) return;
    int bit=1;
    for (int k=0;k<2;k++) {
        const int *b=bar(w->site,k);
        if (b[2] && (k ? p->x-b[0] : b[0]-p->x)>RADIUS) bit=2<<k;
    }
    if (!(remembered(w,i)&bit)) g.events|=CHANGE;
    int id=w->site;
    if(id==DYNAMIC){
        w->path.rooms|=bit<<(3*i);
        id=trail_home(w->path.i,w->path.j);
    }
    if(id<DYNAMIC && id<=w->starts)w->memory[i]|=bit<<(3*(id-1));
    p->seen|=bit;
}

static void seek(Walker *p,int goal,int x,int z) {
    p->goal=goal;
    p->tx=x;
    p->tz=z;
    p->pause=p->stuck=0;
}

// A resident favours rooms not visited on this circuit, with a bias for
// discoveries not yet in long-term memory. Avoid booking the same doorway
// as the peer. If it is occupied there is time to inspect the main room.
static void choose(FarmWalk *w,int i) {
    Walker *p=&w->agent[i], *other=&w->agent[1-i];
    if(gathering(w->path.phase)){
        if(p->z>4200)seek(p,ASSEMBLE,0,i?REAR:LEAD);
        else seek(p,OUTBOUND,0,4910);
        return;
    }
    unsigned n=(unsigned)g.seed + 7919u*g.tick + 65537u*w->starts + 247u*i;
    n=(n^(n>>16))*0x7feb352du;
    n^=n>>15;
    if (p->z>4200) {
        if(w->path.phase!=EXPLORE)p->seen=0;
        seek(p,INBOUND,0,-2430);
        return;
    }
    int best=0,room=-1,side=i ? -1 : 1;
    for (int k=0;k<2;k++) {
        const int *b=bar(w->site,k);
        int bit=2<<k;
        if (!b[2] || (p->seen&bit)) continue;
        if (other->goal==WEST_ROOM+k || (k ? other->x>=b[0] : other->x<=b[0])) {
            side=k ? -1 : 1;
            continue;
        }
        int score=1+((n>>(k*4))&7)+3*(i==k)+12*!(remembered(w,i)&bit);
        if (score>best) { best=score; room=k; }
    }
    if (room>=0 && !(other->goal==OUTBOUND && other->z< -2100 && p->goal==INBOUND)) {
        int x=(room ? 1 : -1)*(2820+(int)(n%526));
        seek(p,WEST_ROOM+room,x,-2290-(int)((n>>10)%1660));
    } else if (p->seen==mask(w->site) && (p->stuck || (n%5)!=0)) {
        seek(p,OUTBOUND,0,4910);
    } else {
        // In a two-room plan, range farther into the unpartitioned half.
        if (mask(w->site)!=7) side=mask(w->site)==5 ? -1 : 1;
        int reach=bar(w->site,side>0)[2] ? 1090 : 1730+(int)(n%855);
        int z=reach==1090 ? (side<0 ? -2350 : -3920) : -2510-(int)((n>>10)%1230);
        if(w->site==DYNAMIC && mask(w->site)==7){
            // Leave both jambs available to a peer switching rooms.
            int other_side=other->z < -3100 ? -2300 : -3860;
            seek(p,MAIN_ROOM,side*265,other_side);
        }else seek(p,MAIN_ROOM,side*reach,z);
    }
}

// Scratch storage is disposable. No route or heap state is required after
// loading a save. Only the fixed walls and furnishings are cached by site.
static uint8_t solid[CELLS];
static uint16_t from[CELLS],queue[CELLS];
static int cell_x(int a) { return a%COLS*STEP-4200; }
static int cell_z(int a) { return a/COLS*STEP-6000; }
// Check the other pair in addition to the one companion the original
// pathfinder already knows. Do not cache moving bodies in the wall grid.
static int occupied(const Walker *self,int x,int z){
    if(!g.homes.active)return 0;
    if(mag(x)>2860&&z>7230&&z<8970)return 1;
    int guest=self==g.walk.agent||self==g.walk.agent+1;
    for(int j=0;j<2;j++){
        int u=guest?g.homes.live[j].x:g.walk.agent[j].x;
        int v=guest?g.homes.live[j].z:g.walk.agent[j].z;
        if(near(x,z,u,v,755))return 1;
    }
    return 0;
}
static int line(int site,const Walker *p,const Walker *peer,int x,int z) {
    int dx=x-p->x,dz=z-p->z,n=1+(mag(dx)+mag(dz))/70;
    for (int j=1;j<=n;j++) {
        int a=p->x+j*dx/n,b=p->z+j*dz/n;
        if (!clear(site,a,b) || occupied(p,a,b) || near(a,b,peer->x,peer->z,GAP)) return 0;
    }
    return 1;
}

// Try a clear line first. Otherwise find a path around the moving peer
// and static geometry, then steer to its farthest visible waypoint.
static int route(int site,const Walker *p,const Walker *peer,int *tx,int *tz) {
    if (line(site,p,peer,*tx,*tz)) return 1;
    if (occupied(p,*tx,*tz))return 0;
    if (cached!=site) {
        for (int a=0;a<CELLS;a++) solid[a]=!clear(site,cell_x(a),cell_z(a));
        cached=site;
    }
    for (int a=0;a<CELLS;a++) from[a]=0;
    int start=((p->z+6000+STEP/2)/STEP)*COLS+(p->x+4200+STEP/2)/STEP;
    // A rounded cell can be just beyond a corner, even when the disc
    // itself is clear. Connect to the closest visible free centre first.
    int nearest=0,minimum=500000;
    for (int dz=-2;dz<=2;dz++) for (int dx=-2;dx<=2;dx++) {
        int a=start+dz*COLS+dx;
        if (a<=0 || a>=CELLS || solid[a]) continue;
        int x=cell_x(a),z=cell_z(a);
        int d=square(x-p->x)+square(z-p->z);
        if (d<minimum && line(site,p,peer,x,z)) { minimum=d;nearest=a; }
    }
    if (!nearest) return 0;
    start=nearest;
    from[start]=start;
    queue[0]=start;
    int tail=1;
    const int offsets[]={-1,1,-COLS,COLS};
    for (int j=0;j<tail;j++) {
        int a=queue[j];
        if (near(cell_x(a),cell_z(a),*tx,*tz,175)) {
            for (;;) {
                int x=cell_x(a),z=cell_z(a);
                if (line(site,p,peer,x,z)) { *tx=x; *tz=z; return 1; }
                if (a==start) break;
                a=from[a];
            }
            return 0;
        }
        for (int k=0;k<4;k++) {
            int b=a+offsets[k];
            if (b<=0 || b>=CELLS || from[b] || solid[b]) continue;
            if (near(cell_x(b),cell_z(b),peer->x,peer->z,GAP+45)||
                occupied(p,cell_x(b),cell_z(b))) continue;
            from[b]=a;
            queue[tail++]=b;
        }
    }
    return 0;
}

// Hosts share the residents' configuration space and door corridor.
// A narrower spacing at the work bench would invalidate the swept path.
int farm_clear(int x,int z){
    prepare(&g.walk);
    return clear(g.walk.site,x,z);
}
int farm_route(const Host *self,const Host *other,int *x,int *z){
    prepare(&g.walk);
    Walker body={.x=self->x,.z=self->z},peer={.x=other->x,.z=other->z};
    return route(g.walk.site,&body,&peer,x,z);
}
static int passage(int x,int z) {
    return mag(x)<1410 && z> -2100 && z<560;
}
// A remembered assist can interrupt a walk long enough to brace a
// companion. Let a carrier slow only for an actual clear approach. Keep
// the original path goal and never race into a door or interrupt a nap.
static int offer_side(const FarmWalk *w,int i,int *x,int *z){
    const Walker *self=w->agent+i,*other=w->agent+1-i;
    if(gathering(w->path.phase)||self->pause||other->pause||
       !((self->z>4200&&other->z>4200)||(self->z< -2100&&other->z< -2100)))return 0;
    int reach=spotting_distance(i);
    if(!reach)reach=consign_approach(i);
    if(!reach||!near(self->x,self->z,other->x,other->z,reach))return 0;
    int dx=self->x-other->x,dz=self->z-other->z;
    int a=mag(dx),b=mag(dz),r=a>b?a+b*3/8:b+a*3/8;
    if(!r)return 0;
    // The octagonal distance can exceed true distance by about 7%.
    // Select a point just beyond the two shoulders' separation limit.
    int u=other->x+dx*1006/r,v=other->z+dz*1006/r;
    if(!line(w->site,self,other,u,v))return 0;
    *x=u;*z=v;
    return 1;
}
static void steer(FarmWalk *w,int i) {
    Walker *p=&w->agent[i], *other=&w->agent[1-i];
    int x=p->tx,z=p->tz;
    if (w->open<1000) {
        if (p->goal==INBOUND && p->z>0) z=730;
        if (p->goal==OUTBOUND && p->z<0) z=-2340;
    }
    // In single file, follow the leader's trail rather than planning
    // into an occupied corridor. Re-evaluate the gap each tick.
    if (p->goal==INBOUND && other->goal==INBOUND && p->z>other->z && z<other->z+1120)
        z=other->z+1120;
    if (p->goal==OUTBOUND && other->goal==OUTBOUND && other->z> -1980 && p->z<other->z && z>other->z-1120)
        z=other->z-1120;
    if(p->goal==ASSEMBLE && i && other->z<8100){x=-1810;z=6660;}
    if (p->goal==INBOUND && other->goal==OUTBOUND && other->z<4800 && p->z>4400) {
        x=i ? -1530 : 1530;
        z=6730;
    }
    if (p->goal==OUTBOUND && p->z< -2100 && other->goal==INBOUND && other->z<=4400) {
        x=mask(w->site)==5 ? -1560 : 1220;
        z=-3750;
    }
    // At a simultaneous merge two discs can each block the last step
    // into the centre lane. Brin yields on the near side until Pip clears.
    if (i && p->goal==OUTBOUND && other->goal==OUTBOUND &&
        p->z<=-2100 && other->z<=-2100 && p->z> -3170 && other->z> -3170 &&
        mag(p->x)<1300 && mag(other->x)<900 && p->x*other->x<0) {
        x=p->x<0 ? -1150 : 1150;
        z=-2780;
    }
    if(w->site==DYNAMIC){
        // A peer can stand on the final target while both animals swap
        // rooms. Plan the exit independently of the far doorway first.
        for(int k=0;k<2;k++){
            const int *b=bar(w->site,k);
            int side=k?1:-1;
            if(!b[2] || (p->x-b[0])*side<0 || (x-b[0])*side>=0)continue;
            x=b[0]-side*880;z=b[1];
        }
    }
    // Cross the wall on its normal. This keeps a diagonal approach from
    // snagging the last few millimetres of a jamb.
    for (int k=0;k<2;k++) {
        const int *b=bar(w->site,k);
        int u=p->x-b[0],v=x-b[0];
        if (p->z> -2100 || !b[2] || mag(u)>600 || (mag(u)>430 && u*v>0)) continue;
        if (mag(p->z-b[1])>120) { x=p->x; z=b[1]; }
        else { x=b[0]+(v>0 ? 620 : -620); z=b[1]; }
        break;
    }
    if(g.homes.active)for(int j=0;j<2;j++){
        const Host *h=g.homes.live+j;
        // Stand clear of the exit while a host is on the stairs.
        if(h->z> -2110&&h->z<4250&&p->z>4250&&p->goal==INBOUND&&h->tz>4400){
            x=i?1660:-1660;z=5680;
        }
        if(h->z> -2110&&h->z<4250&&p->z< -2110&&p->goal==OUTBOUND&&h->tz<0){
            x=i?1210:-1210;z=-3540;
        }
        // An occupied entrance goal has space on its far side.
        if(p->goal==INBOUND&&z==-2430&&near(x,z,h->x,h->z,930)){
            x=h->x<0?540:-540;z=-3120;
        }
    }
    int u,v;
    int tracking=wild_steer(i,&x,&z);
    int offering=!tracking&&offer_side(w,i,&x,&z);
    int receiving=!tracking&&!offering&&offer_side(w,1-i,&u,&v);
    int dx=0,dz=0;
    int found=!p->pause && route(w->site,p,other,&x,&z);
    // Stagger a simultaneous exchange through the centre room. If
    // neither exit can be reached, give the peer the nearer lane.
    if (!found && !p->pause && w->site==DYNAMIC && p->z<=-2100 &&
        other->z<=-2100 && mask(w->site)==7) {
        x=0;
        z=other->z< -3075 ? -2180 : -4000;
        found=route(w->site,p,other,&x,&z);
    }
    if (found) {
        int a=x-p->x,b=z-p->z;
        int speed=receiving?30:offering?SPEED:i?59:SPEED;
        if (p->z<3250 && p->z>0) speed-=9;
        if(tracking&&g.wild.pack.snare[i])speed=speed*2/5;
        // Octagonal norm with a braking distance of four ticks.
        int d=mag(a)>mag(b) ? mag(a)+mag(b)*3/8 : mag(b)+mag(a)*3/8;
        int brake=offering?2:4;
        if (d<brake*speed) d=brake*speed;
        dx=a*speed/d;
        dz=b*speed/d;
    }
    int vx=p->vx+limit(dx-p->vx,14);
    int vz=p->vz+limit(dz-p->vz,14);
    // Resolve axes separately to slide along a blocked face.
    for (int axis=0;axis<2;axis++) {
        int a=p->x+(axis ? 0 : vx),b=p->z+(axis ? vz : 0);
        if (clear(w->site,a,b) && !occupied(p,a,b) && !near(a,b,other->x,other->z,GAP) &&
            (w->open==1000 || !passage(a,b))) {
            p->x=a;
            p->z=b;
        } else if (axis) vz=0;
        else vx=0;
    }
    p->vx=vx;
    p->vz=vz;
    remember(w,i);
}

static void update(FarmWalk *w,int i) {
    Walker *p=&w->agent[i];
    // Pick up the tracks through the existing doorway, even if an animal
    // was asleep indoors when the player spotted the band.
    if(g.wild.following && g.wild.pack.count && !g.practice && w->path.phase==STAY){
        if(p->z<=4200 && p->goal!=OUTBOUND)seek(p,OUTBOUND,0,4910);
        if(p->z>4200 && (p->pause || p->goal!=YARD))seek(p,YARD,i?-1540:1540,7600);
    }
    steer(w,i);
    if(p->goal==ASSEMBLE)return;
    if (p->pause) {
        if (!--p->pause) choose(w,i);
        return;
    }
    if (near(p->x,p->z,p->tx,p->tz,110)) {
        if (p->goal==INBOUND || gathering(w->path.phase)) choose(w,i);
        else if (p->goal==OUTBOUND) {
            int side=i ? -1 : 1;
            int x=side*(1470+w->age%1550),z=7240+w->age%2960;
            if(g.homes.active)x=limit(x,2800);
            household_yard(i,&x,&z);
            seek(p,YARD,x,z);
        } else {
            int nap=p->goal!=MAIN_ROOM && (w->age+i)%3==0;
            seek(p,nap ? DOZE : LOOK_AROUND,p->x,p->z);
            p->pause=(nap ? 104 : 32)+24*i+(w->age%39);
        }
    } else {
        if (mag(p->vx)+mag(p->vz)>5) p->stuck=0;
        else ++p->stuck;
        // Give the apron to the resident coming out, then try again.
        if (p->stuck>=35) {
            if (p->goal==INBOUND) seek(p,YARD,i ? -1730 : 1730,6890);
            else choose(w,i);
        }
    }
}

static void gather(FarmWalk *w,int returning){
    trail_origin(w);
    w->site=DYNAMIC;
    w->path.phase=returning?RETURNING:GATHER;
    prepare(w);
    for(int i=0;i<2;i++)choose(w,i);
}
void walk_tick(void) {
    FarmWalk *w=&g.walk;
    ++g.since;
    ++g.progress.away_ticks;
    ++g.progress.entered;
    ++w->age;
    if(travelling(w->path.phase)){
        if(g.yard.state==2 || g.yard.state==3 || g.yard.preview)return;
        if(trail_motor(w))g.events|=CHANGE;
        return;
    }
    prepare(w);
    if(w->path.phase==EXPLORE && w->agent[0].seen==mask(w->site) &&
       w->agent[1].seen==mask(w->site) && (w->agent[0].goal==OUTBOUND ||
       w->agent[1].goal==OUTBOUND || w->agent[0].goal==YARD || w->agent[1].goal==YARD))
        gather(w,0);
    int open=household_door();
    for (int i=0;i<2;i++) {
        const Walker *p=&w->agent[i];
        open|=passage(p->x,p->z) || (p->goal==INBOUND && p->z<=2670) ||
              (p->goal==OUTBOUND && p->z<=1800);
    }
    if (open && w->open<1000) w->open+=40;
    if (!open && w->open>0) w->open-=40;
    for (int i=0;i<2;i++) update(w,i);
    if(gathering(w->path.phase) && !w->open &&
       near(w->agent[0].x,w->agent[0].z,0,LEAD,65) &&
       near(w->agent[1].x,w->agent[1].z,0,REAR,65)){
        if(!trail_route(w)){
            w->path.phase=STAY;
            w->path.to_i=w->path.to_j=0;
            for(int i=0;i<2;i++)choose(w,i);
        }
        g.events|=CHANGE;
    }
}

void walk_intent(int intent) {
    FarmWalk *w=&g.walk;
    struct Trail *p=&w->path;
    if(intent==FOLLOW_TRAIL && w->site){
        if(p->phase==TRAVELLING)p->phase=STOP_NEXT;
        else if(p->phase==STOP_NEXT)p->phase=TRAVELLING;
        else if(p->phase==EXPLORE)p->phase=STAY;
        else if(!gathering(p->phase))gather(w,0);
        else return;
    }else if(intent==RETRACE && p->previous && (p->phase==STAY || p->phase==EXPLORE)){
        gather(w,1);
    }else if(intent>=0x40000000 && !w->site){
        int i,j;
        if(!trail_address(intent,&i,&j))return;
        *p=(struct Trail){.i=i,.j=j,.phase=STAY};
        w->site=DYNAMIC;
        for(int n=0;n<2;n++)w->agent[n]=(Walker){.z=n?LEAD:REAR,.goal=INBOUND,.tz=-2430};
    }else if (intent==START_WALK && !w->site) {
        w->site=1+w->starts%3;
        // The input count is bounded even after billions of transitions.
        if (w->starts==MAX_TICK) w->starts-=3;
        ++w->starts;
        for (int i=0;i<2;i++) {
            Walker *p=&w->agent[i];
            p->x=i ? 1540 : -1270;
            p->z=i ? 10680 : 9310;
            seek(p,INBOUND,0,-2430);
        }
    } else if (intent==END_WALK && w->site) {
#define RESET(field) g.field=0;
        WALK_FIELDS(RESET) TRAIL_FIELDS(RESET)
#undef RESET
    } else return;
    g.events|=ACCEPT|CHANGE;
}

int walk_get(int field) {
    const FarmWalk *w=&g.walk;
    if (field>=PIP_WX && field<=BRIN_WZ) {
        const Walker *p=&w->agent[field>=BRIN_WX];
        return field&1 ? p->x : p->z;
    }
    if (field>=PIP_VX && field<=BRIN_VZ) {
        const Walker *p=&w->agent[field>=BRIN_VX];
        return field&1 ? p->vz : p->vx;
    }
    switch(field) {
        case WALK_SITE: return w->site;
        case WALK_OPEN: return w->open;
        case PIP_GOAL: case BRIN_GOAL: return w->agent[field-PIP_GOAL].goal;
        case PIP_ROOMS: case BRIN_ROOMS: return remembered(w,field-PIP_ROOMS);
        case WALK_STARTS: return w->starts;
        case WALK_AGE: return w->age;
        case TRAIL_MODE: return w->path.phase;
        case LAND_I: return w->path.i;
        case LAND_J: return w->path.j;
        case NEXT_I: return w->path.to_i;
        case NEXT_J: return w->path.to_j;
        case TRAIL_LEGS: return w->path.legs;
        case METRES_LEFT: return trail_left(w);
        case CAN_RETRACE: return !!w->path.previous;
        default: return -1;
    }
}

int walk_record(void) {
    const FarmWalk *w=&g.walk;
    if(w->site==DYNAMIC){
        unsigned k=(unsigned)w->path.i*613u+(unsigned)w->path.j*2971u+
            (unsigned)w->path.to_i*137+(unsigned)w->path.to_j*113;
        return (1<<19) | ((k&255)<<11) | (w->path.phase<<8) |
               (w->agent[1].goal<<4) | w->agent[0].goal;
    }
    return w->agent[0].goal | (w->agent[1].goal<<4) | (w->site<<8) |
           ((w->open/40)<<10) | (1<<19);
}

int walk_valid(const Garden *s) {
    const FarmWalk *w=&s->walk;
    const Progress *a=&s->progress;
    if(!trail_valid(w))return 0;
    if (w->starts<0 || w->starts>MAX_TICK) return 0;
    for (int i=0;i<2;i++) {
        if (w->memory[i]<0 || w->memory[i]>=512) return 0;
        for (int j=0;j<3;j++) {
            int bits=(w->memory[i]>>(3*j))&7;
            if (bits && (!(bits&1) || (bits&~mask(j+1)) || w->starts<=j)) return 0;
        }
    }
    if (!w->site) {
#define EMPTY(field) if (s->field) return 0;
        WALK_FIELDS(EMPTY)
#undef EMPTY
        return 1;
    }
    if ((w->site!=DYNAMIC && (!w->starts || w->site!=1+(w->starts-1)%3)) ||
        a->mode || a->activity || a->den_phase || (s->phase!=FREE && s->phase!=SETTLED) ||
        w->age<0 || w->age>s->since-s->arrival || w->age>a->entered || w->age>a->away_ticks ||
        w->open<0 || w->open>1000 || w->open%40) return 0;
    if(travelling(w->path.phase))return 1;
    prepare(w);
    for (int i=0;i<2;i++) {
        const Walker *p=&w->agent[i];
        int bits=remembered(w,i);
        if(bits && (!(bits&1) || (bits&~mask(w->site))))return 0;
        if (p->x< -4000 || p->x>4000 || p->z< -6000 || p->z>11000 ||
            p->tx< -4000 || p->tx>4000 || p->tz< -6000 || p->tz>11000 ||
            p->vx< -SPEED || p->vx>SPEED || p->vz< -SPEED || p->vz>SPEED ||
            p->goal<INBOUND || p->goal>(gathering(w->path.phase)?ASSEMBLE:YARD) || p->stuck<0 || p->stuck>=35 ||
            p->pause<0 || p->pause>166 || !!p->pause!=(p->goal==LOOK_AROUND || p->goal==DOZE) ||
            (p->seen&~remembered(w,i)) || !clear(w->site,p->x,p->z) ||
            !clear(w->site,p->tx,p->tz) || (passage(p->x,p->z) && w->open<1000)) return 0;
    }
    return !near(w->agent[0].x,w->agent[0].z,w->agent[1].x,w->agent[1].z,GAP);
}
