// Fixed-point sphere contacts. Four 240 Hz steps limit displacement to
// 25 mm per axis between collision checks, even at the velocity cap.
// Internal distances have 240 units per mm, so adding velocity advances
// the centre exactly. Quantise positions only at the 60 Hz boundary.
#include "dynamics.h"

enum { SUB=4, PASSES=4, SCALE=60*SUB, NORMAL=4096, LIMIT=6000, STILL=60 };
typedef struct { int64_t x,y,z; } Vec;
typedef struct {
    Vec p,v;
    int r,mass,bounce,ground;
    int64_t roll_x,roll_z;
} Ball;

static int64_t clamp(int64_t x,int64_t a,int64_t b) {
    return x<a ? a : x>b ? b : x;
}
static int64_t rounded(int64_t a,int64_t b) {
    return (a+(a<0 ? -(b/2) : b/2))/b;
}
static Vec plus(Vec a,Vec b) { return (Vec){a.x+b.x,a.y+b.y,a.z+b.z}; }
static Vec minus(Vec a,Vec b) { return (Vec){a.x-b.x,a.y-b.y,a.z-b.z}; }
static Vec scale(Vec a,int k,int divisor) {
    return (Vec){rounded(a.x*k,divisor),rounded(a.y*k,divisor),rounded(a.z*k,divisor)};
}
static int64_t dot(Vec a,Vec b) { return a.x*b.x+a.y*b.y+a.z*b.z; }
static Vec limit(Vec v) {
    return (Vec){clamp(v.x,-LIMIT,LIMIT),clamp(v.y,-LIMIT,LIMIT),clamp(v.z,-LIMIT,LIMIT)};
}
// Integer square root. Used after broad-phase rejection only.
static int length(Vec v) {
    uint64_t n=(uint64_t)dot(v,v),s=0,bit=UINT64_C(1)<<62;
    while (bit>n) bit>>=2;
    while (bit) {
        if (n>=s+bit) { n-=s+bit; s=(s>>1)+bit; }
        else s>>=1;
        bit>>=2;
    }
    return (int)s;
}
static Vec normal(Vec d,int dist) {
    // Preserve the direction even for nearly coincident centres.
    if (dist<NORMAL) {
        d=scale(d,NORMAL,1);
        dist=length(d);
    }
    return scale(d,NORMAL,dist);
}
static int separated(Vec d,int r) {
    return d.x>r || d.x< -r || d.z>r || d.z< -r || d.y>r || d.y< -r;
}
static Vec split(Vec total,Ball *a,Ball *b) {
    return b ? scale(total,b->mass,a->mass+b->mass) : total;
}

// Outward unit normal points at a. Split position correction and the
// relative velocity change by inverse mass. Static and kinematic contacts
// have infinite inertia. Friction uses a bounded share of the normal impulse.
static void contact(Ball *a,Ball *b,Vec n,int depth,Vec other,int bounce) {
    if (depth>0) {
        Vec delta=scale(n,depth,NORMAL),da=split(delta,a,b);
        a->p=plus(a->p,da);
        if (b) b->p=minus(b->p,minus(delta,da));
    }
    Vec rel=minus(a->v,other);
    int toward=(int)rounded(-dot(rel,n),NORMAL);
    if (toward<0) return;
    // Tiny drops become resting contacts instead of an endless series
    // of tiny bounces. Only an upward contact can support a body.
    if (toward<180) bounce=0;
    if (!bounce && n.y>3*NORMAL/4) a->ground=1;
    if (!bounce && b && n.y< -3*NORMAL/4) b->ground=1;
    if (!toward) return;
    int impulse=toward+(int)rounded((int64_t)toward*bounce,1000);
    Vec dv=scale(n,impulse,NORMAL);
    if (toward>=180) {
        Vec slip=plus(rel,scale(n,toward,NORMAL));
        int speed=length(slip);
        int loss=(int)clamp(impulse/6,0,speed/4);
        if (loss) dv=minus(dv,scale(slip,loss,speed));
    }
    Vec da=split(dv,a,b);
    a->v=limit(plus(a->v,da));
    if (b) b->v=limit(minus(b->v,minus(dv,da)));
}

