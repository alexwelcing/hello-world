#include "internal.h"
#include <stddef.h>

Garden g;

// Counter-based streams. Neither draw order nor cosmetic effects advance
// another actor's generator. Unsigned products deliberately wrap modulo 2^32.
uint32_t seeded_draw(uint32_t seed, uint32_t stream, uint32_t counter) {
    uint32_t n = seed ^ (stream * 0x9e3779b9u) ^ (counter * 0xb5297a4du);
    n ^= n >> 16;
    n *= 0x7feb352du;
    n ^= n >> 15;
    n *= 0x846ca68bu;
    return n ^ (n >> 16);
}

uint32_t garden_draw(uint32_t stream,uint32_t counter) {
    return seeded_draw((uint32_t)g.seed,stream,counter);
}

static int cap(int n, int low, int high) {
    return n < low ? low : n > high ? high : n;
}

static int side(int i) { return i ? 1 : -1; }
static int actor(void) { return g.visit - 1; }
static int age(void) { return g.tick - g.since; }
static int visit_age(void) { return g.tick - g.arrival; }
static int screen(void) { return g.visit == 1 && (g.flags & SCREENED); }
static int offer_ok(void) { return !bond_active() && !g.walk.site && !g.progress.mode && !g.progress.den_phase && !g.progress.activity && g.phase == FREE && !(g.flags & NO_DEMO); }
static int can_visit(void) {
    return !bond_active() && !g.walk.site && !g.progress.mode && !g.progress.den_phase && !g.progress.activity && g.visit == 1 && (g.outcome_tick || ((g.flags & NO_DEMO) && visit_age()-g.progress.away_ticks >= 180));
}

static void phase(int value) {
    g.phase = value;
    g.since = g.tick;
    g.events |= CHANGE;
}

void behavior(Resident *r, int action, int why, int duration) {
    r->since = g.tick;
    r->until = g.tick + duration;
    r->action = action;
    r->reason = why;
    r->target_x = r->x;
    r->target_z = r->z;
}

static void arrive(int i) {
    Resident *r = &g.residents[i];
    r->x = i ? 1330 : -1270;
    r->z = i ? -160 : 0;
    behavior(r, IDLE, RESTING, i ? 45 : 30);
    r->look_x = 0;
    r->look_z = 2400;
}

void garden_init(uint32_t seed, int flags) {
    practice_invalidate();
    uint8_t *bytes = (uint8_t *)&g;
    for (int n = 0; n < (int)offsetof(Garden,atlas.records); ++n) bytes[n] = 0;
    g.seed = (int32_t)seed;
    g.flags = flags & 7;
    g.help_control=flags==HELP_SCREENED?1:flags==HELP_NO_RECALL?2:0;
    g.visit = g.reed = g.keeper = 1;
    g.seed_z = -1250;
    g.trail_z = 6000;
    g.flow = 1000;
    for (int i = 0; i < 2; ++i) {
        Resident *r = &g.residents[i];
        arrive(i);
        r->hunger = i ? 600 : 350;
        r->fatigue = i ? 200 : 300;
        r->temperament = i ? 360 : 740;
        r->morph[0] = i ? 680 : 820;
        r->morph[1] = 300;
        r->morph[2] = i ? 900 : 240;
        r->morph[3] = i ? 220 : 940;
        for (int j = 0; j < 6; ++j) {
            r->socket[j] = j == 3 || j == 4 ? 1 : i+1;
            r->morph[6+j] = 1000;
        }
        r->morph[13] = 1000;
        for (int j = 14; j < 24; ++j) r->morph[j] =
            j==16 || j==17 || j==19 || j==23 ? (i ? 900 : 300) : 500;
        for (int j = 0; j < 16; ++j) r->scales[j] = 1.0f;
        for (int j = 0; j < 6; ++j) r->relationships[j].uid = j+1;
        r->relationships[6].uid = 0x4752444e00000000ULL + (2-i);
        r->relationships[0].values[0] = 0.5f;
    }
}

