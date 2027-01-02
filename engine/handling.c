// The room and the open-air loading floor use the same coordinates, object
// IDs, grasp constraints and contact solver. No hidden simulation state.
#include "internal.h"
#include <limits.h>
#include <string.h>

static int min(int a,int b){return a<b?a:b;}
static int max(int a,int b){return a>b?a:b;}
static int limit(int a,int n){return max(-n,min(n,a));}
static int sq(int a){return a*a;}
static int dist(int x,int z){
    int d=sq(x)+sq(z),r=0;
    for(int b=16384;b;b>>=1)if(sq(r+b)<=d)r+=b;
    return r;
}
static int mag(int x){return x<0?-x:x;}
static uint32_t mix(uint32_t x){
    x=(x^(x>>16))*0x7feb352du;
    x=(x^(x>>15))*0x846ca68bu;
    return x^(x>>16);
}
static void count(int32_t *v){if(*v<MAX_TICK)++*v;}
static unsigned choice(int i){
    const Handler *h=g.handling.actor+i;
    return mix((unsigned)g.seed+97u*g.tick+307u*i+11u*h->grips+49u*h->steps);
}
static int max_speed(int i){return 1920+g.residents[i].temperament;}

// World geometry. Keep the doorway empty above the sill and below the
// lintel. The porch, deck and room floors are coplanar. +Z is toward
// the stream. Vertical outer edges bound the simulated area.
static const Solid edges[]={
    {-12600,-600,-7000,-11600,9000,2600},{4240,-600,-7000,5200,9000,2600},
    {-12600,-600,-7000,5200,9000,-6080},{-12600,-600,1820,5200,9000,2600},
    {-12200,-600,-6900,-4600,9000,-5600},
    {-4600,-600,-6500,-4240,9000,0},
    {-4240,3010,-6400,4240,9000,0},
    {-4240,-300,-85,-755,3100,45},{755,-300,-85,4240,3100,45},
    {-755,2120,-85,755,3100,45},
    {-3880,-200,1560,-1030,2300,1840},{1030,-200,1560,3880,2300,1840},
    {-3890,2100,0,3890,2600,1820},
    // Keep even repeated upward player impulses inside the saved volume.
    // Leave clearance for a resident springing off the tallest support.
    {-12600,6800,-7000,5200,9000,2600}
};
enum { EDGE_COUNT=sizeof edges/sizeof *edges, MAX_WALLS=40 };
typedef struct {Solid walls[MAX_WALLS]; int n; const Surface *surface;} Island;
static int free_at(const Island *area,int x,int z,int r){
    if(x< -11600+r||x>4240-r||z< -6080+r||z>1820-r)return 0;
    for(int i=4;i<area->n;i++){
        const Solid *b=area->walls+i;
        if(b->y0>800)continue;
        int a=max(0,max(b->x0-x,x-b->x1)),c=max(0,max(b->z0-z,z-b->z1));
        if(a<r&&c<r&&sq(a)+sq(c)<sq(r))return 0;
    }
    return 1;
}
static int deck(int x){return x< -4600;}
static int home(int x,int z){return x> -4240&&z< -210;}
static int in_area(int x,int z,int outside){return outside?deck(x):home(x,z);}
// The porch is a walkable extension of the outdoor play space. A
// journey still has to reach the requested side before it is complete.
static int playable(int x,int z,int outside){
    return in_area(x,z,outside)||(outside&&z>=0);
}
static void setup(void){
    Handling *s=&g.handling;
    *s=(Handling){.ready=1,.piece={
        {.kind=STEP_STOOL,.x=-1290,.z=-1810,.yaw=534},
        {.kind=LOW_BENCH,.x=1410,.z=-1710,.yaw=5884},
        {.kind=FORK,.x=260,.z=-1930,.yaw=423},
        {.kind=STEP_STOOL,.x=-6770,.z=-460,.yaw=160},
        {.kind=LOW_BENCH,.x=-8990,.z=-2130,.yaw=1150},
        {.kind=FORK,.x=-8050,.z=-3615,.yaw=773}
    }};
}
static int held_by(int id){
    for(int i=0;i<2;i++)if(g.handling.actor[i].held==id)return i;
    return -1;
}
typedef struct {int x,y,z,vx,vz,r,kind,mass;} Item;
static Item item(const Island *area,int id){
    if(id<=ITEMS){
        const Body *b=g.physics.den+id-1;
        const Surface *s=area->surface+id-1;
        return (Item){b->x,b->y,b->z,b->vx,b->vz,s->radius,0,s->mass};
    }
    const Compound *c=g.handling.piece+id-ITEMS-1;
    return (Item){c->x,compound_center(c),c->z,c->vx,c->vz,
        compound_radius(c->kind),c->kind,compound_mass(c->kind)};
}
static int portable(int id){
    return id>=1&&id<=THINGS&&(id<=ITEMS||compound_class(g.handling.piece[id-ITEMS-1].kind)==FORK);
}
static void rest(int i,int wait){
    Handler *h=g.handling.actor+i;
    Playmate *p=g.physics.pet+i;
    if(h->held)count(&h->placed);
    h->last=h->target;
    h->task=BROWSE;h->held=h->target=h->strain=h->time=h->until=0;
    p->effort=0;p->delay=wait;
    if(!p->reach)p->focus=0;
}
// Losing a load does not cancel the current journey.
static void release(int i){
    Handler *h=g.handling.actor+i;
    if(h->task!=TRAVEL){rest(i,42);return;}
    count(&h->placed);
    h->held=h->target=h->strain=0;
    g.physics.pet[i].focus=0;
}
// Impulses use the same floor axes as the camera. The native layer owns
// held state, including loss of grip on interruption.
int wood_impulse(Compound *c,int intent){
    int dx=(intent&511)-256,dz=((intent>>9)&511)-256,lift=(intent>>18)&63;
    if(!dx&&!dz&&!lift)return 0;
    int mass=compound_mass(c->kind);
    c->vx=limit(c->vx+dx*31000/(mass+1200),5500);
    c->vz=limit(c->vz+dz*31000/(mass+1200),5500);
    c->spin=limit(c->spin+dx*9-dz*5,4100);
    // Apply the swipe above the centre of mass. Heavy pieces are harder
    // to tip and a throw adds a larger angular impulse than a low slide.
    int lever=(lift+14)*1400/(mass+2200);
    c->wx=limit(c->wx+dz*lever,6000);
    c->wz=limit(c->wz-dx*lever,6000);
    c->vy=limit(c->vy+lift*60000/mass,4700);
    return 1;
}
static void command(int intent){
    Handling *s=&g.handling;
    if(intent==GO_OUT||intent==GO_IN){
        s->outside=intent==GO_OUT;
        for(int i=0;i<2;i++){
            Handler *h=s->actor+i;
            Playmate *p=g.physics.pet+i;
            if(!h->held)rest(i,0);
            h->task=TRAVEL;h->time=0;h->target=h->held;
            p->delay=0;
        }
        g.events|=ACCEPT;
    }else if((intent>>28)==2||((unsigned)intent>>26)==13){
        int scene=(intent>>26)&3,slot=(intent>>24)&3;
        int far=((unsigned)intent>>26)==13;
        if(slot>=ITEMS||(!far&&scene>1))return;
        if(far)scene=0;
        int id=scene?slot+1:ITEMS+1+slot+3*far;
        int who=held_by(id);
        if(!scene){
            if(!wood_impulse(s->piece+id-ITEMS-1,intent))return;
            g.events|=ACCEPT;
        }
        if(who>=0&&(g.events&ACCEPT))release(who);
    }
}

