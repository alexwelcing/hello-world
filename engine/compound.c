#include "compound.h"

enum { Q=16384, TURN=6283, LIMIT=6000, SUB=4, HZ=60*SUB, PARTS=11 };
typedef struct { int x,y,z; } V;
typedef struct { V axis[3]; } Basis;
typedef struct { int x,z,hx,hz,lo,hi,yaw,pitch; } Piece;
typedef struct {
    int count,radius,height,mass,friction;
    int com,cx;
    V inertia;
    Piece part[PARTS];
} Profile;
// Piece centres and half extents use local millimetres. The centre of
// mass is (cx,com,0). Pitch splays the trestle legs and turns the barrel.
// Body-space inertia stores I / mass in mm² for each principal axis,
// including parallel-axis offsets of angled and asymmetric parts.
// The two fork prongs share a rigid body with the shaft.
static const Profile furniture[]={
    [STEP_STOOL]={5,380,360,4100,2470,281,0,{27737,55400,43326},{
        {0,0,300,230,288,360,0,0},
        {-228,-162,37,37,0,288,0,0},{228,-162,37,37,0,288,0,0},
        {-228,162,37,37,0,288,0,0},{228,162,37,37,0,288,0,0}}},
    [LOW_BENCH]={5,610,540,12300,3120,433,0,{43379,147500,141380},{
        {0,0,550,258,460,540,0,0},
        {-436,-182,45,45,0,460,0,0},{436,-182,45,45,0,460,0,0},
        {-436,182,45,45,0,460,0,0},{436,182,45,45,0,460,0,0}}},
    [FORK]={3,430,100,510,1670,50,0,{9200,63000,55500},{
        {-158,0,222,50,0,100,0,0},
        {185,86,192,42,8,92,-470,0},{185,-86,192,42,8,92,470,0}}},
    [CRATE]={5,373,400,3450,2810,156,0,{42239,69817,59972},{
        {0,0,300,220,0,36,0,0},
        {0,-205,300,15,36,400,0,0},
        {0,205,300,15,36,400,0,0},
        {-285,0,15,190,36,400,0,0},
        {285,0,15,190,36,400,0,0}}},
    [TRUNK]={2,582,500,16200,3230,254,0,{44436,104373,102475},{
        {0,0,490,260,0,420,0,0},
        {0,0,510,280,420,500,0,0}}},
    [BROOM]={5,482,100,635,2180,50,114,{3396,59392,57117},{
        {-168,0,282,21,29,71,0,0},
        {155,0,47,57,0,100,0,0},
        {318,0,132,91,0,100,0,0},
        {318,-103,130,33,8,92,290,0},
        {318,103,130,33,8,92,-290,0}}},
    [WASHTUB]={11,364,330,2780,1730,132,0,{39584,75300,57904},{
        {0,0,157,226,0,24,0,0},
        {242,0,85,131,0,24,0,0},
        {-242,0,85,131,0,24,0,0},
        {0,-238,166,12,24,330,0,0},
        {0,238,166,12,24,330,0,0},
        {-318,0,12,126,24,330,0,0},
        {318,0,12,126,24,330,0,0},
        {-241,-182,104,12,24,330,626,0},
        {-241,182,104,12,24,330,-626,0},
        {241,-182,104,12,24,330,-626,0},
        {241,182,104,12,24,330,626,0}}},
    [SAWHORSE]={5,555,610,7910,3040,416,0,{42180,136328,159380},{
        {0,0,550,65,510,610,0,0},
        {-392,-125,40,40,0,528,0,304},
        {-392,125,40,40,0,528,0,-304},
        {392,-125,40,40,0,528,0,304},
        {392,125,40,40,0,528,0,-304}}},
    [MALLET]={2,337,150,1140,2510,75,177,{6117,24963,21950},{
        {-72,0,238,27,48,102,0,0},
        {238,0,72,130,0,150,0,0}}},
    [HAY_BALE]={2,410,410,13700,4390,205,0,{28849,55674,54842},{
        {0,0,350,211,0,410,0,0},
        {0,0,319,240,24,386,0,0}}},
    [DESK]={6,615,640,17800,3140,524,0,{42227,133751,127321},{
        {0,0,550,275,580,640,0,0},
        {0,0,515,223,444,580,0,0},
        {-455,-210,36,36,0,444,0,0},
        {-455,210,36,36,0,444,0,0},
        {455,-210,36,36,0,444,0,0},
        {455,210,36,36,0,444,0,0}}},
    [ROLLING_PIN]={4,322,110,796,1250,55,0,{903,22677,22677},{
        {0,0,200,39,16,94,0,0},
        {0,0,200,39,16,94,0,785},
        {-260,0,60,22,33,77,0,0},
        {260,0,60,22,33,77,0,0}}}
};
static const Profile *profile(int kind){
    return &furniture[kind>0&&kind<=ROLLING_PIN?kind:0];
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
static V add(V a,V b){return (V){a.x+b.x,a.y+b.y,a.z+b.z};}
static V sub(V a,V b){return (V){a.x-b.x,a.y-b.y,a.z-b.z};}
static V neg(V a){return (V){-a.x,-a.y,-a.z};}
static int64_t raw(V a,V b){
    return (int64_t)a.x*b.x+(int64_t)a.y*b.y+(int64_t)a.z*b.z;
}
static int dot(V a,V b){return div_near(raw(a,b),Q);}
static V cross(V a,V b){
    return (V){div_near((int64_t)a.y*b.z-(int64_t)a.z*b.y,Q),
               div_near((int64_t)a.z*b.x-(int64_t)a.x*b.z,Q),
               div_near((int64_t)a.x*b.y-(int64_t)a.y*b.x,Q)};
}
static V times(V a,int k,int d){
    return (V){div_near((int64_t)a.x*k,d),div_near((int64_t)a.y*k,d),
               div_near((int64_t)a.z*k,d)};
}
static V scale(V axis,int v){return times(axis,v,Q);}
static int zero(V a){return !a.x&&!a.y&&!a.z;}
static V cap(V a){return (V){bound(a.x,LIMIT),bound(a.y,LIMIT),bound(a.z,LIMIT)};}
static const V up={0,Q,0};
static const Basis unit={{{Q,0,0},{0,Q,0},{0,0,Q}}};
static V to_world(const Basis *r,V a){
    return add(scale(r->axis[0],a.x),add(scale(r->axis[1],a.y),scale(r->axis[2],a.z)));
}
static V to_local(const Basis *r,V a){
    return (V){dot(r->axis[0],a),dot(r->axis[1],a),dot(r->axis[2],a)};
}
static Basis horizontal(int a){
    if(!a)return unit;
    int x=sine(a+1571),z=sine(a);
    return (Basis){{{x,0,-z},{0,Q,0},{z,0,x}}};
}

// Orientation is integrated at the same 240 Hz clock as translation.
// dq/dt = (0,omega_world) * q / 2. The worst rotation per substep is
// 0.044 rad. Two inverse-sqrt Newton refinements suffice at this scale.
enum { ONE=1000000 };
static int64_t norm2(const Compound *c){
    return sq(c->qx)+sq(c->qy)+sq(c->qz)+sq(c->qw);
}
int compound_valid(const Compound *c){
    if(!profile(c->kind)->count||c->wx< -LIMIT||c->wx>LIMIT||
        c->wz< -LIMIT||c->wz>LIMIT)return 0;
    const int32_t q[]={c->qx,c->qy,c->qz,c->qw};
    for(int j=0;j<4;j++)if(q[j]<-ONE-3||q[j]>ONE+3)return 0;
    int64_t d=norm2(c);
    return !d||(d>=sq(ONE-4)&&d<=sq(ONE+4));
}
static void normalize(Compound *c){
    for(int j=0;j<2;j++){
        int k=div_near(3*sq(ONE)-norm2(c),2*ONE);
        if(k==ONE)break;
        c->qx=div_near((int64_t)c->qx*k,ONE);
        c->qy=div_near((int64_t)c->qy*k,ONE);
        c->qz=div_near((int64_t)c->qz*k,ONE);
        c->qw=div_near((int64_t)c->qw*k,ONE);
    }
}
static void rotate(Compound *c,V w){
    if(!c->qx&&!c->qy&&!c->qz&&!c->qw){
        c->qy=div_near((int64_t)sine(c->yaw/2)*ONE,Q);
        c->qw=div_near((int64_t)sine(c->yaw/2+1571)*ONE,Q);
    }
    int64_t x=c->qx,y=c->qy,z=c->qz,h=c->qw;
    enum { STEP=2000*HZ };
    c->qx+=div_near(h*w.x+z*w.y-y*w.z,STEP);
    c->qy+=div_near(h*w.y+x*w.z-z*w.x,STEP);
    c->qz+=div_near(h*w.z+y*w.x-x*w.y,STEP);
    c->qw-=div_near(x*w.x+y*w.y+z*w.z,STEP);
    normalize(c);
}
static int unit2(int64_t a){
    const int64_t k=INT64_C(1000000000000);
    return (int)((a*(2*Q)+(a<0?-k/2:k/2))/k);
}
static Basis orientation(const Compound *c){
    if(!c->qx&&!c->qy&&!c->qz&&!c->qw)return horizontal(c->yaw);
    int64_t x=c->qx,y=c->qy,z=c->qz,w=c->qw;
    return (Basis){{
        {Q-unit2(y*y+z*z),unit2(x*y+w*z),unit2(x*z-w*y)},
        {unit2(x*y-w*z),Q-unit2(x*x+z*z),unit2(y*z+w*x)},
        {unit2(x*z+w*y),unit2(y*z-w*x),Q-unit2(x*x+y*y)}
    }};
}
typedef struct {
    V centre,extent;  // extent of the broad phase world AABB
    Basis axes;
    int half[3];
} Box;
typedef struct {
    Box parts[PARTS];
    const Profile *p;
    Basis basis;
    V lower,upper;  // relative to the centre of mass
    int flat;
} Shape;
static Box wall(const Solid *s){
    V half={(s->x1-s->x0)/2,(s->y1-s->y0)/2,(s->z1-s->z0)/2};
    V centre={s->x0+half.x,s->y0+half.y,s->z0+half.z};
    return (Box){centre,half,unit,{half.x,half.y,half.z}};
}
static int extent(const Box *b,V axis){
    const V *s=b->axes.axis;
    return div_near((int64_t)abs_i(dot(axis,s[0]))*b->half[0]+
                    (int64_t)abs_i(dot(axis,s[1]))*b->half[1]+
                    (int64_t)abs_i(dot(axis,s[2]))*b->half[2],Q);
}
static void pose(Shape *s,V centre){
    const Profile *p=s->p;
    Basis r=s->basis;
    s->flat=r.axis[1].y==Q&&!r.axis[1].x&&!r.axis[1].z;
    V lo={1500,1500,1500},hi={-1500,-1500,-1500};
    for(int k=0;k<p->count;k++){
        const Piece *a=p->part+k;
        int half=(a->hi-a->lo)/2;
        V offset=to_world(&r,(V){a->x-p->cx,a->lo+half-p->com,a->z});
        Box *b=s->parts+k;
        *b=(Box){add(centre,offset),{0},r,{a->hx,half,a->hz}};
        if(a->yaw){
            Basis yaw=horizontal(a->yaw);
            b->axes.axis[0]=to_world(&r,yaw.axis[0]);
            b->axes.axis[2]=to_world(&r,yaw.axis[2]);
        }else if(a->pitch){
            int si=sine(a->pitch),co=sine(a->pitch+1571);
            b->axes.axis[1]=to_world(&r,(V){0,co,si});
            b->axes.axis[2]=to_world(&r,(V){0,-si,co});
            s->flat=0;
        }
        const V *v=b->axes.axis;
        V e={div_near(abs_i(v[0].x)*a->hx+abs_i(v[1].x)*half+abs_i(v[2].x)*a->hz,Q),
             div_near(abs_i(v[0].y)*a->hx+abs_i(v[1].y)*half+abs_i(v[2].y)*a->hz,Q),
             div_near(abs_i(v[0].z)*a->hx+abs_i(v[1].z)*half+abs_i(v[2].z)*a->hz,Q)};
        b->extent=e;
        lo.x=min(lo.x,offset.x-e.x);lo.y=min(lo.y,offset.y-e.y);lo.z=min(lo.z,offset.z-e.z);
        hi.x=max(hi.x,offset.x+e.x);hi.y=max(hi.y,offset.y+e.y);hi.z=max(hi.z,offset.z+e.z);
    }
    s->lower=lo;s->upper=hi;
}
static V centre(const Compound *c,const Basis *r){
    const Profile *p=profile(c->kind);
    return add((V){c->x,c->y,c->z},to_world(r,(V){p->cx,p->com,0}));
}
int compound_center(const Compound *c){
    Basis r=orientation(c);
    return centre(c,&r).y;
}
static int bound_y(const Compound *c,int top){
    const Profile *p=profile(c->kind);
    if(!c->qx&&!c->qz)return c->y+(top?p->height:0);
    Shape s;
    s.p=p;s.basis=orientation(c);
    V org=centre(c,&s.basis);
    pose(&s,org);
    return org.y+(top?s.upper.y:s.lower.y);
}
int compound_bottom(const Compound *c){return bound_y(c,0);}
int compound_top(const Compound *c){return bound_y(c,1);}

// A vertical ray clipped against all six faces finds the actual walkable
// height even on a side or an upturned leg. Use the centre and a ring of
// pad samples for tilted parts, and exact disc/rectangle for level ones.
static int ray(const Box *b,int x,int z,int low,int high){
    int lo=-2000,hi=2000;
    for(int i=0;i<3;i++){
        V axis=b->axes.axis[i];
        int u=(x-b->centre.x)*axis.x+(z-b->centre.z)*axis.z;
        int h=b->half[i]*Q;
        if(!axis.y){
            if(abs_i(u)>h)return INT32_MIN;
        }else{
            int a=(-h-u)/axis.y,d=(h-u)/axis.y;
            lo=max(lo,min(a,d));hi=min(hi,max(a,d));
            if(lo>hi)return INT32_MIN;
        }
    }
    lo+=b->centre.y;hi+=b->centre.y;
    return hi>low&&lo<high?hi:INT32_MIN;
}
static int probe(const Compound *c,int x,int z,int radius,int low,int high){
    const Profile *p=profile(c->kind);
    int limit=radius+p->radius+p->height;
    if(abs_i(x-c->x)>limit||abs_i(z-c->z)>limit)return INT32_MIN;
    Shape s;
    s.p=p;s.basis=orientation(c);
    pose(&s,centre(c,&s.basis));
    int best=INT32_MIN;
    for(int j=0;j<p->count;j++){
        const Box *b=s.parts+j;
        int top=b->centre.y+b->extent.y;
        if(top<=best||top<=low||b->centre.y-b->extent.y>=high||
           abs_i(x-b->centre.x)>radius+b->extent.x+1||abs_i(z-b->centre.z)>radius+b->extent.z+1)continue;
        if(s.flat){
            V d=to_local(&b->axes,(V){x-b->centre.x,0,z-b->centre.z});
            int a=max(0,abs_i(d.x)-b->half[0]),f=max(0,abs_i(d.z)-b->half[2]);
            if((!a&&!f)||sq(a)+sq(f)<sq(radius))best=top;
        }else{
            best=max(best,ray(b,x,z,low,high));
            if(!radius)continue;
            int a=radius*707/1000;
            const int dx[]={0,a,radius,a,0,-a,-radius,-a};
            const int dz[]={radius,a,0,-a,-radius,-a,0,a};
            for(int i=0;i<8;i++)best=max(best,ray(b,x+dx[i],z+dz[i],low,high));
            int u=b->centre.x-x,v=b->centre.z-z;
            if(sq(u)+sq(v)<sq(radius))best=max(best,ray(b,b->centre.x,b->centre.z,low,high));
        }
    }
    return best;
}
int compound_support(const Compound *c,int x,int z,int radius){
    return probe(c,x,z,radius,INT32_MIN,INT32_MAX);
}
int compound_hit(const Compound *c,int x,int z,int radius,int low,int high){
    return probe(c,x,z,radius,low,high)!=INT32_MIN;
}

// Each normal points from B to A. Narrow phase tests the six face normals
// and the nine edge cross products. Aligned upright parts have only five
// distinct candidate directions, by far the common case.
typedef struct { V normal,point; int depth; } Contact;
static int test_axis(const Box *a,const Box *b,V d,V n,Contact *m){
    int s=dot(n,d);
    int depth=extent(a,n)+extent(b,n)-abs_i(s);
    if(depth<0)return 0;
    if(depth<m->depth){
        m->normal=s<0?neg(n):n;
        m->depth=depth;
    }
    return 1;
}
static V feature(const Box *b,V n,V target){
    V d=sub(target,b->centre),p=b->centre;
    for(int j=0;j<3;j++){
        V v=b->axes.axis[j];
        int h=b->half[j],t=dot(v,n);
        int value=abs_i(t)<Q/200?bound(dot(d,v),h):(t<0?-h:h);
        p=add(p,scale(v,value));
    }
    return p;
}
static int overlap(const Box *a,const Box *b,int flat,Contact *hit){
    V d=sub(a->centre,b->centre);
    if(abs_i(d.x)>a->extent.x+b->extent.x||abs_i(d.z)>a->extent.z+b->extent.z||
       abs_i(d.y)>a->extent.y+b->extent.y)return 0;
    Contact m={.depth=INT32_MAX};
    if(flat){
        m.normal=d.y<0?neg(up):up;
        m.depth=a->extent.y+b->extent.y-abs_i(d.y);
    }
    for(int i=0;i<3;i+=flat?2:1){
        if(!test_axis(a,b,d,a->axes.axis[i],&m)||!test_axis(a,b,d,b->axes.axis[i],&m))return 0;
    }
    if(!flat)for(int i=0;i<3;i++)for(int j=0;j<3;j++){
        V axis=cross(a->axes.axis[i],b->axes.axis[j]);
        int64_t len2=raw(axis,axis);
        if(len2<sq(Q/256))continue;
        if(!test_axis(a,b,d,times(axis,Q,root(len2)),&m))return 0;
    }
    // Project to the closest points on both supporting features. A face
    // spans two tangent directions, an edge one, and a corner none.
    V u=feature(a,neg(m.normal),a->centre);
    V v=feature(b,m.normal,u);
    u=feature(a,neg(m.normal),v);
    m.point=times(add(u,v),1,2);
    *hit=m;return 1;
}
static int round_contact(const Box *b,V p,int radius,Contact *hit){
    V d=sub(p,b->centre);
    if(abs_i(d.x)>radius+b->extent.x||abs_i(d.y)>radius+b->extent.y||
       abs_i(d.z)>radius+b->extent.z)return 0;
    V local=to_local(&b->axes,d);
    V off={local.x-bound(local.x,b->half[0]),local.y-bound(local.y,b->half[1]),
           local.z-bound(local.z,b->half[2])};
    int64_t n=raw(off,off);
    if(n>sq(radius))return 0;
    if(n){
        int factor=n<4096?256:1;
        V axis=times(off,factor*Q,root(n*factor*factor));
        hit->normal=to_world(&b->axes,axis);
        hit->depth=radius-root(n);
    }else{
        int u=b->half[0]-abs_i(local.x),v=b->half[1]-abs_i(local.y),w=b->half[2]-abs_i(local.z);
        int i=v<=u&&v<=w?1:u<w?0:2;
        hit->normal=b->axes.axis[i];
        if(dot(d,hit->normal)<0)hit->normal=neg(hit->normal);
        hit->depth=radius+min(u,min(v,w));
    }
    hit->point=sub(p,scale(hit->normal,radius-hit->depth));
    return 1;
}

typedef struct {
    V pos,v,w;
    int inv,ground,changed;
    Shape *s;
} Motion;
typedef struct { V lever,turn; int resistance,speed; } Response;
static void move(Motion *m,V shift){
    m->pos=add(m->pos,shift);
    if(m->s)for(int i=0;i<m->s->p->count;i++){
        Box *box=m->s->parts+i;
        box->centre=add(box->centre,shift);
    }
}
// r x n is in millimetres. Transform it into the principal frame to
// apply inverse inertia, then back into world space (turn uses 1e6).
static Response response(const Motion *m,Contact hit){
    Response a={.resistance=m->inv,.speed=dot(m->v,hit.normal)};
    if(!m->s)return a;
    a.lever=cross(sub(hit.point,m->pos),hit.normal);
    if(zero(a.lever))return a;
    const V inertia=m->s->p->inertia;
    V l=to_local(&m->s->basis,a.lever);
    V k={div_near((int64_t)l.x*ONE,inertia.x),div_near((int64_t)l.y*ONE,inertia.y),
         div_near((int64_t)l.z*ONE,inertia.z)};
    a.turn=to_world(&m->s->basis,k);
    a.resistance+=div_near(raw(a.lever,a.turn)*m->inv,ONE);
    a.speed+=div_near(raw(a.lever,m->w),1000);
    return a;
}
static void apply(Motion *m,V normal,V turn,int dv){
    m->v=cap(add(m->v,scale(normal,dv)));
    if(!zero(turn))m->w=cap(add(m->w,times(turn,dv,1000)));
}
static int resolve(Motion *a,Motion *b,Contact hit,int bounce){
    Response x=response(a,hit),y=response(b,hit);
    int closing=y.speed-x.speed;
    if(hit.depth){
        int da=div_near((int64_t)hit.depth*a->inv,a->inv+b->inv);
        int db=da-hit.depth;
        if(da)move(a,scale(hit.normal,da));
        if(db)move(b,scale(hit.normal,db));
    }
    if(closing>=0&&closing<220){
        if(hit.normal.y>Q*3/4)a->ground=1;
        if(hit.normal.y< -Q*3/4)b->ground=1;
    }
    if(hit.depth||closing>0)a->changed=b->changed=1;
    if(closing<=0)return 0;
    int dv=closing+(closing>=220?div_near((int64_t)closing*bounce,1000):0);
    int denom=x.resistance+y.resistance;
    int amount=div_near((int64_t)dv*a->inv,denom);
    if(a->inv)apply(a,hit.normal,x.turn,amount);
    if(b->inv)apply(b,hit.normal,y.turn,-div_near((int64_t)dv*b->inv,denom));
    return amount;
}
static int near_wall(const Motion *a,const Solid *w){
    V lo=add(a->pos,a->s->lower),hi=add(a->pos,a->s->upper);
    return hi.x>=w->x0&&lo.x<=w->x1&&hi.z>=w->z0&&lo.z<=w->z1&&hi.y>=w->y0&&lo.y<=w->y1;
}
static int near_body(const Motion *a,const Motion *b){
    V d=sub(a->pos,b->pos);
    V lo=add(d,a->s->lower),hi=add(d,a->s->upper);
    V u=b->s->upper,l=b->s->lower;
    return hi.x>=l.x&&lo.x<=u.x&&hi.y>=l.y&&lo.y<=u.y&&hi.z>=l.z&&lo.z<=u.z;
}
static int near_sphere(const Motion *a,V point,int radius){
    V d=sub(point,a->pos);
    const V lo=a->s->lower,hi=a->s->upper;
    return d.x>=lo.x-radius&&d.x<=hi.x+radius&&d.z>=lo.z-radius&&
           d.z<=hi.z+radius&&d.y>=lo.y-radius&&d.y<=hi.y+radius;
}
// Find the centre of the supporting patch, not an arbitrary vertex.
// A tipped body touching on a corner or edge has a lever with which
// gravity can rotate it. A balanced body supported on four feet doesn't.
static V lowest(const Motion *a){
    const Shape *s=a->s;
    V sum={0};
    int low=a->pos.y+s->lower.y,count=0;
    for(int i=0;i<s->p->count;i++){
        const Box *b=s->parts+i;
        if(b->centre.y-b->extent.y>low+2)continue;
        V pt=b->centre;
        for(int j=0;j<3;j++){
            V v=b->axes.axis[j];
            int h=b->half[j];
            if(abs_i(v.y)*h>Q)pt=add(pt,scale(v,v.y>0?-h:h));
        }
        sum=add(sum,pt);count++;
    }
    V point=times(sum,1,count);
    point.y=low;
    return point;
}
static void floor_contact(Motion *a,int y){
    const Shape *s=a->s;
    int low=a->pos.y+s->lower.y;
    if(low>y)return;
    Motion fixed={0};
    V p=s->flat?(V){a->pos.x,low,a->pos.z}:lowest(a);
    int dv=resolve(a,&fixed,(Contact){up,p,y-low},95);
    if(s->flat||!dv)return;
    // Coulomb friction at the actual point of support converts sliding
    // into rotation. Limit it by normal impulse and the stopping speed.
    V r=sub(p,a->pos);
    V slip={a->v.x+div_near((int64_t)a->w.y*r.z-(int64_t)a->w.z*r.y,1000),0,
            a->v.z+div_near((int64_t)a->w.x*r.y-(int64_t)a->w.y*r.x,1000)};
    int speed=root(raw(slip,slip));
    if(speed>10){
        V n=times(neg(slip),Q,speed);
        Response t=response(a,(Contact){n,p,0});
        int stick=div_near((int64_t)speed*a->inv,t.resistance);
        int slide=div_near((int64_t)dv*s->p->friction,9840);
        apply(a,n,t.turn,min(stick,slide));
    }
}
static void fixed(Motion *a,const Solid *walls,int nwall){
    const Shape *s=a->s;
    Motion anchor={0};
    for(int i=nwall-1;i>=0;i--){
        const Solid *w=walls+i;
        if(!near_wall(a,w))continue;
        V lo=add(a->pos,s->lower),hi=add(a->pos,s->upper);
        if(lo.x>=w->x0&&hi.x<=w->x1&&lo.z>=w->z0&&hi.z<=w->z1&&lo.y>=w->y1-60){
            floor_contact(a,w->y1);
            continue;
        }
        Box b=wall(w);
        for(int k=0;k<s->p->count;k++){
            Contact hit;
            if(overlap(s->parts+k,&b,s->flat,&hit))resolve(a,&anchor,hit,110);
        }
    }
    floor_contact(a,0);
}
static void pair_contact(Motion *a,Motion *b){
    if(!near_body(a,b))return;
    const Shape *s=a->s,*t=b->s;
    int flat=s->flat&&t->flat;
    // Aggregate simultaneous flat feet into one vertical manifold.
    // The centre of pressure follows the supported mass when balanced.
    if(flat){
        Motion *upper=a->pos.y>b->pos.y?a:b,*lower=upper==a?b:a;
        int depth=lower->pos.y+lower->s->upper.y-upper->pos.y-upper->s->lower.y;
        if(depth>=0&&depth<=55){
            V p={0};int n=0;
            for(int j=0;j<s->p->count;j++)for(int k=0;k<t->p->count;k++){
                Contact hit;
                if(overlap(s->parts+j,t->parts+k,1,&hit)&&abs_i(hit.normal.y)==Q){
                    p=add(p,hit.point);n++;
                }
            }
            if(n){
                p=times(p,1,n);
                if(n>=3||abs_i(p.x-upper->pos.x)+abs_i(p.z-upper->pos.z)<70){
                    p.x=upper->pos.x;p.z=upper->pos.z;
                }
                resolve(upper,lower,(Contact){up,p,depth},125);
                return;
            }
        }
    }
    for(int j=0;j<s->p->count;j++)for(int k=0;k<t->p->count;k++){
        Contact hit;
        if(overlap(s->parts+j,t->parts+k,flat,&hit))resolve(a,b,hit,125);
    }
}
static void sphere(Motion *a,const Surface *material,Motion *b){
    const Shape *s=b->s;
    if(!near_sphere(b,a->pos,material->radius))return;
    for(int j=0;j<s->p->count;j++){
        Contact hit;
        if(round_contact(s->parts+j,a->pos,material->radius,&hit))resolve(a,b,hit,material->bounce);
    }
}
static void constrain_sphere(Motion *a,const Surface *prop,const Solid *walls,int nwall){
    Motion anchor={0};
    int r=prop->radius;
    for(int j=nwall-1;j>=0;j--){
        const Solid *w=walls+j;
        if(a->pos.x<w->x0-r||a->pos.x>w->x1+r||a->pos.z<w->z0-r||
           a->pos.z>w->z1+r||a->pos.y+r<w->y0||a->pos.y-r>w->y1)continue;
        Box box=wall(w);
        Contact hit;
        if(round_contact(&box,a->pos,r,&hit))resolve(a,&anchor,hit,prop->bounce);
    }
    if(a->pos.y<=r)resolve(a,&anchor,(Contact){up,{0},r-a->pos.y},prop->bounce);
}

// A vertical kinematic cylinder against an oriented part. Alternate
// nearest points between its axis segment and the box. Maintain the
// cylinder's flat foot boundary so standing on a seat leaves it free.
static int cylinder(const Box *box,V p,int r,int base,int top,Contact *hit){
    const V half=box->extent,mid=box->centre;
    if(base>=mid.y+half.y||top<=mid.y-half.y||
       abs_i(p.x-mid.x)>r+half.x||abs_i(p.z-mid.z)>r+half.z)return 0;
    p.y=max(base,min(mid.y,top));
    V nearest={0};
    for(int k=0;k<4;k++){
        V local=to_local(&box->axes,sub(p,mid));
        local.x=bound(local.x,box->half[0]);local.y=bound(local.y,box->half[1]);
        local.z=bound(local.z,box->half[2]);
        nearest=add(mid,to_world(&box->axes,local));
        int h=max(base,min(nearest.y,top));
        if(h==p.y)break;
        p.y=h;
    }
    V d=sub(p,nearest);
    d.y=0;
    int64_t size=raw(d,d);
    if(size>sq(r))return 0;
    if(size){
        int factor=size<4096?256:1;
        hit->normal=times(d,Q*factor,root(size*factor*factor));
        hit->depth=r-root(size);
        hit->point=nearest;
    }else{
        int closest=INT32_MAX;
        for(int j=0;j<3;j++){
            V v=box->axes.axis[j];
            int s=dot(v,sub(p,mid));
            int depth=box->half[j]-abs_i(s);
            if(abs_i(v.y)>Q*4/5||depth>=closest)continue;
            closest=depth;v.y=0;
            hit->normal=times(v,s<0?-Q:Q,root(raw(v,v)));
        }
        if(closest==INT32_MAX)return 0;
        hit->point=p;
        hit->depth=r+closest;
    }
    return 1;
}
static void pusher(Motion *m,const Pusher *p,int feet,int t){
    const Shape *s=m->s;
    if(!p->radius||feet>=m->pos.y+s->upper.y||feet+p->height<=m->pos.y+s->lower.y)return;
    Motion mover={.pos={p->x+div_near((int64_t)p->vx*t,HZ),feet,p->z+div_near((int64_t)p->vz*t,HZ)},
                  .v={bound(p->vx,LIMIT),0,bound(p->vz,LIMIT)}};
    V d=sub(mover.pos,m->pos);
    if(d.x>s->upper.x+p->radius||d.x<s->lower.x-p->radius||
       d.z>s->upper.z+p->radius||d.z<s->lower.z-p->radius)return;
    // On a leap the paws tuck beneath the wider torso. Leave 35 mm of
    // sole compliance for the support solver, so a slight tilt under a
    // planted paw doesn't turn into a full-width sideways shove.
    int waist=feet?feet+min(245,p->height/3):0;
    Contact best={.depth=-1};
    for(int k=0;k<s->p->count;k++){
        Contact hit;
        const Box *box=s->parts+k;
        if(cylinder(box,mover.pos,p->radius,waist,feet+p->height,&hit)&&hit.depth>best.depth)
            best=hit;
        if(feet&&feet+35<waist&&cylinder(box,mover.pos,p->radius/2,feet+35,waist,&hit)&&
           hit.depth>best.depth)
            best=hit;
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
    if(v<=loss)m->v.x=m->v.z=0;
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
// A splayed leg or an offset handle can settle on a face that is not
// parallel to any body axis. Test whether gravity falls strictly inside
// the convex hull of the floor contacts. Allow a few millimetres for
// rounding at the vertices. A single edge or corner must keep tipping.
static int balanced(const Motion *a){
    const Shape *s=a->s;
    if(a->pos.y+s->lower.y!=0)return 0;
    V pad[8*PARTS];
    int count=0;
    for(int k=0;k<s->p->count;k++){
        const Box *b=s->parts+k;
        if(b->centre.y-b->extent.y>4)continue;
        V r[3];
        for(int j=0;j<3;j++)r[j]=scale(b->axes.axis[j],b->half[j]);
        for(int i=0;i<8;i++){
            V v=b->centre;
            for(int j=0;j<3;j++)v=(i>>j)&1?add(v,r[j]):sub(v,r[j]);
            if(v.y<=4&&(v.x!=a->pos.x||v.z!=a->pos.z))pad[count++]=sub(v,a->pos);
        }
    }
    // A line through the centre and any contact must split the rest.
    for(int i=0;i<count;i++){
        int sides=0;
        for(int j=0;j<count&&sides!=3;j++){
            int cross2=pad[i].x*pad[j].z-pad[i].z*pad[j].x;
            if(cross2)sides|=cross2>0?1:2;
        }
        if(sides!=3)return 0;
    }
    return count>=3;
}
// A body initially balanced on just one corner still needs gravity to
// rotate it. Admit the numerical dead band only on a near-level face.
static int supported(const Motion *a){
    if(!zero(a->v)||!zero(a->w)||a->pos.y+a->s->lower.y)return 0;
    const V *r=a->s->basis.axis;
    return max(abs_i(r[0].y),max(abs_i(r[1].y),abs_i(r[2].y)))>=Q-3||
        (a->s->p>=furniture+CRATE&&balanced(a));
}
// Only the implicit, stationary floor can keep an island asleep. Recheck
// every boundary and moving body on each call. A missing support, new
// object, throw or approaching foot wakes it without a cached sleep bit.
// Sweep pushers through the complete tick, including the last substep.
static int resting(const Motion *wood,int n,const Solid *boxes,int nwall,
                   const Pusher *pushers,int nmover,const Body *balls,
                   const Surface *properties,int nball){
    for(int i=0;i<n;i++)if(!supported(wood+i))return 0;
    for(int i=0;i<n;i++){
        const Motion *a=wood+i;
        for(int j=i+1;j<n;j++)if(near_body(a,wood+j))return 0;
        for(int j=0;j<nwall;j++)if(near_wall(a,boxes+j))return 0;
        for(int j=0;j<nball;j++){
            V ball={balls[j].x,balls[j].y,balls[j].z};
            if(near_sphere(a,ball,properties[j].radius))return 0;
        }
        for(int j=0;j<nmover;j++){
            const Pusher *m=pushers+j;
            if(m->vx< -100000||m->vx>100000||m->vz< -100000||m->vz>100000)return 0;
            int dx=m->x-a->pos.x,dz=m->z-a->pos.z;
            int r=m->radius+max(abs_i(m->vx),abs_i(m->vz))/60+1;
            if(dx>=a->s->lower.x-r&&dx<=a->s->upper.x+r&&
               dz>=a->s->lower.z-r&&dz<=a->s->upper.z+r)return 0;
        }
    }
    return 1;
}

static void advance(Motion *m,Compound *c,int *r){
    Shape *s=m->s;
    if(supported(m))return;
    m->ground=0;
    m->v.y=max(-LIMIT,m->v.y-41);
    V shift={integrate(r,m->v.x),integrate(r+1,m->v.y),integrate(r+2,m->v.z)};
    if(!zero(m->w)){
        m->pos=add(m->pos,shift);
        rotate(c,m->w);
        c->yaw=wrap(c->yaw+integrate(r+3,m->w.y));
        s->basis=orientation(c);
        pose(s,m->pos);
    }else if(!zero(shift))move(m,shift);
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
        if(!compound_valid(c+i))return;
        shape[i].p=p;shape[i].basis=orientation(c+i);
        const Compound *a=c+i;
        wood[i]=(Motion){.pos=centre(a,&shape[i].basis),.v=cap((V){a->vx,a->vy,a->vz}),
                          .w=cap((V){a->wx,a->spin,a->wz}),.inv=MASS/p->mass,.s=shape+i};
        pose(shape+i,wood[i].pos);
    }
    for(int i=0;i<nball;i++){
        const Body *b=balls+i;
        if(properties[i].mass<1||properties[i].mass>100000||properties[i].radius<1||
           properties[i].radius>1000)return;
        round[i]=(Motion){.pos={b->x,b->y,b->z},.v={b->vx,b->vy,b->vz},.inv=MASS/properties[i].mass};
    }
    if(resting(wood,n,boxes,nwall,pushers,nmover,balls,properties,nball))return;
    for(int t=1;t<=SUB;t++){
        for(int i=0;i<n;i++){
            Motion *a=wood+i;
            advance(a,c+i,residual[i]);
            for(int j=0;j<nmover;j++)pusher(a,pushers+j,feet?feet[j]:0,t);
        }
        for(int pass=0;pass<3;pass++){
            for(int i=0;i<n;i++){
                for(int j=i+1;j<n;j++)pair_contact(wood+i,wood+j);
                for(int j=0;j<nball;j++)sphere(round+j,properties+j,wood+i);
                // A stationary sleeper on the implicit floor still sees
                // each potential pair. Only repeated wall sweeps can go.
                if((t==1&&!pass)||wood[i].changed||!wood[i].ground)
                    fixed(wood+i,boxes,nwall);
            }
            for(int j=0;j<nball;j++)if(round[j].changed)
                constrain_sphere(round+j,properties+j,boxes,nwall);
        }
    }
    for(int i=0;i<n;i++){
        Motion *a=wood+i;
        const Profile *p=a->s->p;
        if(a->ground){
            drag(a,p->friction/60);
            a->w.y=diminish(a->w.y,p->friction*1000/(p->radius*60));
            a->w.x=diminish(a->w.x,33);
            a->w.z=diminish(a->w.z,33);
            if(abs_i(a->v.y)<30)a->v.y=0;
            if(abs_i(a->w.y)<30)a->w.y=0;
            if(p>=furniture+CRATE&&!a->v.x&&!a->v.z&&!a->w.y&&abs_i(a->v.y)<=82&&
               abs_i(a->w.x)<125&&abs_i(a->w.z)<125&&balanced(a)){
                a->v.y=a->w.x=a->w.z=0;
            }
        }
        Compound *b=c+i;
        V base=sub(a->pos,to_world(&a->s->basis,(V){p->cx,p->com,0}));
        b->x=base.x;b->z=base.z;b->y=base.y;
        b->vx=a->v.x;b->vz=a->v.z;b->vy=a->v.y;
        b->wx=a->w.x;b->spin=a->w.y;b->wz=a->w.z;
    }
    for(int i=0;i<nball;i++)if(round[i].changed){
        Motion *m=round+i;
        Body *b=balls+i;
        if(m->ground&&abs_i(m->v.y)<30){
            m->v.y=0;
            drag(m,properties[i].drag/60);
        }
        if(b->x!=m->pos.x||b->z!=m->pos.z||b->y!=m->pos.y||!zero(m->v))b->sleep=0;
        b->x=m->pos.x;b->z=m->pos.z;b->y=m->pos.y;
        b->vx=m->v.x;b->vz=m->v.z;b->vy=m->v.y;
    }
}