int garden_visit(void) {
    if (!can_visit()) return 0;
    practice_invalidate();
    g.events = 0;
    g.progress.away_ticks = 0;
    g.visit = g.reed = 2;
    g.arrival = g.tick;
    g.owner = 0;
    g.seed_z = -1250;
    g.trail_z = 6000;
    g.flow = 1000;
    phase(RETURNED);
    arrive(0);
    arrive(1);
    return 1;
}

static void care(int i) {
    Resident *r = &g.residents[i];
    // Cooldown is per keeper interaction, independent of project credit.
    if (!r->greetings || g.tick - r->last_touch >= 60) {
        float *v = r->relationships[g.keeper-1].values;
        if (v[0] < 0.96875f) v[0] += 0.03125f;
        if (v[2] < 0.9375f) v[2] += 0.0625f;
        v[5] = (float)(g.tick / 20);
        ++r->greetings;
        r->last_touch = g.tick;
    }
}

static int busy(void) { return (g.phase >= NOTICE && g.phase <= CELEBRATE); }

static void interact(int intent) {
    if (intent >= HOME) {
        progress_intent(intent);
        return;
    }
    if (g.walk.site || g.progress.mode >= BASKET || g.progress.activity) return;
    if (g.progress.den_phase &&
        (g.progress.den_phase != IN_DEN || (intent != PET_PIP && intent != PET_BRIN))) return;
    if (intent == OFFER && offer_ok()) {
        g.offer_tick = g.tick;
        phase(OFFERED);
    } else if (intent == RECALL && g.phase == OFFERED) {
        phase(FREE);
    } else if (intent == PET_PIP || intent == PET_BRIN || intent == CUE) {
        int i = intent == PET_BRIN || (intent == CUE && actor()==1);
        Resident *r = &g.residents[i];
        if (intent != CUE) care(i);
        if (!busy()) {
            behavior(r, intent == CUE ? GAZE : GREET, ATTENTION, i ? 42 : 30);
            r->look_x = 0;
            r->look_z = intent == CUE ? g.seed_z : 3400;
        }
    } else return;
    g.events |= ACCEPT;
}

// Utility baseline: choice precedes authored movement. Independent foraging,
// sociability and repose take turns as the drives recover or become urgent.
static int idle_choice(const Resident *r, int i) {
    int sample = (int)(garden_draw(1+i,g.tick) % 100u);
    int curiosity = 210 + sample*4 + r->temperament/7;
    int social = 310 + (99-sample)*2 + (int)(r->relationships[0].values[0]*100);
    if (r->hunger >= r->fatigue && r->hunger >= 540) return FORAGE;
    if (r->fatigue >= 540) return NAP;
    // After time together, the same two banks can be a refuge or a
    // boundary. A companion's overture matters separately from the keeper.
    if(r->bond.episodes) {
        if(r->bond.strain>=30 && sample<65)return WANDER;
        if(r->bond.trust>=50 && sample<r->bond.trust/2)return WATCH;
    }
    if (sample < 15) return IDLE;
    if (curiosity > social) return WANDER;
    return sample < 37 ? WATCH : GAZE;
}

static void ambient(Resident *r, int i, int action) {
    int jitter = (int)(garden_draw(3+i, g.tick)%31u);
    int duration = (i ? 51 : 38) + jitter;
    switch (action) {
        case FORAGE:
            behavior(r, FORAGE, HUNGRY, duration+22);
            r->target_x = side(i)*(1230+10*jitter);
            r->target_z = 770-46*jitter;
            r->look_x = r->target_x;
            r->look_z = r->target_z+270;
            break;
        case NAP:
            behavior(r, NAP, TIRED, duration+70);
            r->look_x = r->x; r->look_z = r->z+580;
            break;
        case WANDER:
            behavior(r, WANDER, EXPLORING, duration+15);
            r->target_x = side(i)*(1100+(int)(garden_draw(5+i,g.tick)%651u));
            r->target_z = -890+(int)(garden_draw(7+i,g.tick)%1870u);
            if (r->bond.strain>=30)r->target_x=side(i)*1820;
            r->look_x = r->target_x;
            r->look_z = r->target_z+320;
            break;
        case WATCH:
            behavior(r, WATCH, SOCIAL, duration);
            if (r->bond.trust>=50 && r->bond.strain<30) {
                r->target_x=side(i)*1110;
                r->target_z=g.residents[1-i].z;
            }
            break;
        case GAZE:
            behavior(r, GAZE, EXPLORING, duration);
            break;
        default:
            behavior(r, IDLE, RESTING, duration);
            r->look_x = i ? 340 : -340;
            r->look_z = 2700;
    }
}

