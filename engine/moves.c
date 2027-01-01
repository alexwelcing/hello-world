// Fixed-step action motor. The island owns translation, support and gravity.
// There are no animation callbacks, host timers or latent input repeats.
#include "internal.h"
#include <string.h>

enum { HEIGHT=780, RADIUS=365, MASK=(1<<THINGS)-1 };
static int min(int a,int b){return a<b?a:b;}
static int max(int a,int b){return a>b?a:b;}
static int clamp(int x,int n){return max(-n,min(n,x));}
static int square(int n){return n*n;}
static int near(int x,int r){return x>=-r&&x<=r;}
static int length(int x,int z){
    int d=square(x)+square(z),r=0;
    for(int b=4096;b;b>>=1)if(square(r+b)<=d)r+=b;
    return r;
}
static int grounded(const Handler *h){return !h->vy&&(!h->y||h->support);}
static int windup(int i,int kind){return (kind==TAIL_SWEEP?10:7)+3*i;}
static int recovery(int i,int kind){
    return (kind==PLUNGE?16:kind==TAIL_SWEEP?12:10)+4*i;
}
static int rotation(int i){return 24+4*i;}
static int boost(int i){return max(0,practice_level(i)-3);}

static int cooldown(int i,int kind){
    return recovery(i,kind)+(kind>=TAIL_SWEEP?49:27)-2*boost(i);
}
// Leaving a site removes the local motor. The resident still owns the
// last reward's timestamp, so reentering cannot clear a recent cooldown.
static int remaining(int i){
    const Resident *r=g.residents+i;
    if(!r->latest_skill)return 0;
    int64_t age=((int64_t)g.tick-r->award_tick)*3+g.substep-r->award_substep;
    // move_begin decrements the timer before returning this frame.
    return age>=69?0:max(0,cooldown(i,r->latest_skill)-(int)age+1);
}

static int ready(const Move *m,const Handler *h,int i){
    if(!practice_live()||m->cooldown||m->queued)return 0;
    if(m->stage==AT_REST)return grounded(h)?5:0;
    if(m->stage==RECOVERY||(m->kind!=LEAP&&m->kind!=DOUBLE_LEAP))return 0;
    int level=practice_level(i);
    return (level>=2&&m->kind==LEAP?2:0)|(level>=3?8:0);
}
int move_get(int i,int k){
    if((unsigned)i>1||(unsigned)k>7||!practice_enabled())return 0;
    const Move *m=g.move+i;
    const Handler *h=g.walk.site?g.atlas.actor+i:g.handling.actor+i;
    switch(k){
    case 0:return m->kind;
    case 1:return m->stage;
    case 2:return m->span?min(1000,m->age*1000/m->span):0;
    case 3:return ready(m,h,i);
    case 4:return m->cooldown;
    case 5:return m->contacts;
    case 6:return m->automatic;
    default:return m->queued;
    }
}
void moves_idle(void){memset(g.move,0,sizeof g.move);}

