// One room-local contact island at a time. Neither camera position nor
// elapsed wall time enters the motor. Rebuild everything except bodies,
// resident steering and room keys from the committed world state.
#include "internal.h"
#include "trail.h"
#include "plots.h"
#include "survey.h"
#include <string.h>

static const Surface material[ITEMS]={
    {164,275,445,2070}, // rag ball
    {109,164,260,1490}, // apple
    {132,466,690,1120}   // painted hardwood
};
static const Surface catch_ball={175,246,706,845};
static int min(int a,int b){return a<b?a:b;}
static int max(int a,int b){return a>b?a:b;}
static int clamp(int a,int lo,int hi){return max(lo,min(a,hi));}
static int square(int n){return n*n;}
static int length(int x,int z){
    int v=square(x)+square(z),r=0;
    for(int b=16384;b;b>>=1)if(square(r+b)<=v)r+=b;
    return r;
}
static uint32_t mix(uint32_t x){
    x=(x^(x>>16))*0x7feb352du;
    x=(x^(x>>15))*0x846ca68bu;
    return x^(x>>16);
}
static int scene(const Garden *s){
    if(s->walk.site&&!travelling(s->walk.path.phase))return FARM_OBJECTS;
    if(s->progress.den_phase>=OPENING)return DEN_OBJECTS;
    if(s->progress.activity==PLAY)return CREEK_OBJECTS;
    return 0;
}

static void seed_items(Body *b,uint32_t seed,int den){
    const int x[3]={-60,-546,535},z[3]={-2620,-3000,-3060};
    for(int k=0;k<ITEMS;k++){
        seed=mix(seed+317u);
        int dx=(int)(seed%237)-118;
        b[k]=(Body){.x=x[k]+dx,.y=material[k].radius,.z=z[k]+(int)(seed%173)-86,
                    .ry=(int)(seed%6283),.sleep=60};
        if(!den)b[k].z+=250;
    }
}
static void address(const FarmWalk *w,int *i,int *j){
    if(w->site==DYNAMIC){*i=w->path.i;*j=w->path.j;}
    else{
        FarmWalk key={.site=w->site};
        trail_origin(&key);
        *i=key.path.i;*j=key.path.j;
    }
}
// Preserve the den independently. Returning across a trail restores the
// previous farm's moving bodies including velocities, orientation and sleep.
static Body *current(int kind){
    Physics *p=&g.physics;
    if(kind==DEN_OBJECTS){
        if(!p->furnished){
            seed_items(p->den,(unsigned)g.seed,1);
            p->furnished=1;
            p->pet[0]=(Playmate){.x=-860,.z=-3710};
            p->pet[1]=(Playmate){.x=910,.z=-3960};
        }
        return p->den;
    }
    if(kind==CREEK_OBJECTS)return &p->ball;
    int i,j;
    address(&g.walk,&i,&j);
    Collection *a=p->farm;
    if(!a->valid||a->i!=i||a->j!=j){
        Collection prior=a[1];
        a[1]=*a;
        if(prior.valid&&prior.i==i&&prior.j==j)*a=prior;
        else{
            *a=(Collection){.valid=1,.i=i,.j=j};
            seed_items(a->item,(unsigned)g.seed^mix((unsigned)i)^mix(313u+(unsigned)j),0);
        }
    }
    return a->item;
}