void focus(Resident *r, int x, int z) {
    r->look_x = x;
    r->look_z = z;
}

static void move(Resident *r, int speed) {
    int dx = r->target_x - r->x, dz = r->target_z - r->z;
    int a = dx < 0 ? -dx : dx, b = dz < 0 ? -dz : dz;
    int distance = a>b ? a+b/2 : b+a/2;
    if (distance > speed) {
        r->x += speed * dx / distance;
        r->z += speed * dz / distance;
    } else {
        r->x = r->target_x;
        r->z = r->target_z;
    }
}

static void motor(void) {
    for (int i = 0; i < 2; ++i) {
        Resident *r = &g.residents[i];
        move(r, r->action == CARRY ? 19 : (i ? 10 : 13));
    }
}

static void needs(Resident *r) {
    if (g.tick % 5) return;
    int eating = !(g.progress.activity && g.progress.selected == (r == &g.residents[1])) &&
                 r->action == FORAGE && r->target_x == r->x && r->target_z == r->z;
    r->hunger = cap(r->hunger + (eating ? -35 : 4), 0, 1000);
    r->fatigue = cap(r->fatigue + (r->action == NAP ? -20 : 3), 0, 1000);
}

static void log_action(Resident *r) {
    uint8_t *p = r->experience + r->rolling_head * 40;
    put32(p, g.tick);
    put32(p+4, r->action);
    put32(p+8, r->reason);
    put32(p+12, r->x);
    put32(p+16, r->z);
    put32(p+20, r->target_x);
    put32(p+24, r->target_z);
    put32(p+28, r->hunger);
    put32(p+32, r->fatigue);
    put32(p+36, g.owner);
    r->rolling_head = (r->rolling_head+1)%166;
}

// Replay words contain both choices and the consequential external results.
// Bits [0..9] are two 5-bit behavior IDs (+1, zero = unchanged). [10..16]
// stores the chooser's score, [17] the accepted decision, [18] contact outcome,
// [19] witness, [20..23] phase, [24..25] committed owner, [26..30] event flags.
enum { SELECTED=1<<17, HELD=1<<18, SAW=1<<19 };
static int replay;
static uint32_t input;

static void idle_step(int i) {
    Resident *r = &g.residents[i];
    if ((g.events & DECISION) && g.tick >= r->until) {
        int action = replay ? (int)((input >> (5*i)) & 31u)-1 : idle_choice(r,i);
        g.record |= (action+1) << (i*5);
        ambient(r,i,action);
    }
    if (r->action == WATCH) {
        Resident *other = &g.residents[1-i];
        focus(r, other->x, other->z);
    } else if (r->action == GAZE) focus(r,0,g.seed_z);
}

// Perception, memory and execution credit are different facts. A hidden peer
// does not receive the tool coordinates. Observation requires attention at
// contact AND at outcome, with a clear sight line to the same bend both times.
static int witness(void) {
    const Resident *r = &g.residents[1];
    if (screen() || g.visit != 1 || r->action != WATCH) return 0;
    int dx = r->look_x-r->x, dz = r->look_z-r->z;
    int bx = -r->x, bz = 500-r->z;
    int dot = dx*bx+dz*bz, cross = dx*bz-dz*bx;
    return dot > 0 && cross < dot/2 && cross > -dot/2 && bx*bx+bz*bz < 2600*2600;
}

