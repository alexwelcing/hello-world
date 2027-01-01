#include "internal.h"
#include "moves.h"
#include "pose.h"

// The articulation sampler has no wall clock, random stream or frame history.
// Read the ballistic velocity and height from the same island as the motor.
// All products fit in i32 (smoothstep's largest intermediate is 10^9).
static int sat(int a) { return a<0?0:a>1000?1000:a; }
static int mul(int a,int b) { return a*b/1000; }
static int ease(int a) {
    int u=sat(a);
    return u*u*(3000-2*u)/1000000;
}

static void coil(int32_t *p,int brin,int sweep,int u) {
    int load=ease(u), twist=sweep?mul(load,ease(3*(1000-u))):0;
    p[POSE_MIX]=load;
    p[HEAVE]=-mul(brin?205:171,load);
    p[SURGE]=-mul(sweep?28:96,load);
    p[SPINE_X]=mul(brin?126:68,load);
    p[TURN]=-mul(685,twist);
    p[BANK]=-mul(176,twist);
    p[NECK_X]=mul(305,load);
    p[SKULL_X]=-mul(218,load);
    p[SKULL_Y]=mul(522,twist);
    p[LISTEN]=-mul(532,load);
    p[HACKLES]=-mul(132,load);
    p[CAUDAL_X]=mul(294,load);
    p[CAUDAL_Y]=-mul(472,twist);
    p[MID_Y]=-mul(335,twist);
    p[TIP_Y]=-mul(191,twist);
}

static void sweep(int32_t *p,int brin,int level,int u) {
    // Keep the direction exactly on the motor's radial strike. The tail
    // uncurls from the windup, stretches taut, then whips past the hips.
    int open=ease(u*5), brake=ease((u-760)*4);
    int drive=open-brake;
    p[POSE_MIX]=1000;
    p[TURN]=mul(6283,u);
    p[HEAVE]=-mul(brin?205:171,1000-open)-mul(brin?98:52,open);
    p[SURGE]=mul(51,drive);
    p[SPINE_X]=mul(brin?126:68,1000-open)+mul(137,drive);
    p[BANK]=mul(brin?248:378,drive);
    p[NECK_X]=305-mul(564,open);
    p[SKULL_X]=-218+mul(293,open);
    p[SKULL_Y]=mul(494,1000-ease(u*2))-mul(255,brake);
    p[GAPE]=mul((brin?437:337)+level*6,drive);
    p[LISTEN]=-532-mul(225,drive);
    p[HACKLES]=-132+mul(247,open);
    p[CAUDAL_X]=294-mul(181,open);
    p[CAUDAL_Y]=mul(268,brake);
    p[MID_X]=-mul(105,drive);
    p[MID_Y]=mul(318,brake);
    p[TIP_Y]=mul(402,brake);
    p[FORE_UP]=mul(brin?89:175,drive);
    p[FORE_OUT]=mul(152,drive);
    p[SPLAY]=mul(brin?107:158,drive);
    p[STAGGER]=mul(184,drive);
    p[CURL]=mul(354,drive);
}