// The reachable floor is a flood over the same solids as collision. Cache
// only the static part of the graph, with separate open and closed sills.
// Movable objects can be pushed or vaulted, so they are not permanent cuts.
enum { W=79,H=39,CELLS=W*H };
static int gx(int n){return n%W*200-11400;}
static int gz(int n){return n/W*200-5900;}
static void steer(const Island *area,int i,int x,int z,int speed){
    Playmate *p=g.physics.pet+i,*peer=g.physics.pet+1-i;
    Handler *h=g.handling.actor+i;
    int dx=x-p->x,dz=z-p->z;
    int d=max(1,dist(dx,dz));
    if(h->time%9==1||h->time==0||d<820){
        if(d>820){
            static uint8_t grid[2][CELLS],ready[2];
            int open=g.handling.door>=40;
            if(!ready[open]){
                for(int n=0;n<CELLS;n++)grid[open][n]=free_at(area,gx(n),gz(n),376);
                ready[open]=1;
            }
            uint16_t queue[CELLS],parent[CELLS]={0};
            int first=0,near=INT_MAX;
            for(int n=0;n<CELLS;n++)if(grid[open][n]){
                int range=sq(p->x-gx(n))+sq(p->z-gz(n));
                if(range<near&&free_at(area,(p->x+gx(n))/2,(p->z+gz(n))/2,351)){near=range;first=n;}
            }
            queue[0]=first;parent[first]=first+1;
            int end=1,best=first;
            near=INT_MAX;
            for(int j=0;j<end;j++){
                int a=queue[j],r=sq(gx(a)-x)+sq(gz(a)-z);
                if(r<near){near=r;best=a;}
                if(near<sq(150))break;
                const int offsets[]={-1,1,-W,W};
                for(int k=0;k<4;k++){
                    int b=a+offsets[k];
                    if(b<0||b>=CELLS||parent[b]||!grid[open][b]||mag(gx(b)-gx(a))>200)continue;
                    if(sq(gx(b)-peer->x)+sq(gz(b)-peer->z)<sq(940))continue;
                    parent[b]=a+1;queue[end++]=b;
                }
            }
            int cause[4]={0},n=0;
            for(int a=best;a!=first;a=parent[a]-1)cause[n++%4]=a;
            if(n){
                int a=cause[(n-1)%4];
                // Look a few cells ahead on straight, clear ground.
                for(int j=1;j<min(n,4);j++){
                    int b=cause[(n-1-j)%4];
                    if(!free_at(area,(p->x+gx(b))/2,(p->z+gz(b))/2,382))break;
                    a=b;
                }
                dx=gx(a)-p->x;dz=gz(a)-p->z;
            }
        }
        d=max(1,dist(dx,dz));
        h->aim_x=dx*1000/d;h->aim_z=dz*1000/d;
    }
    int vx=h->aim_x*speed/1000,vz=h->aim_z*speed/1000;
    int accel=h->y&&!h->support?64:271;
    p->vx+=limit(vx-p->vx,accel);p->vz+=limit(vz-p->vz,accel);
}
// Select a clear patch from the actual room rather than assigning a
// destination to a particular prop. A companion and a free landing matter.
static void destination(const Island *area,int i,unsigned key){
    Handler *h=g.handling.actor+i;
    Playmate *p=g.physics.pet+i,*peer=g.physics.pet+1-i;
    int best=INT_MIN;
    for(int j=0;j<18;j++){
        key=mix(key+123u);
        int x=g.handling.outside?-10600+(int)(key%5000):-1770+(int)(key%3541);
        int z=g.handling.outside?-4600+(int)((key>>12)%5400):-4260+(int)((key>>12)%3240);
        if(!free_at(area,x,z,580))continue;
        int sep=dist(peer->x-x,peer->z-z);
        int value=min(2100,dist(x-p->x,z-p->z))-mag(sep-(i?2360:1570))/3;
        for(int k=0;k<PIECES;k++){
            Compound *c=g.handling.piece+k;
            value-=max(0,1130-dist(x-c->x,z-c->z));
        }
        if(value>best){h->tx=x;h->tz=z;best=value;}
    }
}
static void decide(const Island *area,int i){
    Handler *h=g.handling.actor+i,*other=g.handling.actor+1-i;
    Playmate *p=g.physics.pet+i;
    unsigned key=choice(i);
    int top=INT_MIN,task=BROWSE,target=0;
    for(int id=1;id<=THINGS;id++){
        Item o=item(area,id);
        if(held_by(id)>=0||!playable(o.x,o.z,g.handling.outside)||o.y>890)continue;
        int distance=dist(p->x-o.x,p->z-o.z),motion=mag(o.vx)+mag(o.vz);
        unsigned u=mix(key+id*71u);
        int score=(int)(u%2570)-distance/2+min(2200,motion);
        score-=id==other->target?2510:0;
        score-=id==h->last?2030:0;
        int action;
        if(!o.kind){
            score+=id==(i?3:1)?620:290;
            action=motion>800||(u>>8)%10<5?BAT:FETCH_OBJECT;
        }else if(compound_class(o.kind)==FORK){
            action=FETCH_OBJECT;
            score+=i?430:80;
        }else{
            // Crowded paths favour shoving. A clear run-up favours
            // springing onto the top, particularly in open country.
            int runway=distance-o.r;
            action=runway>680&&(u>>8)%10<(g.handling.outside?8:4)?CLIMB:SHOVE;
            score+=g.handling.outside?645:260;
            if(o.mass>9000&&action==SHOVE)score-=175;
        }
        // A pupil tries the leap on real furniture. A wary resident
        // favours an object clear of the companion's working area.
        const Bond *bond=&g.residents[i].bond;
        if(bond->lessons>=2 && bond->respect>=45 && action==SHOVE && distance-o.r>680)
            action=CLIMB;
        if(bond->strain>=30 && dist(o.x-g.physics.pet[1-i].x,o.z-g.physics.pet[1-i].z)<1550)
            score-=2100;
        if(bond->trust>=55 && !bond->strain && id==other->last)score+=1050;
        // Prefer nearby things on the open floor. If everything has
        // drifted onto the porch, favour fetching a load back to it.
        if(g.handling.outside&&!deck(o.x)){
            score-=6000;
            if(portable(id)){
                score+=2100;
                action=FETCH_OBJECT;
            }
        }
        if(score>top){top=score;task=action;target=id;}
    }
    h->time=0;h->until=198;h->task=task;h->target=target;
    p->focus=target<=ITEMS?target:0;
    if(!target){destination(area,i,key);h->until=87;}
}
void land(Handler *h,Playmate *p,Compound *pieces){
    int id=0,base=0;
    for(int j=0;j<PIECES;j++){
        const Compound *c=pieces+j;
        if(!c->kind||compound_class(c->kind)==FORK||mag(p->x-c->x)>1100||mag(p->z-c->z)>1100)continue;
        int height=compound_support(c,p->x,p->z,97);
        // A rider can follow a small rise underfoot. A falling paw must
        // approach the actual top from above, including on a tipped seat.
        if(height>base&&height<=h->y+(h->support==j+1?65:12)){
            id=j+1;base=height;
        }
    }
    Compound *surface=id?pieces+id-1:NULL;
    h->vy-=164;
    int next=h->y+h->vy/60;
    if(next<=base&&h->vy<=0){
        if(id&&h->support!=id){
            count(&h->landings);
            surface->vx=limit(surface->vx+p->vx/13,5800);
            surface->vz=limit(surface->vz+p->vz/13,5800);
        }
        h->y=base;h->vy=0;h->support=id;
    }else{
        h->y=max(0,next);h->support=0;
    }
}
// Keep the actor above the actual support. A takeoff is an impulse and
// retains horizontal momentum. Moving the support can make a jump miss.
void takeoff(Handler *h,Playmate *p,Compound *pieces,int height){
    if(h->vy||(!h->support&&h->y))return;
    if(h->support){
        Compound *c=pieces+h->support-1;
        c->vx=limit(c->vx-p->vx/8,5000);
        c->vz=limit(c->vz-p->vz/8,5000);
        count(&h->launches);
    }
    h->vy=height;h->support=0;
}
// A damped point constraint. Hands have bounded force. Collisions still
// act on a load, so catching a fork in the jamb can pull it free.
static int drive(int v,int error,int follow,int force){
    int demand=limit(error*13+follow,4000);
    return limit(v+limit((demand-v)*5/9,force),5300);
}
int constrain_load(Handler *h,const Playmate *p,Body *balls,Compound *pieces,const Surface *mat){
    int id=h->held;
    if(!id)return 1;
    Item o;
    if(id<=ITEMS){
        Body *b=balls+id-1;
        o=(Item){.x=b->x,.y=b->y,.z=b->z,.mass=mat[id-1].mass};
    }else{
        Compound *c=pieces+id-ITEMS-1;
        o=(Item){.x=c->x,.y=compound_center(c),.z=c->z,.kind=c->kind,.mass=compound_mass(c->kind)};
    }
    if(mag(o.x-p->x)>1380||mag(o.z-p->z)>1380)return 0;
    int d=max(1,dist(h->aim_x,h->aim_z));
    int reach=o.kind?746:588;
    int dx=reach*h->aim_x/d,dz=reach*h->aim_z/d;
    // A turn takes the load around the chest. Limit the angle from the
    // actual load to the requested paw position to ~0.33 rad per step.
    // The shorter arc comes from the sign of the planar cross product.
    int a=o.x-p->x,b=o.z-p->z,r=dist(a,b);
    if(r>120&&a*dx+b*dz<r*(reach*946/1000)){
        int side=a*dz>b*dx?325:-325;
        dx=(946*a-side*b)/r*reach/1000;
        dz=(946*b+side*a)/r*reach/1000;
    }
    int x=p->x+dx-o.x,z=p->z+dz-o.z;
    int y=h->y+555-o.y;
    if(sq(x)+sq(z)+sq(y)>sq(690))h->strain++;else h->strain=0;
    if(h->strain>16||dist(o.x-p->x,o.z-p->z)>1380)return 0;
    int power=min(1430,409000/o.mass);
    if(id<=ITEMS){
        Body *b=balls+id-1;
        b->vx=drive(b->vx,x,p->vx,power);b->vz=drive(b->vz,z,p->vz,power);
        b->vy=drive(b->vy,y,h->vy+260,power);b->sleep=0;
    }else{
        Compound *c=pieces+id-ITEMS-1;
        c->vx=drive(c->vx,x,p->vx,power);c->vz=drive(c->vz,z,p->vz,power);
        c->vy=drive(c->vy,y,h->vy+260,power);
        c->spin=limit(c->spin*3/4+(x-z)/2,2100);
        c->wx=c->wx*7/8;c->wz=c->wz*7/8;
    }
    return 1;
}
// The pressure point sets the torque direction. The shorter arm on a
// heavy bench makes it move differently from a stool.
int shove(Compound *c,const Playmate *p,int i){
    if(!compound_hit(c,p->x,p->z,597,0,780))return 0;
    int force=830000/compound_mass(c->kind);
    int dx=c->x-p->x,dz=c->z-p->z,r=max(1,dist(dx,dz));
    c->vx=limit(c->vx+force*dx/r,2250);
    c->vz=limit(c->vz+force*dz/r,2250);
    c->spin=limit(c->spin+(i?1:-1)*force/2,1500);
    c->wx=limit(c->wx+force*dz/r,4500);
    c->wz=limit(c->wz-force*dx/r,4500);
    return 1;
}
static int touchable(const Island *area,Playmate *p,Item o){
    return free_at(area,(p->x+o.x)/2,(p->z+o.z)/2,52)&&o.y<843;
}
static void take(int i,int id,Item o){
    Playmate *p=g.physics.pet+i;
    Handler *h=g.handling.actor+i;
    int d=max(1,dist(o.x-p->x,o.z-p->z));
    h->aim_x=(o.x-p->x)*1000/d;h->aim_z=(o.z-p->z)*1000/d;
    h->held=h->target=id;h->strain=0;
    p->focus=id<=ITEMS?id:0;
    count(&h->grips);
}
// Both walking and den motors use the same test. An earlier kindness
// changes who closes the distance. It never lets an arm reach farther.
static int occupied_paws(const Handler *team,int i){
    const Handler *a=team+i,*b=team+1-i;
    if(g.yard.state||a->held||a->y||a->vy||b->y||b->vy||
       g.move[i].stage||g.move[1-i].stage)return 1;
    if(g.walk.site)return g.walk.agent[i].goal==DOZE||g.walk.agent[1-i].goal==DOZE;
    return g.physics.pet[i].reach||g.residents[i].action==GREET;
}
static int identity(int slot){
    return g.walk.site?g.atlas.records[g.atlas.active-1].id[slot-1]:slot;
}
static int bracing(int i,int slot){
    return help_busy()&&help_get(1355)&&help_get(1349)==i+1&&
           help_get(1350)<12&&help_get(1351)==identity(slot);
}
int spotting_distance(int i){
    if(g.walk.site&&!g.atlas.active)return 0;
    const Handler *team=g.walk.site?g.atlas.actor:g.handling.actor,*carrier=team+1-i;
    int slot=carrier->held;
    if(!slot||occupied_paws(team,i))return 0;
    if(help_busy())return bracing(i,slot)?1450:0;
    // Reserve attention for tools, hardwood or a slipping grip. A fresh
    // opportunity lasts only while the first few strides are uncertain.
    if((slot<3&&!carrier->strain)||carrier->time>210)return 0;
    int urge=help_motive(i);
    if(!urge)return 0;
    return 2500+min(2200,urge*22);
}

