// A survey station or an undirected leg owns the resting state of each
// object. Only the current island advances. Controllers and poses share
// the den's contact law; no room name or animation clock drives a contact.
#include "trail.h"
#include "survey.h"
#include <math.h>
#include <string.h>
#include <limits.h>

typedef struct {int i,j,slot,x,z,yaw,id,kind;} Creation;
#include "catalog.h"

static int near(int n,int r){return n>=-r&&n<=r;}
static int sq(int a){return a*a;}
static int min(int a,int b){return a<b?a:b;}
static int max(int a,int b){return a>b?a:b;}
static void bump(int *n){if(*n<MAX_TICK)++*n;}
static int round_i(double a){return (int)floor(a+.5);}
static int live(const Patch *p,int k){return (p->mask>>k)&1;}
static int form(int k){return (k-ITEMS)%3+1;}
static Patch key(const FarmWalk *w){
    FarmWalk copy=*w;
    trail_origin(&copy);
    const struct Trail *p=&copy.path;
    if(!travelling(p->phase))return (Patch){.i=p->i,.j=p->j};
    if(p->j>p->to_j)return (Patch){.road=1,.i=p->i,.j=p->j,.u=p->to_i,.v=p->to_j};
    return (Patch){.road=1,.i=p->to_i,.j=p->to_j,.u=p->i,.v=p->j};
}
static int same(const Patch *a,const Patch *b){
    return a->road==b->road&&a->i==b->i&&a->j==b->j&&a->u==b->u&&a->v==b->v;
}
static int dx(const Patch *p){return p->road?(g.walk.path.i-p->i)*32000:0;}
static int dz(const Patch *p){return p->road?(g.walk.path.j-p->j)*32000:0;}
static Patch *active(void){return g.atlas.active?g.atlas.records+g.atlas.active-1:NULL;}
static uint32_t mix(uint32_t x){
    x=(x^(x>>16))*0x7feb352du;
    x=(x^(x>>15))*0x846ca68bu;
    return x^(x>>16);
}
static uint32_t hash(const Patch *p){
    return mix((unsigned)p->i)^mix((unsigned)p->j+13u)^mix((unsigned)p->u+71u)^mix((unsigned)p->v+107u);
}
// Shared with the landscape generator. Applications may visit the same
// road from either end, so use its canonical key for the local trade.
int garden_stead(int i,int j){
    uint32_t n=(uint32_t)i*2654435761u^(uint32_t)j*2246822519u^0x68495031u;
    n=(n^(n>>16))*0x7feb352du;
    return (int)((n^(n>>15))%6u);
}
static int local_kind(const Patch *p,int k){
    // Keep the starting district and some traditional farm furniture.
    if((near(p->i,63)&&near(p->j,63))||!(hash(p)&1u))return form(k);
    return trades[garden_stead(p->i,p->j)][form(k)-1];
}
// The generator sorts by signed (i,j,slot). No linear scan of distant
// properties when streaming a new site or opening the field guide.
enum { NCREATIONS=sizeof creations/sizeof *creations };
static int first_creation(int i,int j){
    int lo=0,hi=NCREATIONS;
    while(lo<hi){
        int mid=lo+(hi-lo)/2;
        const Creation *at=creations+mid;
        if(at->i<i||(at->i==i&&at->j<j))lo=mid+1;
        else hi=mid;
    }
    return lo;
}
// Stable IDs are independent of sort order, region and the current
// carrying slot. The second index makes each save lookup logarithmic.
static int by_id(int id){
    int lo=0,hi=NCREATIONS;
    while(lo<hi){
        int mid=lo+(hi-lo)/2,t=by_identity[mid];
        if(creations[t].id==id)return t;
        if(creations[t].id<id)lo=mid+1;
        else hi=mid;
    }
    return -1;
}
int garden_card(int address){
    if(address<0x40000000)return 0;
    int i=((address>>15)&32767)-16384,j=(address&32767)-16384;
    int t=first_creation(i,j);
    if(t==NCREATIONS||creations[t].i!=i||creations[t].j!=j)return 0;
    return creations[t].slot;
}
int garden_address(int patch){
    if(patch==-1)return g.atlas.count;
    if((unsigned)patch>=(unsigned)g.atlas.count)return 0;
    const Patch *p=g.atlas.records+patch;
    if(p->road||p->i<-16384||p->i>16383||p->j<-16384||p->j>16383)return 0;
    return 0x40000000|((p->i+16384)<<15)|(p->j+16384);
}
// Catalogue placements are initial conditions only. Never respawn a
// published load after it crosses an island boundary.
static void seed(Patch *p,int serial){
    unsigned h=hash(p);
    if(!p->road){
        physics_seed(p->ball,p->i,p->j);
        for(int k=0;k<2;k++){
            Collection *c=g.physics.farm+k;
            if(c->valid&&c->i==p->i&&c->j==p->j)memcpy(p->ball,c->item,sizeof p->ball);
        }
        p->mask=7;
    }
    int first=p->road?NCREATIONS:first_creation(p->i,p->j);
    int published=first<NCREATIONS&&creations[first].i==p->i&&creations[first].j==p->j;
    for(int k=0;k<5;k++){
        int x,z;
        h=mix(h+113u);
        if(p->road){
            const int order[]={3,5,1,6,2};
            trail_anchor(&g.walk,order[k],7,&x,&z);
            x+=dx(p);z+=dz(p);
        }else{
            const int xs[]={570,-550,230,215,-125};
            const int zs[]={-3490,-1340,5690,7670,9390};
            x=xs[k];z=zs[k];
        }
        x+=(int)(h%301)-150;
        // Retain the existing neighbours of authored placements.
        int kind=published?form(k+ITEMS):local_kind(p,k+ITEMS);
        p->piece[k]=(Compound){.kind=kind,.x=x,.z=z,.yaw=(int)(h%6283)};
        p->mask|=1<<(k+ITEMS);
    }
    for(int k=0;k<THINGS;k++)if(live(p,k))p->id[k]=serial*THINGS+k+1;
    for(int j=first;j<NCREATIONS;j++){
        const Creation *a=creations+j;
        if(a->i!=p->i||a->j!=p->j)break;
        int k=a->slot-1;
        p->piece[k-ITEMS]=(Compound){.kind=a->kind,.x=a->x,.z=a->z,.yaw=a->yaw};
        p->mask|=1<<k;p->id[k]=a->id;
    }
}
static void drop(Handler *h){
    if(h->held)bump(&h->placed);
    h->held=h->strain=h->target=h->task=h->time=0;
    h->until=46;
}
void atlas_leave(void){
    g.atlas.active=0;
    memset(g.atlas.actor,0,sizeof g.atlas.actor);
}
static void turn(int *x,int *z,double c,double s,int limit){
    int a=*x,b=*z;
    *x=max(-limit,min(limit,round_i(a*c+b*s)));
    *z=max(-limit,min(limit,round_i(b*c-a*s)));
}
// The threshold and road have different axes. Transform the grasp
// around the resident instead of retaining a world-sized translation.
static void transfer(Patch *old,Patch *p,int i){
    Handler *h=g.atlas.actor+i;
    h->support=h->target=h->task=h->last=0;
    h->tx=h->tz=0;
    if(!h->held)return;
    int a=h->held-1,b=a;
    if(live(p,b)&&(b==5||b==8))b=13-b;
    if(live(p,b)){drop(h);return;}
    Lot lot;
    double angle=0;
    if(!old->road&&survey(old->i,old->j,&lot,NULL))angle=lot.yaw;
    if(!p->road&&survey(p->i,p->j,&lot,NULL))angle=-lot.yaw;
    double c=cos(angle),s=sin(angle);
    turn(&h->aim_x,&h->aim_z,c,s,1000);
    int x=g.walk.agent[i].x+dx(p),z=g.walk.agent[i].z+dz(p);
    if(a<ITEMS){
        Body o=old->ball[a];
        o.x=x+588*h->aim_x/1000;o.z=z+588*h->aim_z/1000;
        turn(&o.vx,&o.vz,c,s,6000);
        o.ry=(o.ry+6283+round_i(angle*1000))%6283;
        p->ball[b]=o;old->ball[a]=(Body){0};
    }else{
        Compound o=old->piece[a-ITEMS];
        o.x=x+746*h->aim_x/1000;o.z=z+746*h->aim_z/1000;
        turn(&o.vx,&o.vz,c,s,6000);turn(&o.wx,&o.wz,c,s,6000);
        o.yaw=(o.yaw+6283+round_i(angle*1000))%6283;
        c=cos(angle*.5);s=sin(angle*.5);
        turn(&o.qx,&o.qz,c,s,1000000);turn(&o.qy,&o.qw,c,s,1000000);
        p->piece[b-ITEMS]=o;old->piece[a-ITEMS]=(Compound){0};
    }
    p->mask|=1<<b;p->id[b]=old->id[a];old->mask&=~(1<<a);old->id[a]=0;
    h->held=h->target=b+1;h->task=MOVE_LOAD;bump(&h->transfers);
}
static Patch *resolve(void){
    Atlas *a=&g.atlas;
    a->ready=1;
    Patch *old=active(),want=key(&g.walk);
    if(old&&same(old,&want))return old;
    int n=0;
    while(n<a->count&&!same(a->records+n,&want))n++;
    if(n==PATCH_LIMIT){
        // Never evict a distant creation to continue a full journal.
        walk_intent(END_WALK);atlas_leave();g.events|=ATLAS_FULL;return NULL;
    }
    Patch *p=a->records+n;
    if(n==a->count){*p=want;seed(p,n);++a->count;}
    if(old)for(int i=0;i<2;i++)transfer(old,p,i);
    a->active=n+1;
    return p;
}