// Same floor footprints as room-furniture.js, tested in tests/physics.mjs.
// A collider covers the occupied volume of each piece, not individual legs.
static const int household[][5]={
    {3244,-4162,1446,2322,1372},{3302,-2320,723,1311,638},
    {-3530,-2623,826,1791,866},{-2647,-2638,660,663,1101},
    {-3340,-4086,701,705,1101},{-3301,-592,1576,641,1597},
    {2644,-871,735,721,1101},{-2218,-457,422,453,371},
    {-1327,-5405,1473,1063,2720},{-2547,-5371,910,686,840},
    {1204,-5501,2288,936,1420},{-265,-5520,640,950,640},
    {-3593,-5264,1156,1376,866},{3214,-5709,1854,612,1032},
    {3626,-913,1176,1464,910},{2634,-287,742,322,590},
    {-4083,-3140,238,2780,472},{3932,-2320,482,1280,586}
};
static Solid span(const int *p,int h){
    return (Solid){p[0]-p[2]/2,0,p[1]-p[3]/2,p[0]+p[2]/2,h,p[1]+p[3]/2};
}
enum { SHELL=5 };
static Solid solid[24]={
    {-4700,-500,-6500,-4240,3200,500},{4240,-500,-6500,4700,3200,500},
    {-4700,-500,-6500,4700,3200,-6080},{-4700,-500,-85,4700,3200,500},
    {-4700,3010,-6500,4700,3600,500}
};
static_assert(SHELL+sizeof household/sizeof *household<=sizeof solid/sizeof *solid);
static int prepare(int kind){
    static int cached,i,j,n;
    const Collection *a=g.physics.farm;
    if(cached==kind&&(kind==DEN_OBJECTS||(i==a->i&&j==a->j)))return n;
    cached=kind;n=SHELL;
    if(kind==DEN_OBJECTS){
        for(unsigned k=0;k<sizeof household/sizeof *household;k++)
            solid[n++]=span(household[k],household[k][4]);
    }else{
        i=a->i;j=a->j;
        int generated[10][4];
        int home=trail_home(i,j);
        if(home==DYNAMIC)plan_rooms(i,j,generated);
        for(int k=0;k<10;k++){
            const int *p=home==DYNAMIC?generated[k]:plots[home-1][k];
            if(!p[2])continue;
            if(k<2){
                Solid door=span(p,3010);
                Solid before=door,after=door;
                before.z0=-6080;after.z1=0;door.y0=2120;
                solid[n++]=before;solid[n++]=after;solid[n++]=door;
            }else{
                int height=p[1]==-5410?1210:p[1]==-4970?890:p[1]==-5340?755:
                           p[2]==600?630:p[2]==780?660:p[1]==-390?1910:2360;
                solid[n++]=span(p,height);
            }
        }
    }
    return n;
}

// A thumb supplies a bounded impulse in the floor plane and a small lift.
// 0x2 | scene:2 | id:2 | lift:6 | z:9 | x:9. Planar components have bias 256.
static void throw_body(Body *b,int x,int y,int z){
    b->vx=clamp(b->vx+x,-6000,6000);
    b->vy=clamp(b->vy+y,-6000,6000);
    b->vz=clamp(b->vz+z,-6000,6000);
    b->sleep=0;
}
static void input(Body *b,int kind,int command){
    if((command>>28)!=2||((command>>26)&3)!=kind)return;
    int id=(command>>24)&3;
    if(id>=(kind==CREEK_OBJECTS?1:ITEMS))return;
    if(kind==DEN_OBJECTS&&g.progress.den_phase!=IN_DEN)return;
    int x=(command&511)-256,z=((command>>9)&511)-256,lift=(command>>18)&63;
    if(!x&&!z&&!lift)return;
    int weight=kind==CREEK_OBJECTS?catch_ball.mass:material[id].mass;
    throw_body(b+id,x*5500/weight,lift*68,z*5500/weight);
    g.events|=ACCEPT;
}

// Keep the contact plane in the same reference frame as the doorway.
// The committed walker delta covers three motor steps.
static void farm_pushers(Pusher *p){
    for(int k=0;k<2;k++){
        const Walker *r=g.walk.agent+k;
        int f=3-g.substep;
        p[k]=(Pusher){r->x-r->vx*f/3,r->z-r->vz*f/3,r->vx*20,r->vz*20,365,780};
    }
}

// A common local span for ball play, wherever the two residents are standing.
// A launch happens at the start. Returns require an actual reachable ball.
static void volley(Body *b,int command){
    static const Solid edges[]={
        {-2200,-400,-1600,-1550,3000,1600},{1550,-400,-1600,2200,3000,1600},
        {-2200,-400,-1500,2200,3000,-680},{-2200,-400,1120,2200,3000,1600},
        {-2200,2800,-1600,2200,3200,1600}
    };
    int who=g.progress.selected;
    if(!b->y){
        int dir=who?-1:1;
        *b=(Body){.x=-dir*884,.y=612,.z=454,.vx=dir*2450,.vy=3640,
                  .vz=(int)(mix((unsigned)g.tick)%481)-240};
    }
    input(b,CREEK_OBJECTS,command);
    const Pusher actors[]={{-1000,0,0,0,300,735},{1000,0,0,0,300,735}};
    for(int i=0;i<2;i++){
        int sign=i?-1:1;
        int d=length(b->x-actors[i].x,b->z);
        if(d<694&&b->y<840&&b->vy<=0&&b->vx*sign<=200){
            uint32_t u=mix((unsigned)g.tick+73u*i+(unsigned)g.seed);
            int power=2220+g.residents[i].temperament/2;
            throw_body(b,sign*power-b->vx,2940+(int)(u%930)-b->vy,
                       (438-b->z)*6/5+(int)(u%477)-238-b->vz);
        }
    }
    dynamics_step(b,&catch_ball,1,edges,5,actors,2);
}

