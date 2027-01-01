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
static int mag(int n){return n<0?-n:n;}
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

// Choose a target from the live room. A preferred material, motion, distance,
// the other resident's attention and current exertion compete. No timer
// assigns a hit, a return or the position where either body will end up.
static int free_floor(int x,int z,int walls){
    if(mag(x)>3810||z< -5610||z> -640)return 0;
    for(int i=SHELL;i<walls;i++){
        const Solid *s=solid+i;
        int a=x-clamp(x,s->x0,s->x1),b=z-clamp(z,s->z0,s->z1);
        if(square(a)+square(b)<square(385))return 0;
    }
    return 1;
}
static int playable(int x,int z,const Playmate *peer,int walls){
    return free_floor(x,z,walls)&&square(x-peer->x)+square(z-peer->z)>=square(940);
}
// A floor flood produces actual approach points within paw reach. Rebuild
// only on a decision, with the peer as a moving obstacle. A narrow crevice
// may hold a ball without admitting a resident. Skip unreachable targets.
enum { W=39, H=25, CELLS=W*H };
static int gx(int n){return n%W*200-3800;}
static int gz(int n){return n/W*200-5540;}
static int pursue(Playmate *p,const Playmate *peer,const Body *items,int i,int walls,int *dx,int *dz){
    static uint8_t floor[CELLS];
    static int ready;
    if(!ready){
        for(int n=0;n<CELLS;n++)floor[n]=free_floor(gx(n),gz(n),walls);
        ready=1;
    }
    uint16_t queue[CELLS],parent[CELLS]={0};
    int targets[ITEMS]={0},scores[ITEMS]={0},origin=0,dist=1000000;
    for(int n=0;n<CELLS;n++){
        int d=square(gx(n)-p->x)+square(gz(n)-p->z);
        if(floor[n]&&d<dist){origin=n;dist=d;}
    }
    queue[0]=origin;parent[origin]=origin+1;
    int found=0,end=1;
    for(int k=0;k<end&&found<ITEMS;k++){
        int a=queue[k],x=gx(a),z=gz(a);
        for(int j=0;j<ITEMS;j++){
            const Body *b=items+j;
            if(scores[j]||b->y>920)continue;
            int d=square(b->x-x)+square(b->z-z);
            if(d>square(558+material[j].radius))continue;
            targets[j]=a;
            scores[j]=1;found++;
        }
        const int offsets[]={-W,W,-1,1};
        for(int j=0;j<4;j++){
            int b=a+offsets[j];
            if(b<0||b>=CELLS||parent[b]||!floor[b]||mag(gx(b)-x)>200)continue;
            if(square(gx(b)-peer->x)+square(gz(b)-peer->z)<square(995))continue;
            parent[b]=a+1;queue[end++]=b;
        }
    }
    int best=-100000,choice=-1;
    for(int k=0;k<ITEMS;k++)if(scores[k]){
        const Body *b=items+k;
        int speed=mag(b->vx)+mag(b->vz);
        int score=min(speed,3210)-length(b->x-p->x,b->z-p->z)
            +(k==(i?2:0)?810:0)+(p->focus==k+1?(p->effort<3?-1920:412):0)
            -(peer->focus==k+1&&!peer->delay?1440:0);
        score+=(int)(mix((unsigned)g.seed+(unsigned)g.tick/63u+127u*i+431u*k)%1260);
        if(score>best){best=score;choice=k;}
    }
    int a=origin;
    if(choice<0){
        // A peer can seal a narrow aisle. When there is no reachable
        // toy, look for unoccupied floor instead of waiting in its mouth.
        // Choose among the nodes actually visited by the flood.
        unsigned epoch=(unsigned)g.tick/81u;
        int room=-1;
        for(int n=1;n<end;n++){
            int cell=queue[n],x=gx(cell),z=gz(cell);
            int space=min(1800,length(x-peer->x,z-peer->z));
            int score=space+min(1320,length(x-p->x,z-p->z))
                +(int)(mix((unsigned)g.seed+epoch*973u+31u*i+cell)%1300);
            if(score>room){room=score;a=cell;}
        }
    }else a=targets[choice];
    while(a!=origin&&parent[a]!=origin+1&&parent[parent[a]-1]!=origin+1)a=parent[a]-1;
    if(choice<0||(a!=origin&&parent[a]!=origin+1)){
        *dx=gx(a)-p->x;*dz=gz(a)-p->z;
    }else{
        *dx=items[choice].x-p->x;*dz=items[choice].z-p->z;
    }
    return choice+1;
}