// Segment against the same wall and door solids as the contact solver.
// This is called only at short range, including on long road coordinates.
static int free_arm(const MoveSpace *s,int x,int z,int u,int v){
    int a=z-v,b=u-x;
    for(int j=0;j<s->n;j++){
        const Solid *w=s->walls+j;
        if(w->y0>520||w->y1<520||max(x,u)<w->x0||min(x,u)>w->x1||
           max(z,v)<w->z0||min(z,v)>w->z1)continue;
        int64_t lo=(int64_t)a*((a<0?w->x1:w->x0)-x)+(int64_t)b*((b<0?w->z1:w->z0)-z);
        int64_t hi=(int64_t)a*((a<0?w->x0:w->x1)-x)+(int64_t)b*((b<0?w->z0:w->z1)-z);
        if(lo<=0&&hi>=0)return 0;
    }
    return 1;
}
// Assist through the shoulder on a held load. A second support shares
// accumulated grip strain, steadies pitch and adds bounded lift toward a
// higher carry position. Ownership, collision and gravity remain live.
void steady_pair(const MoveSpace *s,const Pusher *bodies){
    for(int i=0;i<2;i++){
        Handler *other=s->actors+1-i;
        int held=other->held,slot=held?held:other->task==SHOVE?other->target:0;
        if(!slot||occupied_paws(s->actors,i))continue;
        const Pusher *a=bodies+i,*b=bodies+1-i;
        int x=a->x+a->vx/60,z=a->z+a->vz/60,u=b->x+b->vx/60,v=b->z+b->vz/60;
        int r=held?1060:2250;
        if(mag(x-u)>r||mag(z-v)>r||sq(x-u)+sq(z-v)>sq(r)||!free_arm(s,x,z,u,v))continue;
        int continuing=bracing(i,slot);
        if(!continuing&&help_busy())continue;
        Compound *wood=slot<=ITEMS?NULL:s->pieces+(slot-ITEMS-1);
        int recalled=help_motive(i)>0;
        if(held){
            if(!continuing&&!spotting_distance(i)&&other->strain<4)continue;
            Body *ball=wood?NULL:s->balls+slot-1;
            int *vy=wood?&wood->vy:&ball->vy;
            int y=wood?compound_center(wood):ball->y;
            int force=wood?360000/compound_mass(wood->kind):540;
            *vy=drive(*vy,635-y,260,min(580,force));
            if(wood){wood->wx=wood->wx*2/3;wood->wz=wood->wz*2/3;}
            else ball->sleep=0;
            other->strain=max(0,other->strain-3);
        }else{
            // A heavy shove can tip a cabinet or a bench. Catch its far
            // edge only while both paws are actually within the footprint.
            if(!wood||compound_mass(wood->kind)<3000||
               !compound_hit(wood,x,z,640,0,780)||!compound_hit(wood,u,v,640,0,780)||
               !free_arm(s,x,z,wood->x,wood->z)||!free_arm(s,u,v,wood->x,wood->z))continue;
            int spin=mag(wood->wx)+mag(wood->wz);
            if(spin<(recalled?65:600))continue;
            wood->wx/=2;wood->wz/=2;
        }
        if(!continuing)help_contact(i,identity(slot),1,recalled);
        return;
    }
}
static void act(const Island *area,int i){
    Handling *s=&g.handling;
    Handler *h=s->actor+i;
    Playmate *p=g.physics.pet+i,*peer=g.physics.pet+1-i;
    int tempo=g.residents[i].temperament;
    if(p->reach&&!--p->reach&&!h->task)p->focus=0;
    int greet=g.residents[i].action==GREET;
    int there=in_area(p->x,p->z,s->outside);
    if(h->task!=TRAVEL&&!playable(p->x,p->z,s->outside)){
        h->task=TRAVEL;h->target=h->held;h->time=0;p->delay=0;
    }
    int reach_peer=spotting_distance(i);
    if(reach_peer&&h->task!=TRAVEL&&in_area(peer->x,peer->z,s->outside)){
        int x=p->x-peer->x,z=p->z-peer->z,d=max(1,dist(x,z));
        if(d<=reach_peer){
            // Approach the nearest shoulder. Keep the original errand
            // when the carrier moves away or sets the burden down.
            steer(area,i,peer->x+x*955/d,peer->z+z*955/d,max_speed(i));
            return;
        }
    }
    if(p->delay||greet){
        if(p->delay)--p->delay;
        // Braking needs traction. A pause in the air preserves momentum.
        if(!h->y||h->support){p->vx=p->vx*4/5;p->vz=p->vz*4/5;}
        return;
    }
    if(!h->time&&h->task!=TRAVEL)decide(area,i);
    count(&h->time);
    int speed=max_speed(i);
    if(h->task==TRAVEL){
        // The two residents independently find a route through the open
        // floor. Pick up a nearby load only if it actually fits a paw.
        if(h->time==1&&!h->held){
            int best=830;
            for(int id=1;id<=THINGS;id++)if(portable(id)&&held_by(id)<0){
                Item o=item(area,id);
                int d=dist(o.x-p->x,o.z-p->z);
                if(d<best&&touchable(area,p,o)){
                    h->target=id;best=d;
                }
            }
            if(h->target)take(i,h->target,item(area,h->target));
        }
        h->tx=s->outside?(i?-8350:-7400):(i?900:-900);
        h->tz=s->outside?(i?-2100:-410):(i?-3250:-2540);
        if(there&&(s->outside?p->x< -6100:p->z< -1800)){
            if(h->held)count(&h->transfers);
            count(&s->crossings);
            rest(i,18);
        }else if(s->door<40&&!there){p->vx=p->vz=0;}
        else steer(area,i,h->tx,h->tz,speed);
        return;
    }
    // Any landing can leave the feet on a seat, including accidental
    // ones while reaching for something else. Find a clear run-out and
    // build speed along the actual support before springing off the edge.
    if(h->support&&!h->held){
        int id=ITEMS+h->support;
        if(h->task!=CLIMB||h->target!=id||!h->strain){
            h->task=CLIMB;h->target=id;h->strain=1;h->until=198;
            p->focus=0;
            destination(area,i,choice(i));
        }
        int x=h->tx-p->x,z=h->tz-p->z,r=max(1,dist(x,z));
        p->vx+=limit(x*speed/r-p->vx,340);
        p->vz+=limit(z*speed/r-p->vz,340);
        Compound *base=s->piece+h->support-1;
        if(++h->strain>12||compound_support(base,p->x+p->vx/24,p->z+p->vz/24,85)<0){
            takeoff(h,p,s->piece,2920+tempo/2);
            rest(i,44);
        }
        return;
    }
    if(h->time>h->until){
        rest(i,32+(int)(choice(i)%49));return;
    }
    if(h->task==MOVE_LOAD||h->task==BROWSE){
        if(dist(p->x-h->tx,p->z-h->tz)<265){
            rest(i,42+(int)(choice(i)%70));return;
        }
        steer(area,i,h->tx,h->tz,speed*3/4);return;
    }
    int id=h->target;
    if(!id||held_by(id)>=0){rest(i,7);return;}
    Item o=item(area,id);
    int dx=o.x-p->x,dz=o.z-p->z,d=dist(dx,dz);
    int reach=o.r+640;
    if(!playable(o.x,o.z,s->outside)){rest(i,8);return;}
    if(h->task==CLIMB){
        steer(area,i,o.x,o.z,speed);
        // Choose a ballistic arc to arrive over the top after the apex.
        if(!h->y&&!h->vy&&d<speed*53/100+105&&d>330)
            takeoff(h,p,s->piece,compound_class(o.kind)==LOW_BENCH?3880:3510);
        return;
    }
    if(h->task==SHOVE){
        Compound *c=s->piece+id-ITEMS-1;
        if(!h->y&&shove(c,p,i)){
            if(!h->strain)count(&h->pushes);
            ++h->strain;p->reach=15;
            if(h->strain>=21){rest(i,56);return;}
        }
        steer(area,i,o.x,o.z,min(speed,1500));return;
    }
    if(d<=reach&&touchable(area,p,o)&&h->y<200){
        if(h->task==BAT){
            unsigned u=choice(i);
            physics_bat(p,peer,g.physics.den+id-1,tempo,u);
            count(&p->hits);
            p->reach=21;
            rest(i,68+(int)(u%86)+(1000-tempo)/15);
        }else{
            take(i,id,o);
            h->task=MOVE_LOAD;h->time=1;h->until=154;
            destination(area,i,choice(i));
        }
    }else steer(area,i,o.x+o.vx/9,o.z+o.vz/9,speed*3/4);
}
static int clear_step(const Island *area,int x,int z,Playmate *peer){
    return free_at(area,x,z,363)&&sq(x-peer->x)+sq(z-peer->z)>=sq(940);
}
static Pusher move(const Island *area,const MoveSpace *space,int i){
    Handler *h=g.handling.actor+i;
    Playmate *p=g.physics.pet+i,*peer=g.physics.pet+1-i;
    int x=p->x,z=p->z;
    int dx=(p->vx+(p->vx<0?-30:30))/60,dz=(p->vz+(p->vz<0?-30:30))/60;
    if(h->support){
        const Compound *c=g.handling.piece+h->support-1;
        dx+=c->vx/60;dz+=c->vz/60;
    }
    if(clear_step(area,x+dx,z,peer))p->x+=dx;else p->vx=0;
    if(clear_step(area,p->x,z+dz,peer))p->z+=dz;else p->vz=0;
    if(x!=p->x||z!=p->z)count(&h->steps);
    land(h,p,g.handling.piece);
    move_finish(space,p,i);
    if(!constrain_load(h,p,g.physics.den,g.handling.piece,area->surface))release(i);
    return (Pusher){x,z,(p->x-x)*60,(p->z-z)*60,360,778};
}

