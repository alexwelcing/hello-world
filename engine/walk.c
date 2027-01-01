// Deterministic resident navigation. Distances are millimetres in the
// threshold frame. The renderer supplies neither contacts nor destinations.
#include "internal.h"
#include "plots.h"

static_assert(START_WALK==54 && END_WALK==55 && WALK_SITE==120 && WALK_AGE==135);
enum { RADIUS=365, GAP=930, SPEED=76, STEP=150, COLS=57, ROWS=115, CELLS=COLS*ROWS };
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
        const int *b=plots[site-1][k];
        if (!b[2] || 2*mag(x-b[0])>=b[2]+2*RADIUS) continue;
        int width=2*mag(z-b[1]);
        if (k<2 ? width>b[3]-2*RADIUS : width<b[3]+2*RADIUS) return 0;
    }
    return 1;
}

static int mask(int site) {
    return 1 | (plots[site-1][0][2] ? 2 : 0) | (plots[site-1][1][2] ? 4 : 0);
}
static int remembered(const FarmWalk *w,int i) {
    return w->site ? (w->memory[i]>>(3*(w->site-1)))&7 : 0;
}
static void remember(FarmWalk *w,int i) {
    Walker *p=&w->agent[i];
    if (p->z>=-RADIUS) return;
    int bit=1;
    for (int k=0;k<2;k++) {
        const int *b=plots[w->site-1][k];
        if (b[2] && (k ? p->x-b[0] : b[0]-p->x)>RADIUS) bit=2<<k;
    }
    if (!(remembered(w,i)&bit)) g.events|=CHANGE;
    w->memory[i]|=bit<<(3*(w->site-1));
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
    unsigned n=(unsigned)g.seed + 7919u*g.tick + 65537u*w->starts + 247u*i;
    n=(n^(n>>16))*0x7feb352du;
    n^=n>>15;
    if (p->z>4200) {
        p->seen=0;
        seek(p,INBOUND,0,-2430);
        return;
    }
    int best=0,room=-1,side=i ? -1 : 1;
    for (int k=0;k<2;k++) {
        const int *b=plots[w->site-1][k];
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
        if (w->site!=1) side=w->site==2 ? -1 : 1;
        int reach=plots[w->site-1][side>0][2] ? 1090 : 1730+(int)(n%855);
        int z=reach==1090 ? (side<0 ? -2350 : -3920) : -2510-(int)((n>>10)%1230);
        seek(p,MAIN_ROOM,side*reach,z);
    }
}

// Scratch storage is disposable. No route or heap state is required after
// loading a save. Only the fixed walls and furnishings are cached by site.
static uint8_t solid[CELLS];
static uint16_t from[CELLS],queue[CELLS];
static int cached;
static int cell_x(int a) { return a%COLS*STEP-4200; }
static int cell_z(int a) { return a/COLS*STEP-6000; }
static int line(int site,const Walker *p,const Walker *peer,int x,int z) {
    int dx=x-p->x,dz=z-p->z,n=1+(mag(dx)+mag(dz))/70;
    for (int j=1;j<=n;j++) {
        int a=p->x+j*dx/n,b=p->z+j*dz/n;
        if (!clear(site,a,b) || near(a,b,peer->x,peer->z,GAP)) return 0;
    }
    return 1;
}

// Try a clear line first. Otherwise find a path around the moving peer
// and static geometry, then steer to its farthest visible waypoint.
static int route(int site,const Walker *p,const Walker *peer,int *tx,int *tz) {
    if (line(site,p,peer,*tx,*tz)) return 1;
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
            if (near(cell_x(b),cell_z(b),peer->x,peer->z,GAP+45)) continue;
            from[b]=a;
            queue[tail++]=b;
        }
    }
    return 0;
}