// Clip the actor to the lowest intersecting roof, including the header
// when their horizontal momentum carries them into an open doorway.
static void overhead(const MoveSpace *a,const Playmate *p,Handler *h){
    for(int j=0;j<a->n;j++){
        const Solid *w=a->walls+j;
        if(w->y0<HEIGHT||w->y0>=h->y+HEIGHT)continue;
        int x=max(0,max(w->x0-p->x,p->x-w->x1));
        int z=max(0,max(w->z0-p->z,p->z-w->z1));
        if(x>=RADIUS||z>=RADIUS||square(x)+square(z)>=square(RADIUS))continue;
        h->y=w->y0-HEIGHT;
        h->vy=min(0,h->vy);
        h->support=0;
    }
}
// Slab clip in [0,1]. Use wide products because road coordinates can
// exceed half a kilometre even for very short local contacts.
static int clip(int x,int d,int a,int b,int *lo,int *hi){
    if(!d)return x>=a&&x<=b;
    int64_t start=(int64_t)(a-x)*65536/d,end=(int64_t)(b-x)*65536/d;
    if(d<0){int64_t t=start;start=end;end=t;}
    if(start>*hi||end<*lo)return 0;
    if(start>*lo)*lo=(int)start;
    if(end<*hi)*hi=(int)end;
    return 1;
}
static int visible(const MoveSpace *a,const Playmate *p,int y,int dx,int dz){
    for(int j=0;j<a->n;j++){
        const Solid *w=a->walls+j;
        int lo=0,hi=65536;
        if(y>=w->y0&&y<=w->y1&&clip(p->x,dx,w->x0,w->x1,&lo,&hi)&&
            clip(p->z,dz,w->z0,w->z1,&lo,&hi))return 0;
    }
    return 1;
}
// Bhaskara's half-turn approximation at fixed motor samples. Its cardinal
// axes are exact and no platform trigonometry enters contact decisions.
static int sine(int t,int period){
    t%=period;
    int half=period/2,sign=1;
    if(t>=half){sign=-1;t-=half;}
    int product=t*(half-t);
    return sign*16000*product/(5*half*half-4*product);
}
static int overlaps(const MoveSpace *a,int k,int x,int z,int r,int low,int high){
    if(k>=ITEMS)return compound_hit(a->pieces+k-ITEMS,x,z,r,low,high);
    const Body *b=a->balls+k;
    int radius=a->material[k].radius;
    return b->y+radius>low&&b->y-radius<high&&
        square(b->x-x)+square(b->z-z)<square(radius+r);
}
static int available(const MoveSpace *a,int k){
    return (a->mask&(1<<k))&&a->actors[0].held!=k+1&&a->actors[1].held!=k+1;
}
// A sweep uses a rotating chain of short cylinders. A plunge uses a
// shallow disc on the landing plane. Test each actual part of a tipped
// object before applying a radial or tangential impulse, once per move.
static void contact(const MoveSpace *a,const Playmate *p,int i){
    Move *m=g.move+i;
    int y=a->actors[i].y,dive=m->kind==PLUNGE,ux=0,uz=0;
    if(!dive){
        int sn=sine(m->age,m->span),cs=sine(m->age+m->span/4,m->span);
        ux=(-cs*m->facing_x-sn*m->facing_z)/1000;
        uz=(sn*m->facing_x-cs*m->facing_z)/1000;
    }
    int power=4020+510*i+140*boost(i);
    if(dive)power+=min(1300,max(0,m->peak-y)/2);
    for(int k=0;k<THINGS;k++){
        if(!available(a,k)||(m->struck&(1<<k)))continue;
        Compound *c=k>=ITEMS?a->pieces+k-ITEMS:NULL;
        Body *b=c?NULL:a->balls+k;
        int dx=(c?c->x:b->x)-p->x,dz=(c?c->z:b->z)-p->z;
        if(!near(dx,2700)||!near(dz,2700))continue;
        if(dive){
            if(!overlaps(a,k,p->x,p->z,1470,-95+y,330+y))continue;
        }else{
            int hit=0;
            for(int r=440;r<=1190&&!hit;r+=250)
                hit=overlaps(a,k,p->x+ux*r/1000,p->z+uz*r/1000,193,y+23,y+525);
            if(!hit)continue;
        }
        if(!visible(a,p,y+194,dx,dz))continue;
        int d=max(1,length(dx,dz));
        int nx=dx*1000/d,nz=dz*1000/d;
        int mass=c?compound_mass(c->kind):a->material[k].mass;
        int impulse=power*4700/(4600+mass);
        if(dive)impulse=impulse*max(280,1250-d/2)/1000;
        int vx=impulse*(dive?nx:((nx*3+nz*4)/5))/1000;
        int vz=impulse*(dive?nz:((nz*3-nx*4)/5))/1000;
        int lift=dive?impulse*3/5:impulse/4;
        if(c){
            c->vx=clamp(c->vx+vx,6000);
            c->vz=clamp(c->vz+vz,6000);
            c->vy=clamp(c->vy+lift,6000);
            c->wx=clamp(c->wx+vz/2,6000);
            c->wz=clamp(c->wz-vx/2,6000);
            if(!dive)c->spin=clamp(c->spin+impulse,6000);
        }else{
            b->vx=clamp(b->vx+vx,6000);
            b->vz=clamp(b->vz+vz,6000);
            b->vy=clamp(b->vy+lift,6000);
            b->sleep=0;
        }
        m->struck|=1<<k;
        ++m->contacts;
    }
}

