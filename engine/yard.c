// The approach belongs to the same signed road in both directions. The
// walkers stay at their exact trail samples while the second island runs.
#include "trail.h"
#include <string.h>
enum { SEEN=1, ACTIVE_YARD, RETURN, PASSED };
enum { FLOOR, CARRIED, HAULED, DELIVERED, SEIZED };
enum { STAND, CHAIN, FETCH_LOAD, EXIT_RUT, POINT, SOUTH };
enum { WALKING_Y, SWING, VAULT, SLAM, SHAKEN };
enum { ENTRY=1, QUIET, RING, BAIT, LIFT, DROP, SAVED, LOST, STRUCK, EMPTY_BAG,
       ON_ROAD, STOLEN, BUSY_HANDS, NEED_XP, RETREAT, DIG_IN, HELD };
static int direction(const FarmWalk *w){
    const struct Trail *p=&w->path;
    if(!travelling(p->phase))return 0;
    if(p->i==-15318 && p->j==8506 && p->to_i==-15316 && p->to_j==8501)return 1;
    if(p->i==-15316 && p->j==8501 && p->to_i==-15318 && p->to_j==8506)return -1;
    return 0;
}
static int ox(int d){return d==1?13000:-51000;}
static int oz(int d){return d==1?-120000:40000;}
static int sq(int x){return x*x;}
static int close_to(int x,int z,int u,int v,int r){return sq(x-u)+sq(z-v)<=sq(r);}
static int near(const YardBody *b,int x,int z,int r){return close_to(b->x,b->z,x,z,r);}
static int limit(int x,int n){return x>n?n:x< -n?-n:x;}
static void revise(Yard *y){y->serial=(y->serial+1)&MAX_TICK;g.events|=CHANGE;}
static void note(Yard *y,int event){y->event=event;y->when=y->time;}
static void route(Yard *y,int goal){y->goal=goal;y->stage=0;y->rest=0;}
static void returning(Yard *y){y->state=RETURN;route(y,EXIT_RUT);revise(y);}
static void road_pose(Yard *y){
    for(int i=0;i<2;i++){
        const Walker *w=&g.walk.agent[i];
        y->b[i]=(YardBody){.x=w->x-ox(y->route),.z=w->z-oz(y->route)};
    }
}
// One pre-existing market lot is taken out of circulation. The holder
// funds the crew from county cash. Neither is a letter or freight order.
static int dispatch(Yard *y){
    int owner=0;
    for(int i=0;i<g.atlas.count;i++){
        const Patch *p=&g.atlas.records[i];
        if(!p->road&&p->i==-15318&&p->j==8506&&g.homes.records[i].visits)owner=i+1;
    }
    County *c=g.caravan.county+920;
    if(!owner||!c->cash||g.homes.records[owner-1].stock[0]>=18)return 0;
    int source=c->stock[0]<7;
    if(!source)--c->stock[0];
    else if(g.market.stock[0][0]>=7)--g.market.stock[0][0];
    else return 0;
    --c->cash;
    consign_claim(owner,source);
    y->owner=owner;y->iron=1;y->x=17000;y->z=12000;
    swarm_init(y);
    return 1;
}
static void settle(Yard *y,int saved){
    Homestead *f=&g.homes.records[y->owner-1];
    if(saved&&f->stock[0]>=18)return;
    if(saved){
        ++f->stock[0];
        y->load=DELIVERED;y->brace=0;
    }else{
        // The crew eats the seized fruit at the wagon.
        y->load=SEIZED;
    }
    int courier=help_get(1351)==HELP_CRATE ? help_get(1349)-1 :
                y->b[0].hit>y->b[1].hit;
    consign_yard(y->owner,saved,0,courier,0);
    note(y,saved?SAVED:LOST);revise(y);g.events|=AWARD;
}
static void drop(Yard *y){
    if(y->load==CARRIED){
        y->dx=y->b[0].vx;y->dz=y->b[0].vz;y->roll=1;
    }
    y->load=FLOOR;y->brace=0;
    if(y->state!=RETURN)route(y,STAND);
    note(y,DROP);revise(y);
}
static int posture(const Yard *y){return y->state==ACTIVE_YARD || y->state==RETURN;}
static void begin(YardBody *a,int phase){
    a->phase=phase;a->age=a->aux=a->y=0;
}
void yard_hit(Yard *y,int victim,int attacker){
    YardBody *b=y->b+victim,*enemy=y->b+attacker;
    // The swept charge already tested altitude and the actual body.
    if(y->state!=ACTIVE_YARD||b->cool)return;
    int again=b->hit>0;
    if(y->brace&&y->load==CARRIED){
        enemy->hit=19;b->cool=20;
        // Only a connected strike transfers load through the opposite paw.
        YardBody *other=y->b+1-victim;
        if(!other->phase)help_contact(1-victim,HELP_CRATE,
            yard_line(b->x,b->z,other->x,other->z),0);
        note(y,HELD);return;
    }
    b->hit=62;b->cool=20;
    begin(b,SHAKEN);
    // Recoil follows the committed shove, including on an oblique hit.
    b->aimx=limit(enemy->aimx*115/1000,115);
    b->aimz=limit(enemy->aimz*115/1000,115);
    note(y,STRUCK);
    if(again&&y->load==CARRIED)drop(y);
    if(again&&y->b[1-victim].hit>0 && y->load!=CARRIED){
        returning(y);note(y,RETREAT);
    }
}
static int airborne(int phase){return phase==VAULT||phase==SLAM;}
static void jump_or_sweep(Yard *y,int intent){
    if(y->load==CARRIED){
        if(intent==YARD_SWEEP){
            if(!y->winded){y->brace=22;y->winded=46;note(y,DIG_IN);}
        }else note(y,BUSY_HANDS);
        return;
    }
    int started=0;
    for(int i=0;i<2;i++){
        YardBody *b=&y->b[i];
        if(intent==YARD_JUMP&&b->phase==VAULT&&b->age>=4&&!b->aux&&practice_level(i)>=2){
            b->age=0;b->aux=1;b->focus=b->y;started=1;
        }else if(intent==YARD_DIVE&&b->phase==VAULT&&practice_level(i)>=3){
            b->focus=b->y;begin(b,SLAM);started=1;
        }else if(intent!=YARD_DIVE&&!b->phase){
            b->focus=0;begin(b,intent==YARD_SWEEP?SWING:VAULT);
            if(intent==YARD_SWEEP)swarm_aim(y,i);
            started=1;
        }
    }
    if(!started&&intent==YARD_DIVE)note(y,NEED_XP);
}
int yard_intent(int intent){
    Yard *y=&g.yard;
    int point=(unsigned)intent>>24==0x38;
    if(!point&&(intent<YARD_START||intent>170)){
        // During an encounter the old island cannot process a stale touch.
        if(intent==END_WALK&&y->state&&!posture(y)&&!y->preview){
            y->state=0;revise(y);
        }
        return posture(y) || y->preview;
    }
    if(y->state!=SEEN&&y->state!=ACTIVE_YARD)return 1;
    int x=((intent>>12)&4095)*10,z=(intent&4095)*10;
    if(point&&(x<500||x>29500||z<500||z>29500))return 1;
    if(intent==170){
        if(y->state==SEEN){y->preview=1;g.events|=ACCEPT|CHANGE;}
        return 1;
    }
    if(y->state==SEEN){
        y->preview=0;
        if(intent==YARD_RUTS||intent==YARD_SOUTH){
            y->state=PASSED;revise(y);g.events|=ACCEPT;return 1;
        }
        y->state=ACTIVE_YARD;road_pose(y);note(y,ENTRY);revise(y);
    }
    if(point){
        if(y->load==CARRIED?yard_clear(x,z,1370):yard_clear(x,z-440,370)&&yard_clear(x,z+440,370)){
            y->tx=x;y->tz=z;route(y,POINT);
        }
    }else if(intent==YARD_RUTS||intent==YARD_SOUTH){
        if(y->load==CARRIED)route(y,intent==YARD_SOUTH?SOUTH:EXIT_RUT);
        else returning(y);
    }else if(intent==YARD_FRUIT){
        if(y->load==CARRIED)note(y,BUSY_HANDS);
        else if(!g.progress.bag[0])note(y,EMPTY_BAG);
        else if(!y->lure){
            --g.progress.bag[0];y->lure=360;note(y,BAIT);revise(y);
        }
    }else if(intent==YARD_DROP){
        if(y->load==CARRIED)drop(y);
    }else if(intent==YARD_IRON){
        if(y->load==CARRIED)note(y,BUSY_HANDS);
        else if(y->iron)route(y,CHAIN);
    }else if(intent==YARD_CRATE){
        if(y->load==FLOOR||y->load==HAULED)route(y,FETCH_LOAD);
    }else if(intent>=YARD_SWEEP&&intent<=YARD_DIVE)jump_or_sweep(y,intent);
    else route(y,STAND);
    g.events|=ACCEPT;
    return 1;
}
static void strike(Yard *y,int who,int dive){
    int hauled=y->load==HAULED;
    int hit=swarm_strike(y,who,dive);
    if(hit&2){
        y->iron=0;
        if(y->goal==CHAIN)route(y,STAND);
        note(y,QUIET);revise(y);
    }
    if(hauled&&y->load==FLOOR)drop(y);
    if(dive&&!y->alarm){y->alarm=1;note(y,RING);}
    if(hit)y->b[who].focus=hit;
}
static void motion(Yard *y,int i){
    YardBody *a=y->b+i;
    if(a->hit)--a->hit;
    if(a->cool)--a->cool;
    a->vx=a->vz=0;
    if(!a->phase)return;
    int t=++a->age;
    switch(a->phase){
        case SHAKEN:
            if(t<7&&yard_clear(a->x+a->aimx,a->z+a->aimz,370)){
                a->vx=a->aimx;a->vz=a->aimz;
                a->x+=a->vx;a->z+=a->vz;
            }
            if(t>=12){begin(a,0);a->aimx=-a->aimx;a->aimz=-a->aimz;}
            return;
        case SWING:
            if(t>=3&&t<=7)strike(y,i,0);
            if(t<12)return;
            practice_reward(i,2,a->focus&1);
            break;
        case VAULT:
            a->y=13*t*(20-t)+a->focus*(20-t)/20;
            if(t<20)return;
            practice_reward(i,a->aux,0);
            break;
        case SLAM:
            a->y=a->focus*(9-t)/9;
            if(t<9)return;
            strike(y,i,1);
            practice_reward(i,3,a->focus&1);
            break;
    }
    begin(a,0);a->focus=0;
}
static int seek(YardBody *a,int tx,int tz,int speed){
    if(!a->phase||airborne(a->phase)){
        yard_steer(a->x,a->z,tx,tz,370,speed,&a->vx,&a->vz);
        a->x+=a->vx;a->z+=a->vz;
        if(a->vx||a->vz){a->aimx=a->vx*2/3;a->aimz=a->vz*2/3;}
    }
    return near(a,tx,tz,115);
}
// Two grip sockets on one constrained load. Navigate the entire swept
// envelope. Collision and speed therefore change as soon as either lets go.
static void carry(Yard *y,int old_x,int old_z){
    // The crew must actually see a carrier on the other side of the fence.
    int witness=0;
    for(int j=2;j<5;j++)for(int i=0;i<2;i++){
        YardBody *a=y->b+j,*b=y->b+i;
        if(!a->hit&&near(a,b->x,b->z,7200)&&yard_line(a->x,a->z,b->x,b->z))
            witness|=1<<(j-2);
    }
    if(witness)consign_sighting(witness);
    int vx=0,vz=0,goal=y->goal;
    int tx=4400,tz=25700;
    if(goal==POINT){tx=y->tx;tz=y->tz;}
    if(goal==SOUTH&&y->stage<2){tx=y->stage?4400:16000;tz=27300;}
    if(goal&&!(y->b[0].phase||y->b[1].phase)){
        int speed=(y->b[0].hit||y->b[1].hit)?86:112;
        yard_steer(y->x,y->z,tx,tz,1370,speed,&vx,&vz);
        // The outside paw bears the turn. The inside carrier can take
        // the strain, spending effort and slowing the load for this stride.
        // Use the change of heading, even for a manually chosen waypoint.
        int torque=old_x*vz-old_z*vx;
        if((torque>7300||torque< -7300)&&!help_busy()){
            int helper=torque<0,peer=1-helper;
            Resident *r=g.residents+helper;
            YardBody *a=y->b+helper,*b=y->b+peer;
            int sees=yard_line(a->x,a->z,b->x,b->z);
            int recall=help_motive(helper);
            if(!a->hit&&r->fatigue<830+recall&&r->hunger<900+recall){
                vx=vx*3/4;vz=vz*3/4;
                r->fatigue+=14;
                if(b->hit)b->hit=b->hit>15?b->hit-15:0;
                help_contact(helper,HELP_CRATE,sees,recall>0);
            }else{
                // Without a second firm grip the outside carrier stumbles.
                b->hit=36;
                vx=vx/2;vz=vz/2;
            }
        }
        y->x+=vx;y->z+=vz;
    }
    for(int i=0;i<2;i++){
        YardBody *a=y->b+i;
        a->x=y->x;a->z=y->z+(i?950:-950);a->vx=vx;a->vz=vz;
    }
    if(!goal||!close_to(y->x,y->z,tx,tz,125))return;
    if(goal==POINT){route(y,STAND);return;}
    if(goal==SOUTH&&y->stage<2){++y->stage;return;}
    settle(y,1);
    if(y->load==DELIVERED)returning(y);
    else route(y,STAND);
}
static void pair_step(Yard *y){
    int vx=y->b[0].vx,vz=y->b[0].vz;
    for(int i=0;i<2;i++)motion(y,i);
    if(y->load==CARRIED){carry(y,vx,vz);return;}
    if(!y->goal)return;
    int ready=0;
    for(int i=0;i<2;i++){
        YardBody *a=y->b+i;
        int x,z;
        if(y->goal==EXIT_RUT){
            x=g.walk.agent[i].x-ox(y->route);z=g.walk.agent[i].z-oz(y->route);
        }else if(y->goal==CHAIN){
            x=i?8690:9570;z=i?19800:19130;
        }else if(y->goal==FETCH_LOAD){
            x=y->x;z=y->z+(i?950:-950);
        }else{
            x=y->tx;z=y->tz+(i?440:-440);
        }
        if(seek(a,x,z,a->hit?128:i?154:164)&&!a->phase)++ready;
        if(!i&&y->goal==CHAIN&&!a->phase&&near(a,10071,18770,960)){
            a->focus=0;begin(a,SWING);swarm_aim(y,i);
        }
    }
    if(y->goal==FETCH_LOAD&&y->load==HAULED){
        for(int i=0;i<2;i++){
            YardBody *a=y->b+i;
            if(!a->phase&&near(a,y->b[4].x,y->b[4].z,1090)){
                a->focus=0;begin(a,SWING);swarm_aim(y,i);
            }
        }
    }
    if(ready!=2)return;
    if(y->state==RETURN){
        road_pose(y);y->state=PASSED;route(y,STAND);revise(y);
        if(y->load!=DELIVERED&&y->load!=SEIZED)note(y,ON_ROAD);
    }else if(y->goal==FETCH_LOAD&&!y->load&&!y->roll&&yard_clear(y->x,y->z,1370)){
        y->load=CARRIED;route(y,STAND);note(y,LIFT);revise(y);
    }else if(y->goal==POINT)route(y,STAND);
}
static int lift_height(const Yard *y){
    if(y->load==CARRIED||y->load==HAULED)return 350;
    if(!y->roll)return 0;
    int t=y->roll-1;
    return t<6?350-10*t*t:5*(t-6)*(13-t);
}
// A dropped load keeps its horizontal momentum. The packed yard slopes
// east. Friction bleeds off the slide, with a short bounce on first contact.
static void roll(Yard *y){
    if(!y->roll)return;
    if(y->load||y->roll>=14){
        y->roll=y->dx=y->dz=0;return;
    }
    if(y->roll>5){
        y->dx=y->dx*3/4+3;
        y->dz=y->dz*3/4;
    }
    if(!yard_clear(y->x+y->dx,y->z,1370))y->dx=-y->dx/3;
    if(!yard_clear(y->x+y->dx,y->z+y->dz,1370))y->dz=-y->dz/3;
    if(yard_clear(y->x+y->dx,y->z+y->dz,1370)){
        y->x+=y->dx;y->z+=y->dz;
    }
    ++y->roll;
}
static int in_reach(const FarmWalk *w,int d){
    for(int i=0;i<2;i++){
        int z=w->agent[i].z-oz(d);
        if(z<1600||z>27400)return 0;
    }
    return 1;
}
void yard_tick(void){
    Yard *y=&g.yard;
    int d=direction(&g.walk);
    if(!d&&!y->visits)return;
    if(!d||!in_reach(&g.walk,d)){
        if(y->state){y->state=0;y->preview=0;revise(y);}
        // After leaving, only the manifest travels. An abandoned load
        // takes work to secure before the wagon can claim it.
        if(y->visits&&y->load<DELIVERED&&++y->rest>=600){
            y->roll=y->dx=y->dz=0;settle(y,0);
        }
        return;
    }
    if(!y->state){
        if(!g.homes.ready||!g.atlas.active||g.flags)return;
        if(!y->visits&&!dispatch(y))return;
        if(y->visits<MAX_TICK)++y->visits;
        y->state=SEEN;y->route=d;y->rest=0;
        y->alarm=0;y->lure=0;y->event=0;
        route(y,STAND);revise(y);
    }
    if(y->time<MAX_TICK)++y->time;
    if(!posture(y)){
        road_pose(y);
        if(y->state==SEEN)swarm_watch(y);
        return;
    }
    if(y->lure)--y->lure;
    if(y->winded)--y->winded;
    if(y->brace)--y->brace;
    if(y->alarm&&y->alarm<MAX_TICK)++y->alarm;
    roll(y);
    pair_step(y);
    if(!posture(y))return;
    int before=y->load,rang=y->alarm;
    swarm_step(y);
    if(!rang&&y->alarm){note(y,RING);revise(y);}
    if(before!=y->load){
        if(y->load==SEIZED){if(y->state!=RETURN)route(y,STAND);settle(y,0);}
        else if(y->load==HAULED){note(y,STOLEN);revise(y);}
        else if(before==HAULED)drop(y);
    }
}
int yard_record(void){
    const Yard *y=&g.yard;
    if(!y->state)return 0;
    unsigned h=y->serial*179u+y->load*7u+y->goal+31u*y->state;
    for(int i=0;i<29;i++){
        const YardBody *b=y->b+i;
        h=(h^(unsigned)(b->x+32768*b->phase)) * 16777619u;
        h=(h^(unsigned)b->z) * 16777619u;
    }
    return (h^(h>>20))&0xfffff;
}
int yard_get(int field){
    Yard *y=&g.yard;
    if(!y->state||field<YARD_BASE||field>=1348)return 0;
    if(field>=1290){
        YardBody *b=&y->b[(field-1290)/2];
        return field%2?b->aimz:b->aimx;
    }
    if(field>=YARD_BODIES){
        int n=field-YARD_BODIES;
        const YardBody *b=y->b+n/10;
        int row[]={b->x,b->z,b->vx,b->vz,b->phase,b->age,b->aux,b->y,b->hit,b->cool};
        return row[n%10];
    }
    switch(field){
        case 978:return y->state;case 979:return ox(y->route);case 980:return oz(y->route);
        case 981:return y->serial;case 982:return y->time;case 983:return y->iron;
        case 984:return y->alarm;case 985:return y->lure;case 986:return y->load;
        case 987:return y->x;case 988:return y->z;case 989:return y->goal;
        case 990:return g.progress.bag[0];case 991:return y->event;case 992:return y->when;
        case 993:return lift_height(y);
        case 996:return y->brace;case 997:return y->winded;case 998:return y->preview;
        case 994:case 995:return practice_get((field==994?MOVE_PIP:MOVE_BRIN)+10);
        default:return 0;
    }
}
int yard_valid(const Garden *s){
    const Yard *y=&s->yard;
    if(!s->homes.ready||!y->visits||(unsigned)y->visits>MAX_TICK||(unsigned)y->state>PASSED||
       (unsigned)y->time>MAX_TICK||(unsigned)y->iron>1||(unsigned)y->alarm>(unsigned)y->time+1||
       (unsigned)y->lure>360||(unsigned)y->load>SEIZED||(unsigned)y->goal>SOUTH||
       (unsigned)y->serial>MAX_TICK||(unsigned)y->event>HELD||(unsigned)y->when>(unsigned)y->time||
       (unsigned)y->preview>1||(y->preview&&y->state!=SEEN)||(unsigned)y->stage>2||
       y->owner<1||y->owner>s->atlas.count||(y->route!=1&&y->route!=-1)||
       (unsigned)y->brace>22||(unsigned)y->winded>46||y->brace>y->winded||
       (unsigned)y->rest>600||(unsigned)y->roll>14||
       (unsigned)y->tx>30000||(unsigned)y->tz>30000||(unsigned)y->x>30000||(unsigned)y->z>30000||
       y->dx< -200||y->dx>200||y->dz< -200||y->dz>200)return 0;
    const Patch *p=s->atlas.records+y->owner-1;
    if(p->road||p->i!=-15318||p->j!=8506||!s->homes.records[y->owner-1].visits)return 0;
    if(y->state&&(direction(&s->walk)!=y->route||!in_reach(&s->walk,y->route)))return 0;
    if(y->load==CARRIED&&(!yard_clear(y->x,y->z,1370)||y->state!=ACTIVE_YARD))return 0;
    if(y->state==RETURN&&y->goal!=EXIT_RUT)return 0;
    for(int i=0;i<2;i++){
        const YardBody *a=&y->b[i];
        if(!yard_clear(a->x,a->z,370)||(unsigned)a->phase>SHAKEN||
           (unsigned)a->age>20||(unsigned)a->aux>1||(unsigned)a->y>2600||
           (unsigned)a->hit>100||(unsigned)a->cool>20||(unsigned)a->focus>2600||
           a->vx< -250||a->vx>250||a->vz< -250||a->vz>250||
           a->aimx< -115||a->aimx>115||a->aimz< -115||a->aimz>115)return 0;
    }
    return swarm_valid(y);
}