static void observe(int bit) {
    int seen = replay ? (int)(input & SAW) : witness();
    if (!seen || g.visit != 1) return;
    g.record |= SAW;
    g.witness |= bit;
    if (bit == 1) g.contact_observer = 2;
    else g.outcome_observer = 2;
}

static void notice(void) {
    phase(NOTICE);
    // Stage the approaching pod upstream. The active current then carries it
    // forward at a constant rate, independent of progress toward the grip.
    g.trail_z = g.seed_z;
    g.seed_z = -2200;
    g.flow = 1000;
    g.grip_error = (int)(garden_draw(13,g.visit) % (g.visit == 1 ? 61u : 191u))
                     - (g.visit == 1 ? 30 : 95);
}

static void choose_tool(void) {
    const Resident *r = &g.residents[1];
    // Single available reed on the near bank. The demonstration's numbered
    // object was removed on departure. Retrieval keys on site, not object ID.
    g.candidates = 1 << (g.reed-1);
    g.excluded = 1;
    g.choice_tick = g.tick;
    g.recalled = (g.remembered_bend == BEND) && g.episode && !(g.flags & NO_MEMORY)
               ? g.episode : 0;
    g.utility = replay ? (int)((input>>10) & 127u)
                       : (int)(garden_draw(11,BEND)%60u) + (g.recalled ? 42 : 0);
    g.competitor = 44 + r->hunger/100;
    int selected = replay ? (int)(input & SELECTED) : g.utility >= g.competitor;
    g.record |= g.utility << 10;
    g.events |= RESOLVED;
    if (selected) {
        g.record |= SELECTED;
        g.reason = g.recalled ? MEMORY_CUE : NOVELTY;
        notice();
    } else {
        g.reason = HUNGRY;
        phase(SETTLED);
    }
}

static void outcome(void) {
    int held = replay ? (int)(input & HELD) : g.grip_error >= -75 && g.grip_error <= 75;
    if (g.visit == 1) {
        g.outcome_tick = g.tick;
        observe(2);
        if (held && g.witness == 3 && !(g.flags & NO_MEMORY)) {
            g.episode = g.tick;
            g.observed_reed = g.reed;
            g.remembered_bend = BEND;
        }
    }
    g.owner = 0;
    if (held) {
        g.record |= HELD;
        g.successes |= g.visit;
        Resident *r = &g.residents[actor()];
        ++r->history;
        r->affinity = cap(r->affinity+90,0,1000);
        r->morph[4] = r->affinity;
        g.flow = 300;
        g.events |= AWARD;
        phase(CELEBRATE);
        if (g.visit==2 && g.episode) bond_journey(LEARN_REED,0);
    } else {
        g.flow = 1000;
        phase(MISSED);
    }
}

static void project(void) {
    // A decision admits an option. Continuous motor steps determine when
    // grasp is feasible. Contact occurs on a swept crossing of z=500 mm.
    Resident *r = &g.residents[actor()];
    if (g.trail_z <= 5000) g.trail_z += 40;
    if (!(g.successes & g.visit) && g.phase != CONTACT) {
        g.seed_z += 25;
        if (g.seed_z > 2650) g.seed_z = -2250;
    }
    switch (g.phase) {
        case OFFERED:
            if (age() >= 20 && (g.events & DECISION)) notice();
            break;
        case RETURNED:
            if (age() >= 50 && (g.events & DECISION)) choose_tool();
            break;
        case NOTICE:
            if (age() >= 20) phase(FETCH);
            break;
        case FETCH:
            if (age() >= 26 && r->x == side(actor())*1090 && r->z == 480) {
                phase(GRIP);
                g.owner = g.visit;
            } else if (age() > 64) phase(MISSED);
            break;
        case GRIP:
            if (age() >= 20) {
                phase(BRACE);
                g.attempts |= g.visit;
            }
            break;
        case BRACE:
            if (g.seed_z >= 500 && g.seed_z < 525) {
                g.seed_z = 500;
                g.flow = 480;
                if (g.visit == 1) {
                    g.contact_tick = g.tick;
                    observe(1);
                }
                phase(CONTACT);
            }
            break;
        case CONTACT:
            if (age() >= 24) outcome();
            break;
        case CELEBRATE:
        case MISSED:
            if (age() >= 54) phase(SETTLED);
            break;
    }
}