// Sweep candidate paths before a strike. Glance sideways when a direct
// pass would immediately hit our own chest or trap the toy against a peer.
void physics_bat(Playmate *p,const Playmate *peer,Body *b,int tempo,uint32_t u){
    static const int arc[][2]={
        {100,0},{92,38},{71,71},{38,92},{0,100},{-38,92},{-71,71},{-92,38},
        {-100,0},{-92,-38},{-71,-71},{-38,-92},{0,-100},{38,-92},{71,-71},{92,-38}
    };
    int best=-100000,dx=0,dz=0;
    int r=material[p->focus-1].radius;
    for(int j=0;j<16;j++){
        int x=arc[j][0],z=arc[j][1],score=(int)(mix(u+j)%830);
        for(int k=1;k<=8;k++){
            int a=b->x+x*2*k,c=b->z+z*2*k;
            if(square(a-p->x)+square(c-p->z)<square(367+r)||
               square(a-peer->x)+square(c-peer->z)<square(367+r)){
                score-=k<=4?3600:0;
                break;
            }
            score+=128;
        }
        int a=b->x+14*x,c=b->z+14*z;
        int yard=b->x< -4460;
        score-=length(a+(yard?8070:0),c+(yard?1910:3280))*2;
        score-=length(a-peer->x,c-peer->z)/2;
        if(score>best){dx=x;dz=z;best=score;}
    }
    int force=1490+tempo/2+(int)((u>>10)%800);
    int power=force*329/(211+material[p->focus-1].mass/3);
    throw_body(b,dx*power/100-b->vx/2,1150+(int)(u%1720),dz*power/100-b->vz/2);
}
static void enter(Playmate *p,int i){
    int hits=p->hits;
    *p=(Playmate){.x=i?910:-860,.z=i?-3960:-3710,.delay=i?207:154,.hits=hits};
}
void physics_step(int intent){
    int kind=scene(&g);
    if(kind!=CREEK_OBJECTS&&g.physics.ball.y)g.physics.ball=(Body){0};
    if(!kind)return;
    Body *b=current(kind);
    if(kind==CREEK_OBJECTS){volley(b,intent);return;}
    int walls=prepare(kind);
    Pusher p[2];
    if(kind==FARM_OBJECTS)farm_pushers(p);
    else{
        if(g.progress.den_phase!=IN_DEN)return;
        if(g.tick==g.progress.den_since&&!g.substep)
            for(int i=0;i<2;i++)enter(g.physics.pet+i,i);
        input(b,kind,intent);
        handling_step(intent,solid+SHELL,walls-SHELL,material);
        return;
    }
    input(b,kind,intent);
    dynamics_step(b,material,ITEMS,solid,walls,p,2);
}

