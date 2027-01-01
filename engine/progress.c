// Travel and craft use the same world clock, intent order, event journal and
// staged snapshot as the reed demonstration. No renderer or wall-clock input.
#include "internal.h"
#include "trail.h"

enum { MAX_COUNT=999, REGROW=400, BASKET_TIME=480, CROSSING_TIME=420 };
enum Item { APPLES, STALKS, LIGHTS, THREAD, MONEY };
static const int durations[] = {60,100,120,80,100,100};
static const int prices[] = {3,5,8};
static const int thresholds[3][3] = {{0,0,6},{8,12,16},{18,24,30}};

static int min(int a,int b) { return a<b ? a : b; }
static int max(int a,int b) { return a>b ? a : b; }
static int count(unsigned mask) {
    int n=0;
    while (mask) { ++n; mask&=mask-1; }
    return n;
}
static void add(int32_t *field,int n) { *field=min(MAX_COUNT,*field+n); }
static int total(int mode) { return mode==BASKET ? BASKET_TIME : mode==CROSSING ? CROSSING_TIME : 0; }
static int ritual(int task) { return task>=WINDMILL && task<=STARS; }
static int unlocked(const Progress *p,int task) {
    return ritual(task) && ((p->stamps>>(3*(task-WINDMILL))) & 7)==7;
}
static int shared_action(int task) {
    return task==WINDMILL ? DANCE : task==BUBBLES ? WATCH : GAZE;
}
static int duration(int activity) {
    if (ritual(activity)) return 120;
    return activity>=FEED && activity<=WEAVE ? durations[activity-FEED] : 0;
}
static int elapsed(const Progress *p) {
    return p->result ? total(p->mode) : g.tick-p->entered;
}
static int crew(const Progress *p) {
    int xp=3*count(g.successes);
    for (int i=0;i<2;++i) for (int j=AGILITY;j<=STAMINA;++j) xp+=p->stats[i][j];
    return xp+bond_get(BOND_BONUS);
}
static int permitted(void) {
    return !bond_active() && (g.phase==FREE || g.phase==SETTLED) && !g.progress.activity && !g.progress.den_phase && !g.walk.site;
}

// Old saves and untouched replay fixtures have only zeroes in the extension.
// Derive the starter pack lazily so reading it has no simulation side effects.
static Progress starter(void) {
    Progress p={.version=1,.lane=1,.bag={5,3,2,2,4}};
    p.bag[STALKS]=min(12,3+g.tick/REGROW);
    p.rush_ticks=g.tick%REGROW;
    return p;
}

void progress_begin(void) { if(!g.progress.version) g.progress=starter(); }

int progress_get(int field) {
    if (field>=WALK_SITE) return walk_get(field);
    const Progress *p=&g.progress;
    Progress initial;
    if (!p->version) { initial=starter(); p=&initial; }
    if (field>=FRUIT && field<=SHELLS) return p->bag[field-FRUIT];
    if (field>=PIP_STATS && field<BRIN_STATS+8)
        return p->stats[field>=BRIN_STATS][(field-PIP_STATS)%8];
    switch (field) {
        case MODE: return p->mode;
        case TIER: return p->tier;
        case ELAPSED: return elapsed(p);
        case TOTAL: return total(p->mode);
        case RESULT: return p->result;
        case SELECTED_RESIDENT: return p->selected;
        case BASKET_WINS: return p->wins[0];
        case CROSSING_WINS: return p->wins[1];
        case DECOR: return p->decor;
        case ACTIVITY: return p->activity;
        case ACTIVITY_ELAPSED: return p->activity ? g.tick-p->started : 0;
        case BASKET_X: return p->x;
        case TARGET_LANE: return p->lane;
        case PICKUPS: return p->pickups;
        case GATES: return p->gates;
        case SIGNAL_TICK: return p->signal;
        case SIGNAL_RESULT: return p->noticed;
        case BEST_GATES: return p->best;
        case TRIES: return p->tries;
        case SEED_BED: return p->bed;
        case BLOCKED_GATE: return p->blocked;
        case CREW: return crew(p);
        case ACTIVITY_DURATION: return duration(p->activity);
        case REFUSED_AT: return p->refused;
        case RUSH_TICKS: return p->rush_ticks;
        case CATCH_COUNT: return count(p->pickups);
        case NEXT_GATE:
            if (p->mode!=CROSSING || elapsed(p)>=360 || p->blocked) return 0;
            return thresholds[p->tier][elapsed(p)/120];
        case ACTIONS_ALLOWED: return permitted();
        case ARMED: return p->armed;
        case STAMPS: return p->stamps;
        case DEN_PHASE: return p->den_phase;
        case DEN_AGE: return p->den_phase ? g.tick-p->den_since : 0;
        case DEN_CLAIMED: return p->den_claimed;
        case DEN_AVAILABLE: return !p->mode && permitted();
        case DEN_DURATION: return den_duration(p->den_phase);
        default: return -1;
    }
}

