// A compound is one translating and yawing mass. Each part has a real
// footprint and height interval. Empty space between legs and fork tines
// stays empty for contacts, clearance tests and support probes alike.
#include "compound.h"

enum { Q=16384, TURN=6283, LIMIT=6000, SUB=4, HZ=60*SUB, PARTS=5 };
typedef struct { int x,z; } Pair;
typedef struct { int x,z,hx,hz,lo,hi,yaw; } Piece;
typedef struct {
    int count,radius,height,mass,gyration2,friction;
    Piece part[PARTS];
} Profile;
// Gyration squared is I_y / mass, in mm². The distributed legs bring
// the centre of mass of the seat and bench in from the board edges.
static const Profile furniture[]={
    [STEP_STOOL]={5,380,360,4100,55400,2470,{
        {0,0,300,230,288,360,0},
        {-228,-162,37,37,0,288,0},{228,-162,37,37,0,288,0},
        {-228,162,37,37,0,288,0},{228,162,37,37,0,288,0}}},
    [LOW_BENCH]={5,610,540,12300,147500,3120,{
        {0,0,550,258,460,540,0},
        {-436,-182,45,45,0,460,0},{436,-182,45,45,0,460,0},
        {-436,182,45,45,0,460,0},{436,182,45,45,0,460,0}}},
    [FORK]={3,430,100,510,63000,1670,{
        {-158,0,222,50,0,100,0},
        {185,86,192,42,8,92,-470},{185,-86,192,42,8,92,470}}}
};
static const Profile *profile(int kind){
    return &furniture[kind>0&&kind<=FORK?kind:0];
}
int compound_radius(int kind){return profile(kind)->radius;}
int compound_height(int kind){return profile(kind)->height;}
int compound_mass(int kind){return profile(kind)->mass;}

static int abs_i(int x){return x<0?-x:x;}
static int min(int a,int b){return a<b?a:b;}
static int max(int a,int b){return a>b?a:b;}
static int bound(int x,int r){return max(-r,min(r,x));}
static int64_t sq(int a){return (int64_t)a*a;}
static int div_near(int64_t x,int d){
    return (int)((x+(x<0?-d/2:d/2))/d);
}
static int root(int64_t n){
    int r=0;
    for(int bit=32768;bit;bit>>=1)if(sq(r+bit)<=n)r+=bit;
    return r;
}
static int wrap(int a){
    int r=a%TURN;
    return r<0?r+TURN:r;
}
// Integer Taylor polynomial on the first quadrant, evaluated in Q23.
// Avoid a dependency on platform libm argument reduction in replay.
static int sine(int angle){
    int a=wrap(angle),sign=1;
    if(a>=3142){a=TURN-a;sign=-1;}
    if(a>1571)a=3142-a;
    int64_t x=(int64_t)a*a;
    int64_t v=8388608;
    for(int n=10;n>=2;n-=2)v=8388608-v*x/(1000000*n*(n+1));
    return sign*div_near(v*a,512000);
}
static Pair basis(int angle){
    if(!angle)return (Pair){Q,0};
    return (Pair){sine(angle+1571),-sine(angle)};
}
static Pair normal(Pair v){return (Pair){-v.z,v.x};}
static Pair add(Pair a,Pair b){return (Pair){a.x+b.x,a.z+b.z};}
static Pair sub(Pair a,Pair b){return (Pair){a.x-b.x,a.z-b.z};}
static int dot(Pair a,Pair b){
    return div_near((int64_t)a.x*b.x+(int64_t)a.z*b.z,Q);
}
static Pair scale(Pair axis,int d){
    return (Pair){div_near((int64_t)axis.x*d,Q),div_near((int64_t)axis.z*d,Q)};
}
static Pair point(Pair axis,int x,int z){
    return add(scale(axis,x),scale(normal(axis),z));
}