// Predict only the pose clock against bare ground. The shared land()
// solver advances the real trajectory and can end it on any support.
static int flight(int y,int vy){
    for(int t=1;t<180;t++){
        vy-=164;
        y+=vy/60;
        if(y<=0&&vy<=0)return t;
    }
    return 180;
}
static void start(Move *m,const Handler *h,int i,int kind,int automatic){
    int d=length(h->aim_x,h->aim_z);
    *m=(Move){.kind=kind,.stage=WINDUP,.span=windup(i,kind),.automatic=automatic,
        .facing_x=d?h->aim_x*1000/d:0,.facing_z=d?h->aim_z*1000/d:1000};
}
static void airborne(Move *m,Handler *h,int kind){
    m->kind=kind;m->age=0;m->stage=ACTIVE;
    // Retain any buffered second input across takeoff.
    if(kind!=LEAP)m->queued=0;
    m->span=flight(h->y,h->vy);
}
static void complete(int i,const Handler *h){
    Move *m=g.move+i;
    int skill=m->kind==PLUNGE?3:m->kind==TAIL_SWEEP?2:m->kind-1;
    int bonus=m->contacts+(h->support?1:0);
    m->stage=RECOVERY;m->age=0;m->queued=0;
    m->span=recovery(i,m->kind);
    practice_reward(i,skill,min(3,bonus));
    m->cooldown=cooldown(i,m->kind);
}
// Residents favour different motions. A nearby loose item gives Brin a
// reason to spin, Pip favours a running leap. Never commandeer a grip.
static int nearby(const MoveSpace *a,const Playmate *p){
    for(int k=0;k<THINGS;k++){
        if(!available(a,k))continue;
        int x=(k<ITEMS?a->balls[k].x:a->pieces[k-ITEMS].x)-p->x;
        int z=(k<ITEMS?a->balls[k].z:a->pieces[k-ITEMS].z)-p->z;
        if(near(x,1360)&&near(z,1360)&&square(x)+square(z)<square(1360)&&
           visible(a,p,194,x,z))return 1;
    }
    return 0;
}
int move_begin(const MoveSpace *a,Playmate *p,int i,int intent){
    if(!practice_enabled())return 0;
    Handler *h=a->actors+i;
    Move *m=g.move+i;
    if(!m->stage&&!m->rest&&!m->cooldown)m->cooldown=remaining(i);
    int options=ready(m,h,i);
    if(m->cooldown)--m->cooldown;
    if(m->stage!=AT_REST){
        ++m->age;
        if(m->stage==RECOVERY&&m->age>=m->span){
            *m=(Move){.cooldown=m->cooldown,.contacts=m->contacts,.struck=m->struck};
        }else if(m->stage==ACTIVE&&m->kind==TAIL_SWEEP&&m->age>=m->span){
            complete(i,h);
        }else if(m->stage==WINDUP&&m->age>=m->span){
            if(m->kind==TAIL_SWEEP){
                m->age=0;m->stage=ACTIVE;m->span=rotation(i);
            }else if(grounded(h)){
                takeoff(h,p,a->pieces,4360-240*i+80*boost(i));
                airborne(m,h,LEAP);
            }else{
                // A moving platform slid out from under the crouch.
                *m=(Move){0};return 0;
            }
        }
    }
    int request=intent==MOVE_JUMP+4*i?(options&1?1:2):
        intent==MOVE_SWEEP+4*i?4:intent==MOVE_DIVE+4*i?8:0;
    if(request&options){
        g.events|=ACCEPT;
        if(request==1||request==4)start(m,h,i,request==1?LEAP:TAIL_SWEEP,0);
        else{m->queued=request==2?DOUBLE_LEAP:PLUNGE;m->automatic=0;}
    }else if(m->stage==AT_REST&&practice_live()){
        if(m->rest<900)++m->rest;
        int wait=540+160*i-g.residents[i].temperament/9;
        if((options&1)&&m->rest>=wait&&!h->held&&intent==NONE){
            int sweep=nearby(a,p)&&(i||(!p->vx&&!p->vz));
            start(m,h,i,sweep?TAIL_SWEEP:LEAP,1);
        }
    }
    if(m->stage==AT_REST)return 0;
    if(m->stage==ACTIVE&&m->kind!=TAIL_SWEEP){
        if(m->automatic&&practice_live()&&m->age==17){
            if((options&8)&&nearby(a,p))m->queued=PLUNGE;
            else if(options&2)m->queued=DOUBLE_LEAP;
        }
        if(m->queued&&m->age>=(m->queued==DOUBLE_LEAP?14:20)&&!grounded(h)){
            int kind=m->queued;
            h->vy=kind==PLUNGE?-5760-430*i:3920-190*i+90*boost(i);
            airborne(m,h,kind);
        }
    }
    // Brake the local controller under a planted strike or recovery. A
    // travelling walker remains driven by the continuous route motor.
    if(!g.walk.site&&(m->kind==TAIL_SWEEP||m->stage==RECOVERY)){
        p->vx=p->vx*3/4;p->vz=p->vz*3/4;
    }
    return 1;
}
void move_finish(const MoveSpace *a,Playmate *p,int i){
    Move *m=g.move+i;
    if(m->stage!=ACTIVE)return;
    Handler *h=a->actors+i;
    overhead(a,p,h);
    if(m->kind==TAIL_SWEEP){contact(a,p,i);return;}
    m->peak=max(h->y,m->peak);
    if(!grounded(h))return;
    if(m->kind==PLUNGE)contact(a,p,i);
    complete(i,h);
}