static void balls(Ball *a,Ball *b) {
    Vec d=minus(a->p,b->p);
    int r=a->r+b->r;
    if (separated(d,r)) return;
    int dist=length(d);
    if (dist>r) return;
    Vec n=dist ? normal(d,dist) : (Vec){NORMAL,0,0};
    contact(a,b,n,r-dist,b->v,a->bounce<b->bounce?a->bounce:b->bounce);
}

static void block(Ball *a,const Solid *s) {
    const int64_t k=SCALE;
    Vec lo={k*s->x0,k*s->y0,k*s->z0},hi={k*s->x1,k*s->y1,k*s->z1};
    Vec p=a->p;
    if (p.x<lo.x-a->r || p.x>hi.x+a->r || p.z<lo.z-a->r ||
        p.z>hi.z+a->r || p.y<lo.y-a->r || p.y>hi.y+a->r) return;
    Vec d=minus(p,(Vec){clamp(p.x,lo.x,hi.x),clamp(p.y,lo.y,hi.y),clamp(p.z,lo.z,hi.z)});
    int depth;
    Vec n;
    if (d.x || d.y || d.z) {
        int dist=length(d);
        if (dist>a->r) return;
        n=normal(d,dist);
        depth=a->r-dist;
    } else {
        // A newly placed solid can contain the centre. Recover by the
        // shortest way out, preferring its upper face for exact ties.
        int64_t gaps[]={hi.y-p.y,p.x-lo.x,hi.x-p.x,p.z-lo.z,hi.z-p.z,p.y-lo.y};
        static const Vec axis[]={{0,NORMAL,0},{-NORMAL,0,0},{NORMAL,0,0},
                                 {0,0,-NORMAL},{0,0,NORMAL},{0,-NORMAL,0}};
        int j=0;
        for (int i=1;i<6;i++) if (gaps[i]<gaps[j]) j=i;
        n=axis[j];
        depth=(int)clamp(gaps[j]+a->r,0,INT32_MAX);
    }
    contact(a,0,n,depth,(Vec){0},a->bounce);
}

static void push(Ball *a,const Pusher *p,int step) {
    int64_t k=SCALE;
    Vec v={clamp(p->vx,-LIMIT,LIMIT),0,clamp(p->vz,-LIMIT,LIMIT)};
    Vec centre={k*p->x,k*p->height,k*p->z};
    Vec d=minus(a->p,plus(centre,scale(v,step,1)));
    int r=p->radius*SCALE;
    if (d.y>a->r) return;
    int64_t y=d.y;
    d.y=0;
    if (separated(d,a->r+r)) return;
    int dist=length(d);
    if (dist>a->r+r) return;
    Vec n;
    int depth;
    if (y>0 || (dist<=r && -y<=r-dist)) {
        // Rounded contact around the rim of the cylinder.
        Vec rim=dist>r ? scale(d,dist-r,dist) : (Vec){0};
        rim.y=y>0?y:0;
        int gap=length(rim);
        if (gap>a->r) return;
        n=gap ? normal(rim,gap) : (Vec){0,NORMAL,0};
        depth=a->r-(y<0?(int)y:gap);
    } else {
        n=dist ? normal(d,dist) : (Vec){NORMAL,0,0};
        depth=a->r+r-dist;
    }
    // A mover can pin an object to the wall. Never resolve the full
    // overlap in one jump or it can teleport through a thin partition.
    if (depth>a->r/2) depth=a->r/2;
    contact(a,0,n,depth,v,a->bounce/2);
}