static void travel(Progress *p,int mode,int tier) {
    if (!p->mode) p->departure=g.tick;
    if (mode==GARDEN) {
        p->away_ticks+=g.tick-p->departure;
        g.since+=g.tick-p->departure;
        p->departure=0;
    }
    p->mode=mode;
    p->tier=tier;
    p->entered=g.tick;
    p->x=p->armed=p->pickups=p->gates=p->signal=p->noticed=p->result=p->blocked=0;
    p->lane=1;
    for (int i=0;i<2;++i) {
        Resident *r=&g.residents[i];
        behavior(r,GAZE,EXPLORING,24);
        focus(r,0,600);
    }
    g.events|=CHANGE;
}

static int appropriate(const Progress *p,int activity) {
    int mode=p->mode;
    if (ritual(activity)) return mode==GARDEN && unlocked(p,activity);
    if (mode>=BASKET) return 0;
    if (activity==PICK) return mode==GROVE;
    if (activity==LIGHT) return mode==SHORE;
    if (activity==WEAVE) return mode==WOODS;
    return activity>=FEED && activity<=REST;
}

static void begin(Progress *p,int task) {
    Resident *r=&g.residents[p->selected];
    if (task==FEED && r->hunger<300) {
        // There is no transfer. Keep the portion in the shared bag.
        p->refused=max(1,g.tick);
        behavior(r,INSPECT,ATTENTION,30);
        focus(r,p->selected ? 1050 : -1050,920);
        return;
    }
    p->activity=task;
    p->started=g.tick;
    p->refused=0;
    if (ritual(task)) {
        for (int i=0;i<2;++i) {
            Resident *dancer=&g.residents[i];
            behavior(dancer,shared_action(task),PEER,duration(task));
            if (task==WINDMILL) focus(dancer,g.residents[1-i].x,g.residents[1-i].z);
            else focus(dancer,0,task==BUBBLES ? 450 : -400);
        }
        g.events|=CHANGE;
        return;
    }
    int action=task==PLAY ? DANCE : task==REST ? NAP :
               task==LIGHT ? GAZE : task==WEAVE ? LEAN : FORAGE;
    behavior(r,action,task==FEED ? HUNGRY : task==REST ? TIRED : TOOL,duration(task));
    focus(r,task==LIGHT ? 0 : r->x, task==LIGHT ? -400 : r->z+380);
    if (task==PLAY) {
        Resident *peer=&g.residents[1-p->selected];
        behavior(peer,WATCH,PEER,duration(task));
        focus(peer,r->x,r->z);
    }
    g.events|=CHANGE;
}