typedef struct {
    Pair centre,axis;
    int hx,hz,lo,hi;
} Box;
typedef struct {
    Box parts[PARTS];
    const Profile *p;
} Shape;
static void pose(Shape *shape,const Compound *c){
    Pair axis=basis(c->yaw);
    for(int i=0;i<shape->p->count;i++){
        const Piece *a=shape->p->part+i;
        Pair offset=point(axis,a->x,a->z);
        shape->parts[i]=(Box){{c->x+offset.x,c->z+offset.z},a->yaw?basis(c->yaw+a->yaw):axis,
                             a->hx,a->hz,c->y+a->lo,c->y+a->hi};
    }
}
static Box wall(const Solid *s){
    int hx=(s->x1-s->x0)/2,hz=(s->z1-s->z0)/2;
    return (Box){{s->x0+hx,s->z0+hz},{Q,0},hx,hz,s->y0,s->y1};
}
static Pair outside(const Box *b,Pair p){
    Pair d=sub(p,b->centre);
    int x=dot(d,b->axis),z=dot(d,normal(b->axis));
    return (Pair){x-bound(x,b->hx),z-bound(z,b->hz)};
}
static int probe(const Compound *c,int x,int z,int radius,int low,int high){
    const Profile *p=profile(c->kind);
    int limit=radius+p->radius;
    if(low>=c->y+p->height||high<=c->y||
       abs_i(x-c->x)>limit||abs_i(z-c->z)>limit)return INT32_MIN;
    Shape s={.p=p};
    pose(&s,c);
    int top=INT32_MIN;
    for(int j=0;j<p->count;j++){
        Box *b=s.parts+j;
        if(b->hi<=low||b->lo>=high||b->hi<=top)continue;
        Pair o=outside(b,(Pair){x,z});
        if((!o.x&&!o.z)||sq(o.x)+sq(o.z)<sq(radius))top=b->hi;
    }
    return top;
}
int compound_support(const Compound *c,int x,int z,int radius){
    return probe(c,x,z,radius,INT32_MIN,INT32_MAX);
}
int compound_hit(const Compound *c,int x,int z,int radius,int low,int high){
    return probe(c,x,z,radius,low,high)!=INT32_MIN;
}

// Contact normal points from b towards a. The point in the floor
// plane supplies the lever arm for both contact velocities and torque.
typedef struct {
    Pair axis,point;
    int up,depth;
} Contact;
static int extent(const Box *box,Pair axis){
    return div_near((int64_t)abs_i(dot(axis,box->axis))*box->hx+
                    (int64_t)abs_i(dot(axis,normal(box->axis)))*box->hz,Q);
}
// The tangent span of the supporting feature is a full edge only for
// parallel faces. At an oblique impact the contact is a corner. Using
// the whole projected box there would erase torque against a long wall.
static int feature(const Box *box,Pair axis,int sign,int *half){
    Pair tangent=normal(axis),sides[]={box->axis,normal(box->axis)};
    int centre=0;
    *half=0;
    for(int i=0;i<2;i++){
        int face=dot(sides[i],axis)*sign;
        int t=div_near((int64_t)dot(sides[i],tangent)*(i?box->hz:box->hx),Q);
        if(abs_i(face)<Q/128)*half+=abs_i(t);
        else centre+=face<0?-t:t;
    }
    return centre;
}
static int overlap(const Box *a,const Box *b,Contact *out){
    if(a->lo>b->hi||a->hi<b->lo)return 0;
    Pair d=sub(a->centre,b->centre);
    int r=a->hx+a->hz+b->hx+b->hz;
    if(abs_i(d.x)>r||abs_i(d.z)>r)return 0;
    Contact m={.depth=min(a->hi-b->lo,b->hi-a->lo),.up=a->hi-b->lo<b->hi-a->lo?-Q:Q};
    Pair axes[]={a->axis,normal(a->axis),b->axis,normal(b->axis)};
    // Separating axes of two upright, oriented boxes. Use the least
    // overlapping axis to recover a shallow collision.
    for(int j=0;j<4;j++){
        Pair axis=axes[j];
        int s=dot(axis,d);
        int depth=extent(a,axis)+extent(b,axis)-abs_i(s);
        if(depth<0)return 0;
        if(depth<m.depth){
            m.depth=depth;m.up=0;
            m.axis=s<0?sub((Pair){0},axis):axis;
        }
    }
    if(!m.up){
        Pair tangent=normal(m.axis);
        int ta,tb;
        int u=feature(a,m.axis,-1,&ta)+dot(tangent,d);
        int v=feature(b,m.axis,1,&tb);
        int centre=(max(u-ta,v-tb)+min(u+ta,v+tb))/2;
        m.point=add(b->centre,scale(tangent,centre));
    }
    *out=m;
    return 1;
}
// A circular body outside an oriented box contacts the true closest
// feature. For a sphere the distance includes height near a top edge.
// A cylinder with feet and head limits can only push sideways.
static int round_contact(const Box *b,Pair p,int y,int radius,int sphere,Contact *out){
    Pair d=sub(p,b->centre);
    int r=radius+b->hx+b->hz;
    if(abs_i(d.x)>r||abs_i(d.z)>r)return 0;
    int x=dot(d,b->axis),z=dot(d,normal(b->axis));
    int dx=x-bound(x,b->hx),dz=z-bound(z,b->hz);
    int dy=sphere?y-max(b->lo,min(y,b->hi)):0;
    int64_t n=sq(dx)+sq(dz)+sq(dy);
    if(n>sq(radius))return 0;
    if(n){
        int dist=root(n);
        // Normalise small distances with extra precision.
        int k=dist<64?256:1;
        int len=k==1?dist:root(n*k*k);
        Pair axis=point(b->axis,div_near((int64_t)dx*k*Q,len),div_near((int64_t)dz*k*Q,len));
        *out=(Contact){axis,sub(p,scale(axis,radius)),div_near((int64_t)dy*k*Q,len),radius-dist};
    }else{
        int u=b->hx-abs_i(x),v=b->hz-abs_i(z);
        int depth=min(u,v),up=0;
        Pair axis=u<v?scale(b->axis,x<0?-Q:Q):scale(normal(b->axis),z<0?-Q:Q);
        if(sphere&&min(y-b->lo,b->hi-y)<=depth){
            depth=min(y-b->lo,b->hi-y);
            up=y-b->lo<b->hi-y?-Q:Q;
            axis=(Pair){0};
        }
        *out=(Contact){axis,p,up,radius+depth};
    }
    return 1;
}