static int passage(int x,int z) {
    return mag(x)<1410 && z> -2100 && z<560;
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
    if (p->goal==INBOUND && other->goal==OUTBOUND && other->z<4800 && p->z>4400) {
        x=i ? -1530 : 1530;
        z=6730;
    }
    if (p->goal==OUTBOUND && p->z< -2100 && other->goal==INBOUND && other->z<=4400) {
        x=w->site==2 ? -1560 : 1220;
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
    // Cross the wall on its normal. This keeps a diagonal approach from
    // snagging the last few millimetres of a jamb.
    for (int k=0;k<2;k++) {
        const int *b=plots[w->site-1][k];
        int u=p->x-b[0],v=x-b[0];
        if (p->z> -2100 || !b[2] || mag(u)>600 || (mag(u)>430 && u*v>0)) continue;
        if (mag(p->z-b[1])>120) { x=p->x; z=b[1]; }
        else { x=b[0]+(v>0 ? 620 : -620); z=b[1]; }
        break;
    }
    int dx=0,dz=0;
    if (!p->pause && route(w->site,p,other,&x,&z)) {
        int a=x-p->x,b=z-p->z;
        int speed=i ? 59 : SPEED;
        if (p->z<3250 && p->z>0) speed-=9;
        // Octagonal norm with a braking distance of four ticks.
        int d=mag(a)>mag(b) ? mag(a)+mag(b)*3/8 : mag(b)+mag(a)*3/8;
        if (d<4*speed) d=4*speed;
        dx=a*speed/d;
        dz=b*speed/d;
    }
    int vx=p->vx+limit(dx-p->vx,14);
    int vz=p->vz+limit(dz-p->vz,14);
    // Resolve axes separately to slide along a blocked face.
    for (int axis=0;axis<2;axis++) {
        int a=p->x+(axis ? 0 : vx),b=p->z+(axis ? vz : 0);
        if (clear(w->site,a,b) && !near(a,b,other->x,other->z,GAP) &&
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
    steer(w,i);
    if (p->pause) {
        if (!--p->pause) choose(w,i);
        return;
    }
    if (near(p->x,p->z,p->tx,p->tz,110)) {
        if (p->goal==INBOUND) choose(w,i);
        else if (p->goal==OUTBOUND) {
            int side=i ? -1 : 1;
            seek(p,YARD,side*(1470+w->age%1550),7240+w->age%2960);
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

void walk_tick(void) {
    FarmWalk *w=&g.walk;
    ++g.since;
    ++g.progress.away_ticks;
    ++g.progress.entered;
    ++w->age;
    int open=0;
    for (int i=0;i<2;i++) {
        const Walker *p=&w->agent[i];
        open|=passage(p->x,p->z) || (p->goal==INBOUND && p->z<=2670) ||
              (p->goal==OUTBOUND && p->z<=1800);
    }
    if (open && w->open<1000) w->open+=40;
    if (!open && w->open>0) w->open-=40;
    for (int i=0;i<2;i++) update(w,i);
}

void walk_intent(int intent) {
    FarmWalk *w=&g.walk;
    if (intent==START_WALK && !w->site) {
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
        WALK_FIELDS(RESET)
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
        default: return -1;
    }
}

int walk_record(void) {
    const FarmWalk *w=&g.walk;
    return w->agent[0].goal | (w->agent[1].goal<<4) | (w->site<<8) |
           ((w->open/40)<<10) | (1<<19);
}

int walk_valid(const Garden *s) {
    const FarmWalk *w=&s->walk;
    const Progress *a=&s->progress;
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
    if (!w->starts || w->site!=1+(w->starts-1)%3 ||
        a->mode || a->activity || a->den_phase || (s->phase!=FREE && s->phase!=SETTLED) ||
        w->age<0 || w->age>s->since-s->arrival || w->age>a->entered || w->age>a->away_ticks ||
        w->open<0 || w->open>1000 || w->open%40) return 0;
    for (int i=0;i<2;i++) {
        const Walker *p=&w->agent[i];
        if (p->x< -4000 || p->x>4000 || p->z< -6000 || p->z>11000 ||
            p->tx< -4000 || p->tx>4000 || p->tz< -6000 || p->tz>11000 ||
            p->vx< -SPEED || p->vx>SPEED || p->vz< -SPEED || p->vz>SPEED ||
            p->goal<INBOUND || p->goal>YARD || p->stuck<0 || p->stuck>=35 ||
            p->pause<0 || p->pause>166 || !!p->pause!=(p->goal==LOOK_AROUND || p->goal==DOZE) ||
            (p->seen&~remembered(w,i)) || !clear(w->site,p->x,p->z) ||
            !clear(w->site,p->tx,p->tz) || (passage(p->x,p->z) && w->open<1000)) return 0;
    }
    return !near(w->agent[0].x,w->agent[0].z,w->agent[1].x,w->agent[1].z,GAP);
}
