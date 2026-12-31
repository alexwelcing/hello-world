// The camera follows these committed marks. Waiting for a gesture is a
// stable pose, and reloading a moving shot resumes at the same tick.
#include "internal.h"

enum { APPROACH_TICKS=180, HINGE_TICKS=46, IN_TICKS=138, OUT_TICKS=90 };
static_assert(FIND_HOUSE==49 && BACK_TO_BEND==53 && DEN_PHASE==115 && DEN_DURATION==119);

int den_duration(int phase) {
    switch (phase) {
        case APPROACH: return APPROACH_TICKS;
        case OPENING: return HINGE_TICKS;
        case ENTERING_DEN: return IN_TICKS;
        case LEAVING_DEN: return OUT_TICKS;
        default: return 0;
    }
}

// The residents remain on fixed anchors. The independent rhythms can be
// interrupted by an ordinary greeting without affecting the other's pose.
static void settle(int i) {
    static const int gestures[2][5]={
        {GAZE, WATCH, IDLE, GAZE, NAP},
        {IDLE, GAZE, NAP, WATCH, NAP}
    };
    Resident *r=&g.residents[i];
    int period=i ? 117 : 87;
    int age=g.tick-g.progress.den_since;
    int gesture=gestures[i][age/period%5];
    int why=gesture==WATCH ? PEER : gesture==GAZE ? EXPLORING : RESTING;
    behavior(r,gesture,why,period-age%period);
    if (gesture==WATCH) focus(r,g.residents[1-i].x,g.residents[1-i].z);
    else focus(r,gesture==GAZE ? (i ? -600 : 600) : r->x,1900);
}

static void mark(int phase) {
    Progress *p=&g.progress;
    p->den_phase=phase;
    p->den_since=phase ? g.tick : 0;
    if (phase==IN_DEN) p->den_claimed=1;
    for (int i=0;i<2;i++) {
        Resident *r=&g.residents[i];
        if (phase==IN_DEN) settle(i);
        else if (phase==AT_BEND) {
            behavior(r,IDLE,RESTING,15);
            focus(r,0,2200);
        } else {
            behavior(r,GAZE,EXPLORING,den_duration(phase));
            focus(r,0,-1800);
        }
    }
    g.events|=CHANGE;
}

void den_intent(int intent) {
    int phase=g.progress.den_phase;
    // The initial home/idle gate and lazy starter pack live in progress.c.
    if (intent==FIND_HOUSE && phase==AT_BEND) mark(APPROACH);
    else if (intent==OPEN_DOOR && phase==AT_DOOR) mark(OPENING);
    else if (intent==MOVE_IN && phase==DOOR_OPEN) mark(ENTERING_DEN);
    else if (intent==LEAVE_DEN && phase==IN_DEN) mark(LEAVING_DEN);
    else if (intent==BACK_TO_BEND && phase>=APPROACH && phase<=ENTERING_DEN) mark(AT_BEND);
    else return;
    g.events|=ACCEPT;
}

void den_tick(void) {
    Progress *p=&g.progress;
    // Only time spent at the bend advances the creek clocks. No packet
    // of elapsed time is applied retroactively when the camera returns.
    ++g.since;
    ++p->away_ticks;
    ++p->entered;
    if (p->den_phase==IN_DEN) {
        for (int i=0;i<2;i++) if (g.tick>=g.residents[i].until) settle(i);
    } else {
        int duration=den_duration(p->den_phase);
        if (duration && g.tick-p->den_since==duration)
            mark(p->den_phase==LEAVING_DEN ? AT_BEND : p->den_phase+1);
    }
}

int den_valid(const Garden *s) {
    const Progress *p=&s->progress;
    if (p->den_claimed!=0 && p->den_claimed!=1) return 0;
    int phase=p->den_phase;
    // Any claim still visible before an approach must come from a prior
    // completed visit, including the walk back to the creek.
    int prior=p->den_claimed && phase<IN_DEN ? APPROACH_TICKS+HINGE_TICKS+IN_TICKS+OUT_TICKS : 0;
    if (s->tick<prior) return 0;
    if (phase==AT_BEND) return p->den_since==0;
    if (phase<APPROACH || phase>LEAVING_DEN || p->mode || p->activity ||
        (s->phase!=FREE && s->phase!=SETTLED) ||
        p->den_since<s->arrival || p->den_since>s->tick ||
        (phase>=IN_DEN && !p->den_claimed)) return 0;
    int age=s->tick-p->den_since,duration=den_duration(phase);
    int minimum=(phase>=AT_DOOR ? APPROACH_TICKS : 0) +
                (phase>=DOOR_OPEN ? HINGE_TICKS : 0) +
                (phase>=IN_DEN ? IN_TICKS : 0);
    if ((duration && age>=duration) || age+minimum>p->away_ticks ||
        age+minimum>s->tick-prior || age+minimum>p->entered ||
        age+minimum>s->since-s->arrival) return 0;
    for (int i=0;i<2;i++) {
        const Resident *r=&s->residents[i];
        if (r->x!=r->target_x || r->z!=r->target_z || r->since<p->den_since) return 0;
        if (phase!=IN_DEN) {
            if (r->action!=GAZE || r->since!=p->den_since || r->until!=r->since+duration) return 0;
        } else {
            if (r->action!=IDLE && r->action!=GAZE && r->action!=NAP &&
                r->action!=WATCH && r->action!=GREET) return 0;
            if (r->until<=s->tick || r->until>r->since+117) return 0;
        }
    }
    return 1;
}