typedef struct {
    Pair pos,v;
    int y,vy,spin;
    int inv,gyration2;  // scaled inverse mass, zero for kinematic bodies
    int ground,changed;
    Shape *shape;
} Motion;
static void move(Motion *m,Pair shift,int dy){
    m->pos=add(m->pos,shift);
    m->y+=dy;
    if(!m->shape)return;
    for(int i=0;i<m->shape->p->count;i++){
        Box *box=m->shape->parts+i;
        box->centre=add(box->centre,shift);
        box->lo+=dy;box->hi+=dy;
    }
}
static int arm(const Motion *m,Contact hit){
    return m->gyration2?dot(sub(hit.point,m->pos),normal(hit.axis)):0;
}
static int speed(const Motion *m,Contact hit,int lever){
    return dot(m->v,hit.axis)+div_near((int64_t)m->vy*hit.up,Q)+div_near((int64_t)lever*m->spin,1000);
}
static int resistance(const Motion *m,int lever){
    return m->inv+(lever?div_near(sq(lever)*m->inv,m->gyration2):0);
}
static void apply(Motion *m,Contact hit,int dv,int lever){
    Pair v=add(m->v,scale(hit.axis,dv));
    m->v=(Pair){bound(v.x,LIMIT),bound(v.z,LIMIT)};
    m->vy=bound(m->vy+div_near((int64_t)hit.up*dv,Q),LIMIT);
    if(lever)m->spin=bound(m->spin+div_near((int64_t)lever*dv*1000,m->gyration2),LIMIT);
}
static void resolve(Motion *a,Motion *b,Contact hit,int bounce){
    int la=arm(a,hit),lb=arm(b,hit);
    int closing=speed(b,hit,lb)-speed(a,hit,la);
    if(hit.depth){
        int da=div_near((int64_t)hit.depth*a->inv,a->inv+b->inv);
        int db=da-hit.depth;
        if(da)move(a,scale(hit.axis,da),div_near((int64_t)hit.up*da,Q));
        if(db)move(b,scale(hit.axis,db),div_near((int64_t)hit.up*db,Q));
    }
    if(closing>=0&&closing<220){
        if(hit.up>Q*3/4)a->ground=1;
        if(hit.up< -Q*3/4)b->ground=1;
    }
    if(closing>0){
        // Effective mass along the contact normal includes both terms
        // (r × n)^2 / I. An off-centre hit spends part of its impulse
        // turning the body, leaving less for its translational motion.
        int dv=closing+(closing>=220?div_near((int64_t)closing*bounce,1000):0);
        int denom=resistance(a,la)+resistance(b,lb);
        if(a->inv)apply(a,hit,div_near((int64_t)dv*a->inv,denom),la);
        if(b->inv)apply(b,hit,-div_near((int64_t)dv*b->inv,denom),lb);
    }
    if(hit.depth||closing>0)a->changed=b->changed=1;
}
static int near_wall(const Motion *a,const Solid *s,int radius,int height){
    return a->pos.x>=s->x0-radius&&a->pos.x<=s->x1+radius&&
           a->pos.z>=s->z0-radius&&a->pos.z<=s->z1+radius&&
           a->y<=s->y1&&a->y+height>=s->y0;
}
static int near_body(const Motion *a,const Motion *b,int r){
    return abs_i(a->pos.x-b->pos.x)<=r&&abs_i(a->pos.z-b->pos.z)<=r;
}
static void fixed(Motion *a,const Solid *walls,int nwall){
    const Shape *s=a->shape;
    int radius=s->p->radius;
    Motion anchor={0};
    // Process the shell last so a narrow crack never expels a body
    // outside the room. A broad flat floor has a single resting normal.
    for(int i=nwall-1;i>=0;i--){
        const Solid *w=walls+i;
        if(!near_wall(a,w,radius,s->p->height))continue;
        if(a->pos.x>=w->x0+radius&&a->pos.x<=w->x1-radius&&
           a->pos.z>=w->z0+radius&&a->pos.z<=w->z1-radius&&a->y>=w->y1-60){
            resolve(a,&anchor,(Contact){.up=Q,.depth=w->y1-a->y},95);
            continue;
        }
        Box b=wall(w);
        for(int k=0;k<s->p->count;k++){
            Contact hit;
            if(overlap(s->parts+k,&b,&hit))resolve(a,&anchor,hit,110);
        }
    }
    if(a->y<=0)resolve(a,&anchor,(Contact){.up=Q,.depth=-a->y},95);
}
static void pair_contact(Motion *a,Motion *b){
    const Shape *s=a->shape,*t=b->shape;
    if(!near_body(a,b,s->p->radius+t->p->radius)||
       a->y>b->y+t->p->height||a->y+s->p->height<b->y)return;
    for(int j=0;j<s->p->count;j++)for(int k=0;k<t->p->count;k++){
        Contact hit;
        if(overlap(s->parts+j,t->parts+k,&hit))resolve(a,b,hit,125);
    }
}
static void sphere(Motion *a,const Surface *material,Motion *b){
    const Shape *s=b->shape;
    int r=material->radius;
    if(!near_body(a,b,s->p->radius+r)||a->y+r<b->y||a->y-r>b->y+s->p->height)return;
    for(int j=0;j<s->p->count;j++){
        const Box *part=s->parts+j;
        if(a->y+r<part->lo||a->y-r>part->hi)continue;
        Contact hit;
        if(round_contact(part,a->pos,a->y,r,1,&hit))
            resolve(a,b,hit,material->bounce);
    }
}
static void constrain_sphere(Motion *a,const Surface *prop,const Solid *walls,int nwall){
    Motion anchor={0};
    int r=prop->radius;
    for(int j=nwall-1;j>=0;j--){
        const Solid *w=walls+j;
        if(a->pos.x<w->x0-r||a->pos.x>w->x1+r||a->pos.z<w->z0-r||
           a->pos.z>w->z1+r||a->y+r<w->y0||a->y-r>w->y1)continue;
        Box box=wall(w);
        Contact hit;
        if(round_contact(&box,a->pos,a->y,r,1,&hit))resolve(a,&anchor,hit,prop->bounce);
    }
    if(a->y<=r)resolve(a,&anchor,(Contact){.up=Q,.depth=r-a->y},prop->bounce);
}
static void pusher(Motion *m,const Pusher *p,int feet,int t){
    const Shape *s=m->shape;
    if(feet>=m->y+s->p->height||feet+p->height<=m->y||!p->radius)return;
    Motion mover={.pos={p->x+div_near((int64_t)p->vx*t,HZ),p->z+div_near((int64_t)p->vz*t,HZ)},
                  .v={bound(p->vx,LIMIT),bound(p->vz,LIMIT)}};
    if(!near_body(m,&mover,s->p->radius+p->radius))return;
    Contact best={.depth=-1};
    for(int k=0;k<s->p->count;k++){
        const Box *b=s->parts+k;
        if(feet>=b->hi||feet+p->height<=b->lo)continue;
        Contact hit;
        if(round_contact(b,mover.pos,0,p->radius,0,&hit)&&hit.depth>best.depth)best=hit;
    }
    if(best.depth>=0){
        // Limit recovery when a kinematic mover traps wood against a wall.
        best.depth=min(best.depth,10);
        resolve(&mover,m,best,105);
    }
}
static int diminish(int x,int k){return x<0?min(0,x+k):max(0,x-k);}
static void drag(Motion *m,int loss){
    int v=root(sq(m->v.x)+sq(m->v.z));
    if(v<=loss)m->v=(Pair){0};
    else{
        m->v.x=div_near((int64_t)m->v.x*(v-loss),v);
        m->v.z=div_near((int64_t)m->v.z*(v-loss),v);
    }
}
// Keep residuals until the end of this motor step. No hidden history is
// needed on a subsequent replay, even for the sub-millimetre movements.
static int integrate(int *residual,int speed){
    *residual+=speed;
    int whole=div_near(*residual,HZ);
    *residual-=whole*HZ;
    return whole;
}