// Try a fan of locally clear steps. Near a table, prefer the side with
// room for the full stride. Avoid jitter from steering straight at a peer.
static void steer(Playmate *r,const Playmate *peer,int dx,int dz,int speed,int walls,int i){
    int d=max(1,length(dx,dz));
    int best=-1,x=0,z=0;
    static const int dir[][2]={{100,0},{87,50},{87,-50},{50,87},{50,-87},{0,100},{0,-100}};
    for(unsigned k=0;k<sizeof dir/sizeof *dir;k++){
        int a=dir[k][0],b=dir[k][1]*(i?1:-1);
        int u=(a*dx-b*dz)/d,v=(b*dx+a*dz)/d;
        if(!playable(r->x+u/2,r->z+v/2,peer,walls))continue;
        int score=a+(!k?8:0);
        if(playable(r->x+u*3,r->z+v*3,peer,walls))score+=62;
        if(score>best){best=score;x=clamp(u*speed/100,-1800,1800);z=clamp(v*speed/100,-1800,1800);}
    }
    r->vx+=clamp(x-r->vx,-268,268);
    r->vz+=clamp(z-r->vz,-268,268);
}
// Sweep candidate paths before a strike. Glance sideways when a direct
// pass would immediately hit our own chest or trap the toy against a peer.
static void strike(Playmate *p,const Playmate *peer,Body *b,int tempo,uint32_t u){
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
        score-=length(a,c+3280)*2;
        score-=length(a-peer->x,c-peer->z)/2;
        if(score>best){dx=x;dz=z;best=score;}
    }
    int force=1490+tempo/2+(int)((u>>10)%800);
    int power=force*329/(211+material[p->focus-1].mass/3);
    throw_body(b,dx*power/100-b->vx/2,1150+(int)(u%1720),dz*power/100-b->vz/2);
}
static Pusher engage(int i,int walls){
    Physics *s=&g.physics;
    Playmate *p=s->pet+i,*peer=s->pet+1-i;
    const Resident *resident=g.residents+i;
    int willing=resident->action!=GREET&&p->delay==0;
    // Even a last strike before a long rest finishes its follow-through.
    if(p->reach && !--p->reach && !p->effort)p->focus=0;
    if(p->delay){
        --p->delay;
        if(p->delay&&p->focus&&!p->reach){
            const Body *b=s->den+p->focus-1;
            if(mag(b->vx)+mag(b->vz)>1840&&length(p->x-b->x,p->z-b->z)<1120&&
               (b->x-p->x)*b->vx+(b->z-p->z)*b->vz<0)p->delay=min(p->delay,11);
        }
    }
    if(!willing){
        p->effort=max(0,p->effort-2);
        p->vx=p->vx*4/5;p->vz=p->vz*4/5;
    }else{
        int dx=0,dz=0;
        if(!p->effort||!g.substep)
            p->focus=pursue(p,peer,s->den,i,walls,&dx,&dz);
        if(p->focus){
            Body *b=s->den+p->focus-1;
            int x=b->x-p->x,z=b->z-p->z,d=length(x,z);
            int reach=material[p->focus-1].radius+640;
            int tempo=resident->temperament;
            // A short prediction, not foreknowledge of the next rebound.
            int speed=clamp((d-440)*3,200,min(1800,824+tempo));
            if(dx||dz)steer(p,peer,dx+b->vx/7,dz+b->vz/7,speed,walls,i);

            p->effort++;
            if(d<=reach&&b->y<=842){
                // A paw can scoop towards the peer or glance across the rug.
                // Aim slightly inside the room, especially at its edges.
                uint32_t u=mix((unsigned)g.seed+17u*g.tick+251u*i+(unsigned)p->hits);
                strike(p,peer,b,tempo,u);
                p->hits=p->hits==MAX_TICK?1:p->hits+1;
                p->reach=21;
                p->delay=75+(int)((u>>7)%109)+(1000-tempo)/7;
                p->effort+=60;
            }
        }
        if(!p->focus){
            if(dx||dz)steer(p,peer,dx,dz,746,walls,i);
            p->effort++;
        }
        if((!p->focus&&p->effort>91)||p->effort>336){
            p->delay=179+(int)(mix((unsigned)g.tick+17u*i)%193);
            p->effort=0;
            if(!p->reach)p->focus=0;
        }
    }
    int x=p->x,z=p->z;
    int nx=x+(p->vx+(p->vx<0?-30:30))/60;
    int nz=z+(p->vz+(p->vz<0?-30:30))/60;
    if(playable(nx,z,peer,walls))p->x=nx;else p->vx=0;
    if(playable(p->x,nz,peer,walls))p->z=nz;else p->vz=0;
    return (Pusher){x,z,(p->x-x)*60,(p->z-z)*60,360,778};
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
        for(int i=0;i<2;i++)p[i]=engage(i,walls);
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
static int valid_body(const Body *p,int r,int creek){
    return within(p->x,(creek?1550:4240)-r+2)&&p->z>=(creek?-680:-6080)+r-2&&
        p->z<=(creek?1120:-85)-r+2&&p->y>=r-2&&p->y<=(creek?2800:3010)-r+2&&
        within(p->vx,6000)&&within(p->vy,6000)&&within(p->vz,6000)&&
        (unsigned)p->rx<6283&&(unsigned)p->ry<6283&&(unsigned)p->rz<6283&&
        (unsigned)p->sleep<=60&&(!p->sleep||!(p->vx||p->vy||p->vz));
}
static int valid_items(const Body *b){
    for(int i=0;i<ITEMS;i++)if(!valid_body(b+i,material[i].radius,0))return 0;
    return 1;
}
int physics_valid(const Garden *s){
    const Physics *p=&s->physics;
    static const Physics empty;
    int kind=scene(s);
    if(p->furnished){
        if(p->furnished!=1||!valid_items(p->den))return 0;
        for(int i=0;i<2;i++){
            const Playmate *r=p->pet+i;
            if(!within(r->x,3810)||r->z< -5610||r->z> -640||
               !within(r->vx,1800)||!within(r->vz,1800)||(unsigned)r->delay>375||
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
            !valid_items(a->item)||(k&&(!p->farm[0].valid||
            (a->i==p->farm[0].i&&a->j==p->farm[0].j))))return 0;
    }
    if(kind==FARM_OBJECTS){
        int i,j;
        address(&s->walk,&i,&j);
        if(!p->farm[0].valid||p->farm[0].i!=i||p->farm[0].j!=j)return 0;
    }
    return kind==CREEK_OBJECTS?valid_body(&p->ball,catch_ball.radius,1):
        !memcmp(&p->ball,&empty.ball,sizeof p->ball);
}