void progress_intent(int intent) {
    if (intent==START_WALK || intent>=0x40000000 || g.walk.site) {
        if (intent==START_WALK || intent>=0x40000000) {
            int i,j;
            if (intent>=0x40000000 && !trail_address(intent,&i,&j)) return;
            if (g.progress.mode || !permitted()) return;
            if (!g.progress.version) g.progress=starter();
        }
        walk_intent(intent);
        return;
    }
    if (intent>=FIND_HOUSE && intent<=BACK_TO_BEND) {
        if (intent==FIND_HOUSE) {
            if (g.progress.mode || !permitted()) return;
            if (!g.progress.version) g.progress=starter();
        }
        den_intent(intent);
        return;
    }
    if (!permitted() || intent>STARS) return;
    Progress next=g.progress.version ? g.progress : starter();
    Progress *p=&next;
    if (intent>=HOME && intent<=CROSSING_3) {
        int mode=intent<=MOONWOOD ? intent-HOME : intent<=BASKET_3 ? BASKET : CROSSING;
        int tier=mode==BASKET ? intent-BASKET_1 : mode==CROSSING ? intent-CROSSING_1 : 0;
        if (tier && !(p->wins[mode-BASKET] & (1<<(tier-1)))) return;
        if (mode==p->mode && tier==p->tier && !p->result) return;
        travel(p,mode,tier);
    } else if (intent>=LEFT_LANE && intent<=RIGHT_LANE) {
        if (p->mode!=BASKET || p->result || elapsed(p)>=420 || count(p->pickups)>=3) return;
        if (p->armed && p->lane==intent-LEFT_LANE) return;
        p->armed=1;
        p->lane=intent-LEFT_LANE;
    } else if (intent==SIGNAL) {
        int t=elapsed(p);
        if (p->mode!=CROSSING || p->signal || p->blocked || t>=360) return;
        p->signal=max(1,t);
        p->noticed=t%120>=105 ? 2 : 1;
    } else if (p->mode>=BASKET) {
        return;
    } else if (intent>=FIRST_STAMP && intent<=LAST_STAMP) {
        int id=intent-FIRST_STAMP;
        if (p->mode!=GROVE+id/3 || (p->stamps & (1<<id))) return;
        static const int skills[]={AGILITY,STAMINA,CRAFT};
        p->stamps|=1<<id;
        add(p->bag+MONEY,1);
        add(p->stats[p->selected]+skills[id/3],1);
        g.events|=AWARD;
    } else if (intent==SELECT_PIP || intent==SELECT_BRIN) {
        p->selected=intent-SELECT_PIP;
    } else if (appropriate(p,intent)) {
        if ((intent==FEED && !p->bag[APPLES]) || (intent==WEAVE && !p->bag[STALKS])) return;
        begin(p,intent);
    } else if (intent>=DECOR_1 && intent<=DECOR_3) {
        int id=intent-DECOR_1;
        if ((p->decor & (1<<id)) || p->bag[MONEY]<prices[id]) return;
        p->bag[MONEY]-=prices[id];
        p->decor|=1<<id;
        g.events|=AWARD;
    } else if (intent==SELL) {
        if (!p->bag[LIGHTS] || !p->bag[THREAD] || p->bag[MONEY]>MAX_COUNT-3) return;
        --p->bag[LIGHTS]; --p->bag[THREAD]; p->bag[MONEY]+=3;
        g.events|=AWARD;
    } else if (intent==BUY_FRUIT) {
        if (p->bag[MONEY]<2 || p->bag[APPLES]>MAX_COUNT-3) return;
        p->bag[MONEY]-=2; p->bag[APPLES]+=3;
        g.events|=AWARD;
    } else return;
    g.progress=next;
    g.events|=ACCEPT;
}

static void complete(Progress *p) {
    if (ritual(p->activity)) {
        bond_journey(RITUAL,p->selected);
        for (int i=0;i<2;++i) behavior(&g.residents[i],IDLE,RESTING,15);
        p->activity=p->started=0;
        g.events|=CHANGE;
        return;
    }
    Resident *r=&g.residents[p->selected];
    int32_t *s=p->stats[p->selected];
    switch (p->activity) {
        case FEED:
            --p->bag[APPLES];
            r->hunger=max(0,r->hunger-500);
            add(s+MEALS,1); add(s+STAMINA,1);
            break;
        case PLAY:
            add(s+REST_PLAY,1); add(s+AGILITY,2);
            break;
        case REST:
            r->fatigue=max(0,r->fatigue-450);
            add(s+REST_PLAY,1); add(s+STAMINA,2);
            break;
        case PICK:
            add(p->bag+APPLES,3); add(p->bag+STALKS,1);
            add(s+AGILITY,1);
            break;
        case LIGHT:
            add(p->bag+LIGHTS,2); add(p->bag+STALKS,1); add(p->bag+MONEY,1);
            add(s+AGILITY,2); add(s+LIGHT_COUNT,1);
            break;
        case WEAVE:
            --p->bag[STALKS]; add(p->bag+THREAD,2); add(p->bag+MONEY,1);
            add(s+CRAFT,2); add(s+SHELTER_COUNT,1);
            break;
    }
    if (!s[MANTLE] && s[LIGHT_COUNT]+s[SHELTER_COUNT]==12)
        s[MANTLE]=s[LIGHT_COUNT]>=9 ? 1 : s[SHELTER_COUNT]>=9 ? 2 : 3;
    // Family never changes this reward. The recipient keeps its own trust.
    float *link=r->relationships[g.keeper-1].values;
    if (link[0]<=0.984375f) link[0]+=0.015625f;
    link[5]=(float)(g.tick/20);
    behavior(r,p->activity==REST ? GREET : DANCE,SOCIAL,30);
    focus(r,0,2200);
    p->activity=p->started=0;
    g.events|=AWARD|CHANGE;
}