void compound_step(Compound *c,int n,const Solid *boxes,int nwall,
                   const Pusher *pushers,const int *feet,int nmover,
                   Body *balls,const Surface *properties,int nball){
    if(n<=0||n>COMPOUND_CAPACITY||nball<0||nball>DYNAMICS_CAPACITY)return;
    enum { MASS=10000000 };
    Motion wood[COMPOUND_CAPACITY],round[DYNAMICS_CAPACITY];
    Shape shape[COMPOUND_CAPACITY];
    int residual[COMPOUND_CAPACITY][4]={0};
    for(int i=0;i<n;i++){
        const Profile *p=profile(c[i].kind);
        if(!p->count)return;
        shape[i].p=p;
        const Compound *a=c+i;
        wood[i]=(Motion){.pos={a->x,a->z},.v={bound(a->vx,LIMIT),bound(a->vz,LIMIT)},
                         .y=a->y,.vy=bound(a->vy,LIMIT),.spin=bound(a->spin,LIMIT),
                         .inv=MASS/p->mass,.gyration2=p->gyration2,.shape=shape+i};
    }
    for(int i=0;i<nball;i++){
        const Body *b=balls+i;
        if(properties[i].mass<1||properties[i].mass>100000||properties[i].radius<1||
           properties[i].radius>1000)return;
        round[i]=(Motion){.pos={b->x,b->z},.v={b->vx,b->vz},.y=b->y,.vy=b->vy,
                          .inv=MASS/properties[i].mass};
    }
    for(int t=1;t<=SUB;t++){
        for(int i=0;i<n;i++){
            Motion *a=wood+i;
            int *r=residual[i];
            a->ground=0;
            a->vy=max(-LIMIT,a->vy-41);
            a->pos.x+=integrate(r,a->v.x);a->pos.z+=integrate(r+1,a->v.z);
            a->y+=integrate(r+2,a->vy);
            Compound *box=c+i;
            box->x=a->pos.x;box->z=a->pos.z;box->y=a->y;
            box->yaw=wrap(box->yaw+integrate(r+3,a->spin));
            pose(shape+i,box);
            for(int j=0;j<nmover;j++)pusher(a,pushers+j,feet?feet[j]:0,t);
        }
        for(int pass=0;pass<3;pass++){
            for(int i=0;i<n;i++){
                for(int j=i+1;j<n;j++)pair_contact(wood+i,wood+j);
                for(int j=0;j<nball;j++)sphere(round+j,properties+j,wood+i);
                fixed(wood+i,boxes,nwall);
            }
            for(int j=0;j<nball;j++)if(round[j].changed)
                constrain_sphere(round+j,properties+j,boxes,nwall);
        }
    }
    for(int i=0;i<n;i++){
        Motion *a=wood+i;
        const Profile *p=a->shape->p;
        if(a->ground){
            drag(a,p->friction/60);
            a->spin=diminish(a->spin,p->friction*1000/(p->radius*60));
            if(abs_i(a->vy)<30)a->vy=0;
            if(abs_i(a->spin)<30)a->spin=0;
        }
        Compound *b=c+i;
        b->x=a->pos.x;b->z=a->pos.z;b->y=a->y;
        b->vx=a->v.x;b->vz=a->v.z;b->vy=a->vy;b->spin=a->spin;
    }
    for(int i=0;i<nball;i++)if(round[i].changed){
        Motion *m=round+i;
        Body *b=balls+i;
        if(m->ground&&abs_i(m->vy)<30){
            m->vy=0;
            drag(m,properties[i].drag/60);
        }
        if(b->x!=m->pos.x||b->z!=m->pos.z||b->y!=m->y||m->v.x||m->v.z||m->vy)b->sleep=0;
        b->x=m->pos.x;b->z=m->pos.z;b->y=m->y;
        b->vx=m->v.x;b->vz=m->v.z;b->vy=m->vy;
    }
}