void handling_step(int intent,const Solid *fixed,int count_fixed,const Surface *surface){
    Handling *s=&g.handling;
    g.atlas.ready=1;
    if(!s->ready)setup();
    if(g.tick==g.progress.den_since&&!g.substep){
        s->outside=s->door=0;
        for(int i=0;i<2;i++){
            rest(i,i?207:154);
            Handler *h=s->actor+i;
            h->y=h->vy=h->support=0;
        }
    }
    Island area={.n=EDGE_COUNT+count_fixed,.surface=surface};
    if(area.n+1>MAX_WALLS)return;
    memcpy(area.walls,edges,sizeof edges);
    memcpy(area.walls+EDGE_COUNT,fixed,count_fixed*sizeof(Solid));
    command(intent);
    int close=!s->outside;
    for(int i=0;i<2;i++)if(!home(g.physics.pet[i].x,g.physics.pet[i].z)||
        g.physics.pet[i].z> -1100)close=0;
    if(!s->outside)for(int id=1;id<=THINGS;id++){
        Item o=item(&area,id);
        if(mag(o.x)<800+o.r&&mag(o.z)<110+o.r)close=0;
    }
    if(s->outside&&s->door<60)s->door++;
    else if(close&&s->door)s->door--;
    if(s->door<40)area.walls[area.n++]=(Solid){-755,-100,-85,755,2120,45};
    MoveSpace space={g.physics.den,s->piece,surface,s->actor,area.walls,area.n,(1<<THINGS)-1};
    Pusher pushes[2],low[2];int feet[2],n=0;
    for(int i=0;i<2;i++){
        if(!move_begin(&space,g.physics.pet+i,i,intent))act(&area,i);
        pushes[i]=move(&area,&space,i);feet[i]=s->actor[i].y;
        if(feet[i]<210)low[n++]=pushes[i];
    }
    steady_pair(&space,pushes);
    dynamics_step(g.physics.den,surface,ITEMS,area.walls,area.n,low,n);
    compound_step(s->piece,PIECES,area.walls,area.n,pushes,feet,2,g.physics.den,surface,ITEMS);
}
int rotation_get(const Compound *c,int offset){
    const int q[]={c->qx,c->qy,c->qz,c->qw,c->wx,c->wz};
    return q[offset];
}
int handling_get(int field){
    const Handling *s=&g.handling;
    int k=field-HAND_STATE;
    if(!s->ready||k<0)return 0;
    if(field==LIVE_MASK)return (1<<THINGS)-1;
    if(field>=ID_FIRST)return field<ID_FIRST+THINGS?field-ID_FIRST+1:0;
    if(field>=ROTATION_FIRST){
        int slot=field-ROTATION_FIRST;
        return rotation_get(s->piece+slot/6,slot%6);
    }
    if(k>=80)return s->actor[k-80].target;
#define VALUE(x) x,
    if(k<4){const int a[]={s->ready,s->outside,s->door,s->crossings};return a[k];}
    if(field<HAND_BASE){
        int j=field-PIECE_BASE;
        const int a[]={COMPOUND_WORDS(VALUE,s->piece[j/9])};return a[j%9];
    }
    int j=field-HAND_BASE;
    const int a[]={HAND_POSE(VALUE,s->actor[j/11])};return a[j%11];
#undef VALUE
}
int handling_record(void){
    unsigned sum=0;
#define HASH(x) sum=(sum^(unsigned)g.x)*16777619u;
    HANDLING_FIELDS(HASH)
    for(int j=0;j<PIECES;j++)for(int k=0;k<6;k++)
        sum=(sum^(unsigned)rotation_get(g.handling.piece+j,k))*16777619u;
#undef HASH
    return (int)(sum&INT_MAX);
}
static int inside(int x,int z){
    return x>=-11600&&x<=4240&&z>=-6080&&z<=1820;
}
int handling_valid(const Garden *state){
    const Handling *s=&state->handling;
    if(s->ready!=1||!state->physics.furnished||(unsigned)s->outside>1||
        (unsigned)s->door>60||(unsigned)s->crossings>MAX_TICK)return 0;
    for(int i=0;i<PIECES;i++){
        const Compound *c=s->piece+i;
        if(c->kind!=1+i%3||!compound_valid(c)||!inside(c->x,c->z)||c->y< -1100||c->y>8000||
           (unsigned)c->yaw>=6283||c->spin< -6000||c->spin>6000||
           c->vx< -6000||c->vx>6000||c->vy< -6000||c->vy>6000||
           c->vz< -6000||c->vz>6000)return 0;
    }
    for(int i=0;i<2;i++){
        const Handler *h=s->actor+i;
        if((unsigned)h->task>TRAVEL||(unsigned)h->support>PIECES||(unsigned)h->y>8000||
           h->vy< -14000||h->vy>5000||(unsigned)h->time>MAX_TICK||
           (unsigned)h->until>300||(unsigned)h->strain>22||(unsigned)h->target>THINGS||
           (unsigned)h->last>THINGS||!inside(h->tx,h->tz)||
           h->aim_x< -1400||h->aim_x>1400||h->aim_z< -1400||h->aim_z>1400)return 0;
        if(h->held&&(h->held!=h->target||h->held==s->actor[1-i].held||
            !(h->held<=ITEMS||h->held==6||h->held==9)||
            (h->task!=MOVE_LOAD&&h->task!=TRAVEL)))return 0;
        if(h->task==MOVE_LOAD&&!h->held)return 0;
        if((h->task==SHOVE||h->task==CLIMB)&&(h->target<=ITEMS||h->target%3==0))return 0;
        if(h->task==BAT&&(!h->target||h->target>ITEMS||state->physics.pet[i].focus!=h->target))return 0;
        if(h->task==FETCH_OBJECT&&(!h->target||(h->target>ITEMS&&h->target%3)))return 0;
        if((unsigned)h->grips>MAX_TICK||(unsigned)h->placed>(unsigned)h->grips||
            (unsigned)h->pushes>MAX_TICK||(unsigned)h->launches>MAX_TICK||
            (unsigned)h->steps>MAX_TICK||(unsigned)h->landings>MAX_TICK||
            (unsigned)h->transfers>MAX_TICK)return 0;
    }
    return 1;
}