static void finish(Progress *p,int won) {
    bond_journey(won?COURSE_WIN:COURSE_LOSS,p->selected);
    if (won) p->wins[p->mode-BASKET]|=1<<p->tier;
    p->result=won ? 1 : 2;
    for (int i=0;i<2;++i) {
        Resident *r=&g.residents[i];
        behavior(r,won ? DANCE : INSPECT,PEER,55);
        focus(r,g.residents[1-i].x,500);
    }
    g.events|=AWARD|RESOLVED|CHANGE;
}

static int quota(int tier) { return tier==2 ? 3 : 2; }

static void basket(Progress *p,int t) {
    int dx=(p->lane-1)*1000-p->x;
    int speed=100-20*p->tier;
    p->x+=max(-speed,min(speed,dx));
    if (t>=60 && t<=420 && (t-60)%45==0 && count(p->pickups)<3) {
        int i=(t-60)/45;
        int lane=(2*i+p->tier+i/3)%3;
        int error=(lane-1)*1000-p->x;
        if (p->armed && error>-410 && error<410) {
            p->pickups|=1<<i;
        }
        if (p->armed) g.events|=CHANGE;
        p->armed=0;
    }
    if (t!=BASKET_TIME) return;
    int n=count(p->pickups);
    for (int i=0;i<9;++i) if (p->pickups & (1<<i)) add(p->bag+(i+p->tier)%4,1);
    if (!n) add(p->bag+STALKS,1);
    if (n>=quota(p->tier)) add(p->bag+MONEY,2+p->tier);
    add(p->stats[p->selected]+AGILITY,1);
    finish(p,n>=quota(p->tier));
}

static void crossing(Progress *p,int t) {
    if (t>0 && t<=360 && t%120==0 && !p->blocked) {
        int gate=t/120-1;
        int strength=crew(p)+(p->noticed==1 ? 6 : 0);
        if (strength>=thresholds[p->tier][gate]) p->gates|=1<<gate;
        else p->blocked=gate+1;
        g.events|=CHANGE;
    }
    if (t!=CROSSING_TIME) return;
    add(&p->tries,1);
    add(p->stats[0]+CRAFT,1);
    add(p->stats[1]+AGILITY,1);
    p->best=max(p->best,count(p->gates));
    if (p->gates==7) {
        p->bed=1;
        add(p->bag+MONEY,3+p->tier*2);
        add(p->bag+THREAD,1);
    }
    finish(p,p->gates==7);
}

void progress_tick(void) {
    Progress *p=&g.progress;
    if (!p->mode && ++p->rush_ticks==REGROW) {
        p->rush_ticks=0;
        if (p->bag[STALKS]<12) { ++p->bag[STALKS]; g.events|=AWARD; }
        if (p->bed && p->bag[THREAD]<12) { ++p->bag[THREAD]; g.events|=AWARD; }
    }
    if (p->activity && g.tick-p->started==duration(p->activity)) complete(p);
    if (p->result) return;
    if (p->mode==BASKET) basket(p,elapsed(p));
    if (p->mode==CROSSING) crossing(p,elapsed(p));
}

int progress_pose(int i) {
    const Progress *p=&g.progress;
    if (p->activity && (p->selected==i || p->activity==PLAY || ritual(p->activity))) return 1;
    if (p->mode<BASKET || p->result) return 0;
    Resident *r=&g.residents[i];
    int t=elapsed(p);
    if (p->mode==BASKET) {
        if (r->action!=WATCH) behavior(r,WATCH,EXPLORING,0);
        focus(r,p->x/2,500);
    } else {
        int gate=t%120;
        int action=p->blocked ? INSPECT : i ? CARRY : gate>=85 ? LEAN : INSPECT;
        if (r->action!=action) behavior(r,action,TOOL,0);
        if (action==CARRY) {
            r->target_x=1150;
            r->target_z=(gate<60 ? gate : 120-gate)*12-350;
        }
        if (p->noticed==1 && t-p->signal<15) focus(r,0,1800);
        else focus(r,0,gate*12-700);
    }
    return 1;
}

static int bounded(int n,int high) { return n>=0 && n<=high; }
static int prefix(int mask) { return mask==0 || mask==1 || mask==3 || mask==7; }