static int angle(int64_t value) {
    int r=(int)(value%6283);
    return r<0?r+6283:r;
}
void dynamics_step(Body *b,const Surface *properties,int count,
                   const Solid *walls,int nwall,const Pusher *movers,int nmover) {
    if (count<=0 || count>DYNAMICS_CAPACITY) return;
    for (int j=0;j<nmover;j++) if (movers[j].radius<=0 || movers[j].radius>10000 ||
        movers[j].height<0 || movers[j].height>10000) return;
    Ball work[DYNAMICS_CAPACITY];
    for (int i=0;i<count;i++) {
        const Surface *s=&properties[i];
        if (s->radius<60 || s->radius>1000 || s->mass<1 || s->mass>100000 ||
            s->bounce<0 || s->bounce>1000 || s->drag<0 || s->drag>10000) return;
        const int64_t k=SCALE;
        work[i]=(Ball){.p={b[i].x*k,clamp(b[i].y,0,INT32_MAX)*k,b[i].z*k},
                       .v=limit((Vec){b[i].vx,b[i].vy,b[i].vz}),
                       .r=s->radius*SCALE,.mass=s->mass,.bounce=s->bounce};
    }
    for (int sub=1;sub<=SUB;sub++) {
        for (int i=0;i<count;i++) {
            Ball *a=&work[i];
            a->ground=0;
            a->v.y=clamp(a->v.y-41,-LIMIT,LIMIT); // 9.84 m/s²
            a->p=plus(a->p,a->v);
            a->roll_x+=a->v.z;
            a->roll_z-=a->v.x;
            for (int j=0;j<nmover;j++) push(a,movers+j,sub);
        }
        // Revisit pairs after static correction. Box and floor constraints
        // have the final say, even when a resident presses into a corner.
        for (int pass=0;pass<PASSES;pass++) {
            for (int i=0;i<count;i++) {
                Ball *a=&work[i];
                for (int j=i+1;j<count;j++) balls(a,work+j);
                // Reverse the final sweep so the outer shell, supplied
                // first, wins a tie in a narrow furniture gap.
                for (int j=0;j<nwall;j++) block(a,walls+(pass==PASSES-1?nwall-1-j:j));
                if (a->p.y<=a->r)
                    contact(a,0,(Vec){0,NORMAL,0},a->r-(int)a->p.y,(Vec){0},a->bounce);
            }
        }
    }
    for (int i=0;i<count;i++) {
        Body *out=&b[i];
        Ball *a=&work[i];
        if (a->ground) {
            int speed=length((Vec){a->v.x,0,a->v.z});
            int loss=(properties[i].drag+30)/60;
            if (speed && properties[i].drag) {
                if (!loss) loss=1;
                int k=speed>loss?speed-loss:0;
                a->v.x=rounded(a->v.x*k,speed);
                a->v.z=rounded(a->v.z*k,speed);
            }
        }
        // A stationary object still checks for loss of support each tick.
        // Floor contacts use no hidden warm-start impulse or sleep timer.
        int32_t x=(int32_t)clamp(rounded(a->p.x,SCALE),INT32_MIN,INT32_MAX);
        int32_t y=(int32_t)clamp(rounded(a->p.y,SCALE),INT32_MIN,INT32_MAX);
        int32_t z=(int32_t)clamp(rounded(a->p.z,SCALE),INT32_MIN,INT32_MAX);
        if (a->ground && !separated(a->v,29)) {
            a->v=(Vec){0};
            out->sleep=(x==out->x && y==out->y && z==out->z) ?
                (int)clamp((int64_t)out->sleep+1,1,STILL) : 0;
        } else out->sleep=0;
        out->x=x;
        out->y=y;
        out->z=z;
        out->vx=(int32_t)a->v.x;
        out->vy=(int32_t)a->v.y;
        out->vz=(int32_t)a->v.z;
        out->rx=angle(out->rx+rounded(a->roll_x*1000,a->r));
        out->ry=angle(out->ry);
        out->rz=angle(out->rz+rounded(a->roll_z*1000,a->r));
    }
}