static int valid(const Garden *s,int i){
    const Move *m=s->move+i;
    int level=practice_level_of(s,i);
    if((unsigned)m->kind>PLUNGE||(unsigned)m->stage>RECOVERY||
       (unsigned)m->age>=180||(unsigned)m->span>180||(unsigned)m->rest>900||
       (unsigned)m->cooldown>69||(unsigned)m->struck>MASK||(unsigned)m->peak>6020||
       !near(m->facing_x,1000)||!near(m->facing_z,1000)||(unsigned)m->automatic>1)return 0;
    int count=0;
    for(int bits=m->struck;bits;bits>>=1)count+=bits&1;
    if(m->contacts!=count)return 0;
    if(m->stage==AT_REST)return !m->kind&&!m->age&&!m->span&&!m->automatic&&
        !m->queued&&!m->facing_x&&!m->facing_z&&!m->peak;
    if(!m->kind||m->rest||!m->span||(!m->facing_x&&!m->facing_z))return 0;
    if((m->kind==DOUBLE_LEAP||m->queued==DOUBLE_LEAP)&&level<2)return 0;
    if((m->kind==PLUNGE||m->queued==PLUNGE)&&level<3)return 0;
    if(m->queued){
        if(m->queued!=DOUBLE_LEAP&&m->queued!=PLUNGE)return 0;
        if(m->kind!=LEAP&&(m->kind!=DOUBLE_LEAP||m->queued!=PLUNGE))return 0;
    }
    if(m->contacts&&m->kind!=TAIL_SWEEP&&m->kind!=PLUNGE)return 0;
    if(m->kind==TAIL_SWEEP&&m->peak)return 0;
    if(m->stage==RECOVERY)return !m->queued&&m->span==recovery(i,m->kind)&&
        m->age<m->span&&m->cooldown>m->span-m->age;
    if(m->cooldown)return 0;
    if(m->stage==WINDUP)return (m->kind==LEAP||m->kind==TAIL_SWEEP)&&
        !m->peak&&!m->contacts&&m->span==windup(i,m->kind)&&m->age<m->span;
    if(m->kind==TAIL_SWEEP)return m->span==rotation(i)&&m->age<m->span;
    const Handler *h=s->walk.site?s->atlas.actor+i:s->handling.actor+i;
    // Bound the raw handler before projecting the remaining arc. A ceiling
    // may end the flight early but never extends it past bare-ground time.
    if(m->contacts || grounded(h) || (unsigned)h->y>(unsigned)m->peak ||
       !near(h->vy,18000) || h->support || m->age>=m->span)return 0;
    return m->age+flight(h->y,h->vy)<=m->span;
}
int moves_valid(const Garden *s){
    static const Move empty[2];
    if(!s->practice)return !memcmp(s->move,empty,sizeof empty);
    return (s->practice==1||s->practice==2)&&valid(s,0)&&valid(s,1);
}