static void impulse(Patch *p,int intent){
    int group=(unsigned)intent>>26,k=((unsigned)intent>>24)&3;
    if(k>=ITEMS||(group!=8&&group!=10&&group!=13))return;
    if(group!=10)k+=group==13?6:3;
    if(!live(p,k))return;
    if(k<ITEMS)physics_input(p->ball,FARM_OBJECTS,intent);
    else if(wood_impulse(p->piece+k-ITEMS,intent))g.events|=ACCEPT;
    if(g.events&ACCEPT)for(int i=0;i<2;i++)
        if(g.atlas.actor[i].held==k+1)drop(g.atlas.actor+i);
}
// Search only the region swept by the following stride. Ground speed
// determines time to contact. Re-evaluate the landing surface at impact.
static void approach(Patch *p,Playmate *r,Handler *h,int speed,int i){
    if(h->support){
        if(speed>410&&++h->steps>=5){
            takeoff(h,r,p->piece,2730+g.residents[i].temperament);
            h->steps=0;
        }
        return;
    }
    h->steps=0;
    if(h->y||h->vy||speed<390)return;
    for(int j=0;j<PIECES;j++){
        Compound *c=p->piece+j;
        if(!c->kind||compound_class(c->kind)==FORK)continue;
        int x=c->x-r->x,z=c->z-r->z;
        if(!near(x,2200)||!near(z,2200))continue;
        int forward=(x*r->vx+z*r->vz)/speed;
        if(forward<0)continue;
        // Brin often shoulders a stool that Pip prefers to clear.
        int climb=(compound_class(c->kind)==LOW_BENCH||!i||g.residents[i].temperament>700||
            (g.residents[i].bond.lessons>=2 && g.residents[i].bond.respect>=45));
        int height=compound_top(c);
        int lift=round_i(sqrt(19680.*(max(height,0)+98)));
        int flight=(lift+1390)*1000/9840;
        int u=r->x+r->vx*flight/1000,v=r->z+r->vz*flight/1000;
        if(climb&&height>100&&height<910&&near(forward-speed*flight/1000,170)&&
            compound_support(c,u,v,100)>0){
            h->target=ITEMS+j+1;h->task=CLIMB;
            takeoff(h,r,p->piece,lift);return;
        }
        if((!climb||forward<speed*flight/1000-170)&&shove(c,r,i)){
            if(h->task!=SHOVE||h->target!=j+ITEMS+1)bump(&h->pushes);
            h->task=SHOVE;h->target=j+ITEMS+1;return;
        }
    }
    h->task=h->target=0;
}
static int clear(const Solid *walls,int n,int x,int z,int u,int v){
    for(int j=0;j<n;j++){
        const Solid *w=walls+j;
        if(w->y0>560)continue;
        for(int k=1;k<8;k++){
            int a=x+(u-x)*k/8,b=z+(v-z)*k/8;
            if(a>w->x0&&a<w->x1&&b>w->z0&&b<w->z1)return 0;
        }
    }
    return 1;
}
static void reach(Patch *p,Playmate *r,int i,int speed,const Solid *walls,int n){
    Handler *h=g.atlas.actor+i;
    if(h->until>0)--h->until;
    if(h->held||h->until||h->y||h->vy||speed<180)return;
    // Keep a paw free while closing on a laden companion. A passing tool
    // cannot interrupt that decision before the next steering tick.
    if(help_busy()&&help_get(1355)&&help_get(1352)==HELP_FREIGHT&&help_get(1350)<12)return;
    int range=consign_approach(i);
    if(range){
        const Walker *a=g.walk.agent+i,*b=g.walk.agent+1-i;
        if(sq(a->x-b->x)+sq(a->z-b->z)<=sq(range))return;
    }
    int best=790*790,which=0;
    for(int k=0;k<THINGS;k++){
        if(!live(p,k)||(k>=ITEMS&&form(k)!=FORK)||g.atlas.actor[1-i].held==k+1)continue;
        int x,z,y;
        if(k<ITEMS){Body *b=p->ball+k;x=b->x;z=b->z;y=b->y;}
        else{Compound *c=p->piece+k-ITEMS;x=c->x;z=c->z;y=compound_center(c);}
        if(y>843||!near(x-r->x,790)||!near(z-r->z,790))continue;
        int d=sq(x-r->x)+sq(z-r->z);
        if(d>=best||((x-r->x)*r->vx+(z-r->z)*r->vz)<-speed*148)continue;
        if(!clear(walls,n,r->x,r->z,x,z))continue;
        best=d;which=k+1;
    }
    if(which){
        h->held=h->target=which;h->task=MOVE_LOAD;
        h->time=h->strain=0;bump(&h->grips);
    }
}
static void motor(Patch *p,int i,Pusher *actor,int *feet,const MoveSpace *space,int intent){
    const Walker *w=g.walk.agent+i;
    Handler *h=g.atlas.actor+i;
    int f=3-g.substep;
    int x=w->x+dx(p)-w->vx*f/3,z=w->z+dz(p)-w->vz*f/3;
    Playmate r={.x=x+w->vx/3,.z=z+w->vz/3,.vx=w->vx*20,.vz=w->vz*20};
    int speed=round_i(hypot(r.vx,r.vz));
    if(speed){
        h->aim_x=r.vx*1000/speed;h->aim_z=r.vz*1000/speed;
        h->tx=r.x+h->aim_x;h->tz=r.z+h->aim_z;
    }
    int moving=move_begin(space,&r,i,intent);
    if(!moving)reach(p,&r,i,speed,space->walls,space->n);
    if(h->held){
        bump(&h->time);
        if((!p->road&&!gathering(g.walk.path.phase)&&h->time>38&&speed<150)||
           !constrain_load(h,&r,p->ball,p->piece,space->material))drop(h);
    }else if(!moving)approach(p,&r,h,speed,i);
    land(h,&r,p->piece);
    move_finish(space,&r,i);
    *feet=h->y;
    *actor=(Pusher){x,z,r.vx,r.vz,365,780};
}
static int boundaries(Solid *walls,const Patch *p,const Solid *fixed,int n){
    int l=p->road?530000:4240,t=p->road?-530000:-6080,b=p->road?530000:11400;
    walls[0]=(Solid){-l-1100,-900,t-1100,-l,9000,b+1100};
    walls[1]=(Solid){l,-900,t-1100,l+1100,9000,b+1100};
    walls[2]=(Solid){-l-1100,-900,t-1100,l+1100,9000,t};
    walls[3]=(Solid){-l-1100,-900,b,l+1100,9000,b+1100};
    walls[4]=(Solid){-l,6800,t,l,9000,b};
    if(p->road)return 5;
    walls[5]=(Solid){-l,3010,t,l,9000,0};
    walls[6]=(Solid){-l,-300,-85,-755,3100,45};
    walls[7]=(Solid){755,-300,-85,l,3100,45};
    walls[8]=(Solid){-755,g.walk.open>=960?2120:0,-85,755,3100,45};
    walls[9]=(Solid){-1290,0,1550,-1120,1020,3990};
    walls[10]=(Solid){1120,0,1550,1290,1020,3990};
    memcpy(walls+11,fixed,n*sizeof *fixed);
    return n+11;
}
void atlas_step(int intent,const Solid *fixed,int count,const Surface *mat){
    Patch *p=resolve();
    if(!p)return;
    Solid walls[36];
    int n=boundaries(walls,p,fixed,count);
    Pusher actor[2],low[2];int feet[2],nr=0;
    impulse(p,intent);
    MoveSpace space={p->ball,p->piece,mat,g.atlas.actor,walls,n,p->mask};
    for(int i=0;i<2;i++){
        motor(p,i,actor+i,feet+i,&space,intent);
        if(feet[i]<245)low[nr++]=actor[i];
    }
    steady_pair(&space,actor);
    Body balls[ITEMS];Surface m[ITEMS];Compound wood[PIECES];
    int nb=0,nw=0;
    for(int k=0;k<ITEMS;k++)if(live(p,k)){balls[nb]=p->ball[k];m[nb++]=mat[k];}
    for(int k=0;k<PIECES;k++)if(live(p,k+ITEMS))wood[nw++]=p->piece[k];
    dynamics_step(balls,m,nb,walls,n,low,nr);
    compound_step(wood,nw,walls,n,actor,feet,2,balls,m,nb);
    nb=nw=0;
    for(int k=0;k<ITEMS;k++)if(live(p,k))p->ball[k]=balls[nb++];
    for(int k=0;k<PIECES;k++)if(live(p,k+ITEMS))p->piece[k]=wood[nw++];
}