static void project_action(int i) {
    Resident *r = &g.residents[i];
    int new_phase = (g.events & CHANGE) != 0;
    if (g.phase == RETURNED && i == 1) {
        // Hold the observation interval equal in every arm. The remembered
        // bend is a gaze target, not an instruction to take the reed.
        if (r->action != GAZE) behavior(r,GAZE,g.episode ? MEMORY_CUE : EXPLORING,50);
        if (g.episode) focus(r,0,500);
        else focus(r,750,1900);
    } else if (!busy()) {
        idle_step(i);
    } else if (g.phase == CELEBRATE) {
        if (i!=actor() && screen()) {
            if (new_phase) behavior(r,IDLE,RESTING,54);
            focus(r,r->x,r->z+1000);
        } else {
            if (new_phase) behavior(r,i == actor() ? DANCE : WATCH, i == actor() ? TOOL : PEER,54);
            focus(r,i == actor() ? g.residents[1-i].x : 0, 500);
        }
    } else if (i != actor()) {
        if (screen()) {
            if (new_phase) behavior(r,INSPECT,EXPLORING,0);
            focus(r,r->x,r->z+1000);
        } else {
            if (new_phase) behavior(r, WATCH, PEER, 0);
            focus(r,0,500);
        }
    } else {
        int action = g.phase == NOTICE ? INSPECT : g.phase <= GRIP ? CARRY : LEAN;
        if (new_phase) behavior(r,action,g.visit == 1 ? TOOL : g.reason,0);
        if (g.phase == FETCH) {
            r->target_x = side(i)*1090;
            r->target_z = 480;
        }
        if (g.phase < BRACE && (g.phase != NOTICE || age() >= 8)) focus(r, side(i)*1050,920);
        else focus(r,0,g.phase == NOTICE ? g.seed_z : 500);
    }
}

static int advance(int intent) {
    g.events = 0;
    g.record = 0;
    if (g.tick >= MAX_TICK) return 0;
    // The old idle and reed policy consumes the low bits of input. Mix
    // the same pre-step route signature out before replay, and back in
    // after the policy emits its decisions.
    MailBefore old=mail_before();
    uint32_t road=caravan_record()^household_record()^mail_record()^yard_record()^consign_record()^help_record()^wild_record();
    if(replay)input^=road;
    if(g.substep==2)wild_begin();
    practice_invalidate();
    if (!wild_intent(intent) && !yard_intent(intent) && !mail_intent(intent) && !household_intent(intent) && !market_intent(intent) && !bond_intent(intent) && (intent & 0x60000000)!=0x20000000 && !practice_intent(intent)) interact(intent);
    if (!bond_active() && !g.walk.site && !g.progress.den_phase) motor();
    if (++g.substep == 3) {
        g.substep = 0;
        ++g.tick;
        g.events |= COMMIT;
        if (g.tick % 5 == 0) g.events |= DECISION;
        if (bond_active()) {
            progress_tick();
            bond_tick();
        } else if (g.walk.site) {
            walk_tick();
        } else if (g.progress.den_phase) {
            den_tick();
        } else {
            if (!g.progress.mode) project();
            if (g.progress.version) progress_tick();
            for (int i = 0; i < 2; ++i) {
                Resident *r = &g.residents[i];
                if (!progress_pose(i)) project_action(i);
                if (r->since == g.tick) log_action(r);
                needs(r);
            }
        }
    }
    if(g.market.day && !g.substep)market_tick();
    physics_step(intent);
    household_step();
    if(g.wild.ready)wild_step();
    if(!g.substep)yard_tick();
    practice_finish();
    mail_observe(intent,old);
    // The tool chooser is dormant in the house. Its score bits instead
    // encode the den phase, with the two deterministic poses in bits 0–9.
    if (g.walk.site) {
        g.record |= walk_record();
    } else if (g.progress.den_phase) {
        g.record |= (g.progress.den_phase<<10) | (g.residents[0].action+1)
                    | ((g.residents[1].action+1)<<5);
    }
    g.record ^= bond_record() ^ physics_record() ^ practice_record() ^ road;
    g.record |= (g.phase<<20) | (g.owner<<24) | ((uint32_t)(g.events>>1)<<26);
    return g.events;
}