int progress_valid(const Garden *s) {
    const Progress *p=&s->progress;
    if (!p->version) {
#define CLEAR(field) if (s->field!=0) return 0;
        PROGRESS_FIELDS(CLEAR)
#undef CLEAR
        return 1;
    }
    if (p->version!=1 || !den_valid(s) || !walk_valid(s) || !bounded(p->stamps,511) || !bounded(p->mode,CROSSING) || !bounded(p->tier,2) ||
        !bounded(p->result,2) || !bounded(p->entered,s->tick) || !bounded(p->selected,1) ||
        !bounded(p->started,s->tick) || !bounded(p->refused,max(1,s->tick)) ||
        !bounded(p->rush_ticks,REGROW-1) || !bounded(p->departure,p->entered) ||
        !bounded(p->away_ticks,s->tick-s->arrival) || !bounded(p->decor,7) ||
        !bounded(p->best,3) || !bounded(p->tries,MAX_COUNT) ||
        !bounded(p->blocked,3) || !bounded(p->pickups,511) || count(p->pickups)>3 ||
        !bounded(p->lane,2) || p->x < -1000 || p->x>1000 || p->x%(p->tier ? 20 : 100) ||
        !prefix(p->wins[0]) || !prefix(p->wins[1]) || !prefix(p->gates) ||
        p->bed!=!!p->wins[1] || (p->bed && p->best!=3)) return 0;
    if ((p->mode || p->activity) && s->phase!=FREE && s->phase!=SETTLED) return 0;
    if (p->mode && (p->departure<s->arrival || p->away_ticks>p->departure-s->arrival)) return 0;
    if (!p->mode && p->departure) return 0;
    if (p->activity) {
        if (!appropriate(p,p->activity) || p->started<p->entered ||
            s->tick-p->started>=duration(p->activity) ||
            (p->activity==WEAVE && !p->bag[STALKS]) || (p->activity==FEED && !p->bag[APPLES])) return 0;
        if (ritual(p->activity)) {
            for (int i=0;i<2;++i) {
                const Resident *r=&s->residents[i];
                if (r->action!=shared_action(p->activity) || r->since!=p->started ||
                    r->until!=p->started+duration(p->activity)) return 0;
            }
        }
    } else if (p->started) return 0;
    for (int i=0;i<5;++i) if (!bounded(p->bag[i],MAX_COUNT)) return 0;
    for (int i=0;i<2;++i) {
        const int32_t *a=p->stats[i];
        for (int j=0;j<8;++j) if (!bounded(a[j],MAX_COUNT)) return 0;
        int n=a[LIGHT_COUNT]+a[SHELTER_COUNT];
        if (!bounded(a[MANTLE],3) || !!a[MANTLE]!=(n>=12) ||
            (a[MANTLE]==1 && a[LIGHT_COUNT]<9) || (a[MANTLE]==2 && a[SHELTER_COUNT]<9) ||
            (a[MANTLE]==3 && (a[LIGHT_COUNT]<4 || a[SHELTER_COUNT]<4))) return 0;
    }
    int t=s->tick-p->entered;
    if (p->mode!=BASKET && (p->x || p->pickups || p->lane!=1 || p->armed)) return 0;
    if (!bounded(p->armed,1) || (p->armed && (count(p->pickups)>=3 || t>=420))) return 0;
    if (p->mode!=CROSSING && (p->signal || p->noticed || p->blocked || p->gates)) return 0;
    if (p->mode<BASKET) return !p->tier && !p->result;
    if (p->tier && !(p->wins[p->mode-BASKET] & (1<<(p->tier-1)))) return 0;
    if (!!p->result!=(t>=total(p->mode))) return 0;
    if (p->mode==BASKET) {
        for (int i=0;i<9;++i) if ((p->pickups&(1<<i)) && t<60+45*i) return 0;
        if (p->result && p->result!=(count(p->pickups)>=quota(p->tier) ? 1 : 2)) return 0;
    } else {
        if (!bounded(p->signal,min(359,max(1,t))) ||
            p->noticed!=(!p->signal ? 0 : p->signal%120>=105 ? 2 : 1)) return 0;
        if (p->blocked) {
            if (p->blocked!=count(p->gates)+1 || t<120*p->blocked) return 0;
        } else if (count(p->gates)!=min(3,t/120)) return 0;
        if (p->result && p->result!=(p->gates==7 ? 1 : 2)) return 0;
    }
    return p->result!=1 || (p->wins[p->mode-BASKET]&(1<<p->tier));
}