// The replay still records action/phase and event bits. A short fingerprint
// of the live object state catches mismatched impulses between checkpoints.
// Full byte equality at checkpoints is the definitive comparison.
int physics_record(void){
    int kind=scene(&g);
    if(!kind)return 0;
    const Physics *p=&g.physics;
    const Body *items=kind==DEN_OBJECTS?p->den:kind==FARM_OBJECTS?p->farm[0].item:&p->ball;
    uint32_t h=kind;
    if(kind==DEN_OBJECTS&&g.handling.ready)h^=(unsigned)handling_record();
    for(int i=0;i<(kind==CREEK_OBJECTS?1:ITEMS);i++){
#define HASH(x) h=(h^(uint32_t)(x))*16777619u;
        BODY_WORDS(HASH,items[i])
#undef HASH
    }
    return (int)((mix(h)&127u)<<13);
}
int physics_get(int field){
    const Physics *p=&g.physics;
    int kind=scene(&g);
    if((kind==DEN_OBJECTS&&!p->furnished)||(kind==FARM_OBJECTS&&!p->farm[0].valid)||
        (kind==CREEK_OBJECTS&&!p->ball.y))return 0;
    if(field==BODY_SCENE)return kind;
    if(field>=HAND_STATE)return kind==DEN_OBJECTS?handling_get(field):0;
    if(!kind||field<BODY_FIRST)return 0;
    int count=kind==CREEK_OBJECTS?1:ITEMS;
    if(field<BODY_FIRST+count*10){
        const Body *b=kind==DEN_OBJECTS?p->den:kind==FARM_OBJECTS?p->farm[0].item:&p->ball;
        int i=(field-BODY_FIRST)/10;
#define VALUE(x) x,
        const int fields[]={BODY_WORDS(VALUE,b[i])};
        return fields[(field-BODY_FIRST)%10];
    }
    if(kind==DEN_OBJECTS&&field>=PLAYER_FIRST&&field<RADIUS_FIRST){
        const int i=(field-PLAYER_FIRST)/9;
        const int fields[]={PLAY_WORDS(VALUE,p->pet[i])};
        return fields[(field-PLAYER_FIRST)%9];
#undef VALUE
    }
    if(field>=RADIUS_FIRST&&field<RADIUS_FIRST+count)
        return kind==CREEK_OBJECTS?catch_ball.radius:material[field-RADIUS_FIRST].radius;
    return 0;
}

static int within(int v,int limit){return v>=-limit&&v<=limit;}
static int valid_body(const Body *p,int r,int creek,int connected){
    return p->x>=(creek?-1550:connected?-11600:-4240)+r-2&&p->x<=(creek?1550:4240)-r+2&&
        p->z>=(creek?-680:-6080)+r-2&&
        p->z<=(creek?1120:connected?1820:-85)-r+2&&p->y>=r-2&&p->y<=(creek?2800:connected?8500:3010)-r+2&&
        within(p->vx,6000)&&within(p->vy,6000)&&within(p->vz,6000)&&
        (unsigned)p->rx<6283&&(unsigned)p->ry<6283&&(unsigned)p->rz<6283&&
        (unsigned)p->sleep<=60&&(!p->sleep||!(p->vx||p->vy||p->vz));
}
static int valid_items(const Body *b,int connected){
    for(int i=0;i<ITEMS;i++)if(!valid_body(b+i,material[i].radius,0,connected))return 0;
    return 1;
}
int physics_valid(const Garden *s){
    const Physics *p=&s->physics;
    static const Physics empty;
    int kind=scene(s);
    if(p->furnished){
        if(p->furnished!=1||!valid_items(p->den,s->handling.ready))return 0;
        for(int i=0;i<2;i++){
            const Playmate *r=p->pet+i;
            if((s->handling.ready?(r->x< -11300||r->x>3910||r->z< -5750||r->z>1500):
               (!within(r->x,3810)||r->z< -5610||r->z> -640))||
               !within(r->vx,3650)||!within(r->vz,3650)||(unsigned)r->delay>375||
               (unsigned)r->effort>336||(unsigned)r->reach>21||(unsigned)r->hits>MAX_TICK||
               (unsigned)r->focus>ITEMS)return 0;
        }
    }else if(kind==DEN_OBJECTS||memcmp(p->den,empty.den,sizeof p->den)||
        memcmp(p->pet,empty.pet,sizeof p->pet))return 0;
    for(int k=0;k<2;k++){
        const Collection *a=p->farm+k;
        if(!a->valid){
            if(memcmp(a,empty.farm,sizeof *a))return 0;
        }else if(a->valid!=1||!within(a->i,CELL_LIMIT)||!within(a->j,CELL_LIMIT)||
            !valid_items(a->item,0)||(k&&(!p->farm[0].valid||
            (a->i==p->farm[0].i&&a->j==p->farm[0].j))))return 0;
    }
    if(kind==FARM_OBJECTS){
        int i,j;
        address(&s->walk,&i,&j);
        if(!p->farm[0].valid||p->farm[0].i!=i||p->farm[0].j!=j)return 0;
    }
    return kind==CREEK_OBJECTS?valid_body(&p->ball,catch_ball.radius,1,0):
        !memcmp(&p->ball,&empty.ball,sizeof p->ball);
}