int garden_step(int intent) {
    replay = 0;
    return advance(intent);
}

uint32_t garden_record(void) { return (uint32_t)g.record; }

int garden_replay(int intent, uint32_t record) {
    replay = 1;
    input = record;
    int events = advance(intent);
    replay = 0;
    return (uint32_t)g.record == record ? events : -1;
}

int garden_get(int field) {
#ifdef WILD_INSPECT
    extern int wild_inspect(int field);
    if(field>=2000)return wild_inspect(field-2000);
#endif
    if (field>=WILD_FIRST)return field<WILD_END?wild_get(field):0;
    if (field>=CONSIGN_BASE)return field<CONSIGN_END?consign_get(field):0;
    if (field>=HELP_BASE)return help_get(field);
    if (field>=YARD_BASE)return yard_get(field);
    if (field>=POST_TRACK)return mail_get(field);
    if (field>=HOUSEHOLD_ACTIVE)return field<HOUSEHOLD_END?household_get(field):0;
    if (field>=CARAVAN_READY)return field<CARAVAN_END?caravan_get(field):0;
    if (field>=MARKET_DAY)return market_get(field);
    if (field>=TOGETHER_ACTIVE) return bond_get(field);
    if (field>=MOVE_PIP) return practice_get(field);
    if (field>=BODY_SCENE) return physics_get(field);
    switch (field) {
        case TICK: return g.tick;
        case SUBSTEP: return g.substep;
        case VISIT: return g.visit;
        case FLAGS: return g.flags;
        case PHASE: return g.phase;
        case AGE: return age();
        case REED: return g.reed;
        case OWNER: return g.owner;
        case SEED_Z: return g.seed_z;
        case FLOW: return g.flow;
        case WITNESS: return g.witness;
        case MEMORY: return g.episode;
        case ATTEMPTS: return g.attempts;
        case SUCCESSES: return g.successes;
        case CAN_VISIT: return can_visit();
        case SCREEN: return screen();
        case CONTACT_TICK: return g.contact_tick;
        case OUTCOME_TICK: return g.outcome_tick;
        case VISIT_AGE: return visit_age()-g.progress.away_ticks-
            (g.progress.mode ? g.tick-g.progress.departure : 0);
        case REED_X: return side(actor())*1050;
        case REED_Z: return 920;
        case EVENTS: return g.events;
        case CHOICE_TICK: return g.choice_tick;
        case OFFER_OK: return offer_ok();
        case TRAIL_Z: return g.trail_z;
    }
    if (field >= MODE) return progress_get(field);
    if (field < PIP || field >= BRIN+16) return -1;
    const Resident *r = &g.residents[field >= BRIN];
    switch (field%16) {
        case X: return r->x;
        case Z: return r->z;
        case ACTION: return r->action;
        case DURATION: return g.tick-r->since;
        case LOOK_X: return r->look_x;
        case LOOK_Z: return r->look_z;
        case HUNGER: return r->hunger;
        case FATIGUE: return r->fatigue;
        case TRUST: return (int)(r->relationships[0].values[0]*1000);
        case AFFINITY: return r->affinity;
        case HISTORY: return r->history;
        case WALKING: return r->x != r->target_x || r->z != r->target_z;
        case REASON: return r->reason;
        default: return -1;
    }
}

int garden_morph(int index, int field) {
    if ((unsigned)index > 1u || (unsigned)field >= 30u) return -1;
    Resident *r = &g.residents[index];
    return field < 24 ? r->morph[field] : r->socket[field-24];
}