int atlas_record(void){
    const Patch *p=active();
    uint32_t h=hash(p);
#define HASH(x) h=(h^(uint32_t)(x))*16777619u;
    for(int k=0;k<THINGS;k++){HASH(p->id[k])}
    for(int k=0;k<ITEMS;k++){BODY_WORDS(HASH,p->ball[k])}
    for(int k=0;k<PIECES;k++){
        COMPOUND_WORDS(HASH,p->piece[k])
        for(int j=0;j<6;j++){HASH(rotation_get(p->piece+k,j))}
    }
    for(int k=0;k<2;k++){HAND_WORDS(HASH,g.atlas.actor[k])}
#undef HASH
    return (int)((mix(h)&127u)<<13);
}
int atlas_get(int f,const Surface *mat){
    const Patch *p=active();
    if(f==BODY_SCENE||f==HAND_STATE)return FARM_OBJECTS;
    if(f==LIVE_MASK)return p->mask;
    if(f>=ID_FIRST)return f<ID_FIRST+THINGS?p->id[f-ID_FIRST]:0;
    if(f>=ROTATION_FIRST){
        int k=f-ROTATION_FIRST;
        return rotation_get(p->piece+k/6,k%6);
    }
    if(f>=288)return g.atlas.actor[f-288].target;
#define VALUE(x) x,
    if(f>=HAND_BASE){
        int k=f-HAND_BASE;
        const Handler *h=g.atlas.actor+k/11;
        const int a[]={HAND_POSE(VALUE,(*h))};
        return k%11==5?h->tx-dx(p):k%11==6?h->tz-dz(p):a[k%11];
    }
    if(f>=PIECE_BASE){
        int k=f-PIECE_BASE;
        if(!live(p,k/9+ITEMS))return 0;
        Compound c=p->piece[k/9];c.x-=dx(p);c.z-=dz(p);
        const int a[]={COMPOUND_WORDS(VALUE,c)};return a[k%9];
    }
    if(f==209)return p->road||g.walk.agent[0].z>0;
    if(f==210)return g.walk.open;
    if(f>=RADIUS_FIRST&&f<RADIUS_FIRST+ITEMS)return mat[f-RADIUS_FIRST].radius;
    if(f>=BODY_FIRST&&f<PLAYER_FIRST){
        int k=f-BODY_FIRST;
        if(!live(p,k/10))return 0;
        Body b=p->ball[k/10];b.x-=dx(p);b.z-=dz(p);
        const int a[]={BODY_WORDS(VALUE,b)};return a[k%10];
    }
#undef VALUE
    return 0;
}
static int valid_key(const Patch *p){
    if(!near(p->i,CELL_LIMIT)||!near(p->j,CELL_LIMIT))return 0;
    if(!p->road)return !p->u&&!p->v;
    return p->road==1&&near(p->u,CELL_LIMIT)&&near(p->v,CELL_LIMIT)&&
        near(p->u-p->i,4)&&p->v<p->j&&p->j-p->v<=12;
}
static int bounded(const Patch *p,int x,int y,int z,int vx,int vy,int vz){
    if(!near(vx,6000)||!near(vy,6000)||!near(vz,6000)||y< -1100||y>8300)return 0;
    return p->road?(near(x,532000)&&near(z,532000)):(near(x,5500)&&z>=-7200&&z<=12500);
}
static int valid_shape(const Patch *p,int k){
    static const Patch empty;
    if(k<ITEMS){
        const Body *b=p->ball+k;
        const int radius[]={164,109,132};
        if(!live(p,k))return !memcmp(b,empty.ball,sizeof *b);
        return bounded(p,b->x,b->y,b->z,b->vx,b->vy,b->vz)&&b->y>=radius[k]-2&&
            (unsigned)b->rx<6283&&(unsigned)b->ry<6283&&(unsigned)b->rz<6283&&
            (unsigned)b->sleep<=60&&(!b->sleep||!(b->vx||b->vy||b->vz));
    }
    const Compound *c=p->piece+k-ITEMS;
    if(!live(p,k))return !memcmp(c,empty.piece,sizeof *c);
    return compound_valid(c)&&compound_class(c->kind)==form(k)&&bounded(p,c->x,c->y,c->z,c->vx,c->vy,c->vz)&&
        near(c->spin,6000)&&(unsigned)c->yaw<6283;
}
static int valid_hand(const Handler *h,const Patch *p){
    if((unsigned)h->y>10000||!near(h->vy,18000)||(unsigned)h->task>TRAVEL||
       (unsigned)h->support>PIECES||(unsigned)h->held>THINGS||(unsigned)h->target>THINGS||
       !near(h->aim_x,1000)||!near(h->aim_z,1000)||!near(h->tx,550000)||!near(h->tz,550000)||
       (unsigned)h->until>46||(unsigned)h->strain>16||h->last||(unsigned)h->steps>5)return 0;
    if(h->support&&(!live(p,h->support+ITEMS-1)||h->support%3==0))return 0;
    if(h->held&&(!live(p,h->held-1)||(h->held>ITEMS&&h->held%3)||
        h->target!=h->held||h->task!=MOVE_LOAD))return 0;
    if(!h->held&&(h->strain||h->time||h->task==MOVE_LOAD))return 0;
    if(h->target&&!live(p,h->target-1))return 0;
    const int counters[]={h->grips,h->placed,h->pushes,h->launches,h->time,h->landings,h->transfers};
    for(unsigned j=0;j<sizeof counters/sizeof *counters;j++)if((unsigned)counters[j]>MAX_TICK)return 0;
    return 1;
}
int atlas_valid(const Garden *s){
    const Atlas *a=&s->atlas;
    if(a->ready!=1||(unsigned)a->count>PATCH_LIMIT||(unsigned)a->active>(unsigned)a->count||
        !!s->walk.site!=!!a->active)return 0;
    if(a->active){
        const Patch *p=a->records+a->active-1;
        Patch want=key(&s->walk);
        if(!same(p,&want)||!valid_hand(a->actor,p)||!valid_hand(a->actor+1,p)||
            (a->actor[0].held&&a->actor[0].held==a->actor[1].held))return 0;
    }else{
        static const Handler empty[2];
        if(memcmp(a->actor,empty,sizeof empty))return 0;
    }
    // Hash visited patches and check each authored load by its stable ID.
    uint16_t slots[2*PATCH_LIMIT]={0};
    uint8_t seen[THINGS*PATCH_LIMIT+1]={0};
    uint8_t placed[sizeof creations/sizeof *creations]={0};
    for(int n=0;n<a->count;n++){
        const Patch *p=a->records+n;
        if(!valid_key(p)||!p->mask||(unsigned)p->mask>=1u<<THINGS)return 0;
        unsigned j=hash(p)%(2*PATCH_LIMIT);
        while(slots[j]){
            if(same(p,a->records+slots[j]-1))return 0;
            j=(j+1)%(2*PATCH_LIMIT);
        }
        slots[j]=n+1;
        for(int k=0;k<THINGS;k++){
            int id=p->id[k];
            if(!valid_shape(p,k)||!!id!=live(p,k))return 0;
            if(!id)continue;
            if(id>0&&id<=THINGS*a->count){
                int slot=(id-1)%THINGS;
                if(seen[id]++||(slot!=k&&!(slot==5&&k==8)))return 0;
                // Old saves have traditional forms. A newer tool can move
                // onto a road, so check its original patch, not its host.
                if(k>=ITEMS){
                    int kind=p->piece[k-ITEMS].kind;
                    if(kind!=form(slot)&&kind!=local_kind(a->records+(id-1)/THINGS,slot))return 0;
                }
            }else{
                int t=by_id(id);
                if(t<0||placed[t]++||k<ITEMS||form(k)!=form(creations[t].slot-1)||
                   p->piece[k-ITEMS].kind!=creations[t].kind)return 0;
            }
        }
    }
    return 1;
}