static void flight(int32_t *p,int brin,int kind,int level,int u,const Handler *h) {
    const int plunge=kind==PLUNGE, second=kind==DOUBLE_LEAP;
    const int rising=sat(h->vy/4), falling=sat(-h->vy/4);
    // Clear the toes progressively on takeoff and extend them toward the
    // floor on descent. A second impulse retucks the hocks immediately.
    int clear=ease(h->y*3), t=mul(clear,1000-ease((u-650)*3));
    int arch=mul(t,rising), gather=mul(t,1000-rising), reach=mul(t,falling);
    int kick=second?mul(t,1000-ease((u-210)*3)):0;
    int side=brin?-1:1;
    p[POSE_MIX]=1000;
    p[HEAVE]=-mul(brin?205:171,mul(rising,1000-clear));
    p[SURGE]=mul(59,arch);
    p[SPINE_X]=mul(193,falling)-mul(brin?310:406,arch);
    p[BANK]=side*mul(brin?485:728,kick);
    p[TURN]=side*mul(brin?397:645,kick);
    p[NECK_X]=-mul(319,arch)+mul(197,falling);
    p[SKULL_X]=mul(117,falling)-mul(265,arch);
    p[SKULL_Y]=-side*mul(411,kick);
    p[GAPE]=mul(second?427:201,t);
    p[LISTEN]=-mul(642,t);
    p[HACKLES]=mul(99,kick)-mul(67,arch);
    p[CAUDAL_X]=mul(327+level*6,1000-gather)-mul(159,reach);
    p[CAUDAL_Y]=-side*mul(563,kick);
    p[MID_X]=mul(252,gather)-mul(97,arch);
    p[MID_Y]=-side*mul(347,kick);
    p[TIP_Y]=side*mul(520,gather);
    p[FORE_UP]=mul(brin?262:353,arch)+mul(211,gather)+mul(127,kick);
    p[FORE_OUT]=mul(brin?369:453,arch)-mul(83,gather)+mul(282,reach);
    p[HIND_UP]=mul(209,arch)+mul(brin?281:353,gather)+mul(115,kick);
    p[HIND_OUT]=-mul(brin?287:377,arch)+mul(205,gather);
    p[SPLAY]=mul(43,t)+mul(brin?276:211,kick);
    p[STAGGER]=side*mul(86,t+kick);
    p[CURL]=mul(531,gather)+mul(164,kick);
    if(plunge){
        // Brace the sternum between both extended arms. The tail trails
        // above the spine while gravity and the motor drive the descent.
        int dive=mul(clear,ease(4*u+370));
        p[SPINE_X]=mul(brin?431:525,dive);
        p[BANK]=side*mul(127,t);
        p[NECK_X]=mul(353,dive);
        p[SKULL_X]=mul(147,dive);
        p[GAPE]=mul(brin?526:405,t);
        p[HACKLES]=mul(126,dive);
        p[CAUDAL_X]=401+mul(325,dive);
        p[MID_X]=mul(303,dive);
        p[FORE_UP]=mul(70,dive);
        p[FORE_OUT]=mul(322,dive);
        p[HIND_UP]=mul(427,dive);
        p[HIND_OUT]=-mul(218,dive);
        p[SPLAY]=mul(brin?205:166,clear);
        p[STAGGER]=0;
        p[CURL]=-mul(341,dive);
    }
}

static void recover(int32_t *p,int brin,int kind,int contacts,int u) {
    // Soft landing: the forelegs meet the ground first, then the chest
    // sinks, rebounds and releases. A real strike loads the shoulders more.
    int spin=kind==TAIL_SWEEP, slam=kind==PLUNGE;
    int settle=ease((1000-u)*3/2), hit=mul(settle,ease(5*u+191));
    int load=spin?settle:hit;
    int depth=(spin?86:slam?225:151)+(brin?24:0)+(contacts?14:0);
    p[POSE_MIX]=settle;
    p[HEAVE]=-mul(depth,load);
    p[SURGE]=mul(spin?28:79,load);
    p[SPINE_X]=mul(slam?205:139,load);
    p[TURN]=spin?mul(364,hit):0;
    p[BANK]=spin?-mul(196,hit):0;
    p[NECK_X]=spin?-mul(259,settle):mul(366,load);
    p[SKULL_X]=-mul(163,hit);
    p[SKULL_Y]=spin?-mul(263,settle):0;
    p[LISTEN]=-mul(514,settle);
    p[HACKLES]=mul(99,settle);
    p[CAUDAL_X]=mul(spin?149:354,settle);
    p[CAUDAL_Y]=spin?mul(263,settle):0;
    p[MID_X]=mul(154,hit);
    p[MID_Y]=spin?mul(301,settle):0;
    p[TIP_Y]=spin?mul(387,settle):0;
}

void pose_sample(int i,int32_t p[POSE_WORDS]) {
    for(int k=0;k<POSE_WORDS;k++)p[k]=0;
    if((unsigned)i>1||!practice_enabled())return;
    int kind=move_get(i,0),stage=move_get(i,1),u=sat(move_get(i,2));
    if(kind==MOVE_NONE||stage==AT_REST)return;
    if(stage==WINDUP)coil(p,i,kind==TAIL_SWEEP,u);
    else if(stage==RECOVERY)recover(p,i,kind,move_get(i,5),u);
    else if(kind==TAIL_SWEEP)sweep(p,i,practice_level(i),u);
    else flight(p,i,kind,practice_level(i),u,g.walk.site?&g.atlas.actor[i]:&g.handling.actor[i]);
}
