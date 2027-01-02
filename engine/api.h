#pragma once
#include <stdint.h>

// All exported numbers are i32. One instance owns a garden. Browser calls
// _initialize() once first if present. Seed 42, flags 0 for the ordinary visit.
enum Flags { SCREENED=1, NO_MEMORY=2, NO_DEMO=4, HELP_SCREENED=8, HELP_NO_RECALL=16 };
enum Intent { NONE, OFFER, RECALL, PET_PIP, PET_BRIN, CUE,
    HOME=10, ORCHARD, SHOALS, MOONWOOD,
    BASKET_1, BASKET_2, BASKET_3, CROSSING_1, CROSSING_2, CROSSING_3,
    SELECT_PIP, SELECT_BRIN, FEED, PLAY, REST, PICK, LIGHT, WEAVE,
    DECOR_1, DECOR_2, DECOR_3, LEFT_LANE, CENTER_LANE, RIGHT_LANE,
    SIGNAL, SELL, BUY_FRUIT,
    FIRST_STAMP=37, LAST_STAMP=45, WINDMILL, BUBBLES, STARS,
    FIND_HOUSE, OPEN_DOOR, MOVE_IN, LEAVE_DEN, BACK_TO_BEND, START_WALK, END_WALK, FOLLOW_TRAIL, RETRACE,
    PRACTICE=58, END_PRACTICE, MOVE_JUMP, MOVE_SWEEP, MOVE_DIVE,
    // Leave 63 reserved. Add four for the same Brin actions.
    START_PRACTICE=67, TOGETHER, PART, PIP_BID=70, BRIN_BID=80, THEY_CHOOSE=89,
    MERCY_OPEN=90, NEXT_DAWN, ABANDON_FREIGHT, FIRST_AID=93, LAST_AID=95,
    FIRST_ORDER=100, LAST_ORDER=129, FIRST_FARM_ORDER=130, LAST_FARM_ORDER=137,
    FIRST_HOUSEHOLD=140, LAST_HOUSEHOLD=151 };
enum MailIntent { OPEN_POST=152, OTHER_POST, NEXT_POST, PARCEL_LEFT, PARCEL_RIGHT, LOCAL_POST, FILE_WORK };
enum MailField { POST_TRACK=960, MAIN_DONE, SIDE_DONE, MAIN_STEP, SIDE_STEP, POST_SERIAL,
    POST_BITS, POST_LEFT, POST_RIGHT, POST_DELIVERED, POST_USED, POST_START, POST_LOCAL, POST_LOCAL_STEP, POST_AID, POST_ECHOES, POST_JOB, POST_WORK, POST_END };
enum HouseholdField { HOUSEHOLD_ACTIVE=848, HOUSEHOLD_ADDRESS, HOUSEHOLD_COUNTY, HOUSEHOLD_VISITS,
    HOUSEHOLD_PANTRY, HOUSEHOLD_CASH=856, HOUSEHOLD_SALES, HOUSEHOLD_EVENT, HOUSEHOLD_ACTOR,
    HOUSEHOLD_PARTNER, HOUSEHOLD_GOOD, HOUSEHOLD_AMOUNT, HOUSEHOLD_WHEN, HOST_BASE=864,
    FAR_HOST_BASE=928, HOUSEHOLD_READY=952, HOUSEHOLD_SERIAL, HOUSEHOLD_END=960 };
enum MarketField { MARKET_DAY=592, WEATHER, FORECAST, PUMP, PANTRY, SIGNAL_LAMP, MEALS_SERVED,
    MISSED_MEALS, LAST_SHORTAGE, DEBT, DUE, DEFAULTED, CONSIGNOR, COURIER, JOB_COUNTY,
    JOB_NUMBER, JOB_LOADED, JOB_DEADLINE, JOB_ADDRESS, DEALS, MARKET_SERIAL, DAILY, LOCAL_TRADES,
    FREIGHT_LOST, NEXT_DELIVERY, MARKET_SECONDS, MARKET_OPEN, MARKET_RESERVED,
    STALL_BASE=620, QUOTE_BASE=656, LEDGER_BASE=686, MARKET_END=718 };
// Three 32-field trader windows followed by the active county. No full
// world scan or copying the other counties into the renderer each frame.
enum CaravanField { CARAVAN_READY=718, TRADER_BASE=720, COUNTY_BASE=816, FIELD_CLOCK=844, FIELD_WATER, FIELD_STRESS, FIELD_LIFT, CARAVAN_END=848 };
enum Phase {
    FREE=0,         // before offer, reed in inventory
    OFFERED=1,      // reed on Pip bank, still recallable, ~1s
    NOTICE=2,       // actor looks toward seed, then reed, ~1s
    FETCH=3,        // actor walks to reed
    GRIP=4,         // bends and takes hold
    BRACE=5,        // reaches over stream, seed still approaching
    CONTACT=6,      // reed touching seed, current slows
    CELEBRATE=7,    // released reed stays at bend
    SETTLED=8,      // return to ordinary life
    RETURNED=9,     // new reed on Brin bank. No offer needed
    MISSED=10       // seed slipped through
};
enum Behavior { IDLE, WANDER, FORAGE, NAP, WATCH, GREET, INSPECT, CARRY, LEAN, DANCE, GAZE };
enum Field {
    TICK=0,         // world commits across visits (20 Hz)
    SUBSTEP,        // motor substep 0..2
    VISIT,          // 1 or 2
    FLAGS,
    PHASE,
    AGE,            // world ticks since phase entered
    REED,           // 1 or 2, distinct object ID
    OWNER,          // 0 none, 1 Pip, 2 Brin
    SEED_Z,         // x=0 mm. drifts toward +Z, stops at 500
    FLOW,           // 1000 baseline, 300 when braced
    WITNESS,        // bit 0 contact seen, bit 1 outcome seen by Brin on visit 1
    MEMORY,         // retrieved episode's tick if remembered
    ATTEMPTS,       // bit 0 Pip, bit 1 Brin
    SUCCESSES,      // bit 0 Pip, bit 1 Brin
    CAN_VISIT,      // 1 if garden_visit() available (after outcome, or control)
    SCREEN,         // opaque barrier on visit 1
    CONTACT_TICK,   // demonstration only
    OUTCOME_TICK,   // demonstration only
    VISIT_AGE,      // world ticks since arrival
    REED_X, REED_Z, // grab end on shore prior to grasp
    EVENTS,         // bitset from most recent garden_step
    CHOICE_TICK,    // Brin decision on visit 2
    OFFER_OK,       // 1 if OFFER available
    TRAIL_Z,        // departing prior pod after NOTICE, >5000 means hidden
    PIP=32, BRIN=48 // resident field = base + offset
};
enum GameMode { GARDEN, GROVE, SHORE, WOODS, BASKET, CROSSING };
// The house shares the creek's location. Den phases run on the same
// 20 Hz world clock, independently of the paused reed demonstration.
enum DenPhase { AT_BEND, APPROACH, AT_DOOR, OPENING, DOOR_OPEN, ENTERING_DEN, IN_DEN, LEAVING_DEN };
enum ProgressField {
    MODE=64, TIER, ELAPSED, TOTAL, RESULT, SELECTED_RESIDENT,
    FRUIT, REEDS, GLOW, FIBER, SHELLS, BASKET_WINS, CROSSING_WINS, DECOR,
    ACTIVITY, ACTIVITY_ELAPSED, PIP_STATS=80, BRIN_STATS=88,
    BASKET_X=96, TARGET_LANE, PICKUPS, GATES, SIGNAL_TICK, SIGNAL_RESULT,
    BEST_GATES, TRIES, SEED_BED, BLOCKED_GATE, CREW, ACTIVITY_DURATION,
    REFUSED_AT, RUSH_TICKS, CATCH_COUNT, NEXT_GATE, ACTIONS_ALLOWED, ARMED, STAMPS,
    DEN_PHASE, DEN_AGE, DEN_CLAIMED, DEN_AVAILABLE, DEN_DURATION,
    WALK_SITE, PIP_WX, PIP_WZ, BRIN_WX, BRIN_WZ, WALK_OPEN, PIP_GOAL, BRIN_GOAL,
    PIP_VX, PIP_VZ, BRIN_VX, BRIN_VZ, PIP_ROOMS, BRIN_ROOMS, WALK_STARTS, WALK_AGE,
    TRAIL_MODE, LAND_I, LAND_J, NEXT_I, NEXT_J, TRAIL_LEGS, METRES_LEFT, CAN_RETRACE
};
enum MoveField { MOVE_PIP=336, MOVE_BRIN=392, MOVE_EXTENDED=448 };
enum SocialField { TOGETHER_ACTIVE=449, BOND_PHASE, BOND_AGE, BOND_DURATION,
    BID, LEADER, REPLY, HAS_BONDS, REPLY_REASON, QUEUED_BID, BIDS_ALLOWED,
    BOUT_WINNER, BOND_BONUS, PIP_PREFERENCE, BRIN_PREFERENCE, BOND_PIP=464, BOND_BRIN=528, BOND_END=592 };
enum Encounter { SHARE=1, CHASE, NESTLE, COMFORT, TEACH, BOUT, IN_STEP, REPAIR, SPACE,
    ON_TRAIL, DEN_HOME, RITUAL, COURSE_WIN, COURSE_LOSS, LEARN_REED };
enum WalkGoal {
    INBOUND=1, MAIN_ROOM, WEST_ROOM, EAST_ROOM, LOOK_AROUND, DOZE, OUTBOUND, YARD, ASSEMBLE, TREK
};
enum GrowthField { LIGHT_COUNT, SHELTER_COUNT, AGILITY, CRAFT, STAMINA, MANTLE, MEALS, REST_PLAY };
enum Offset {
    X,Z,            // mm
    ACTION,         // Behavior
    DURATION,       // ticks since action start
    LOOK_X,LOOK_Z,  // world mm target
    HUNGER, FATIGUE, TRUST, AFFINITY, // 0..1000
    HISTORY,        // successful projects, distinct from observed actions
    WALKING,        // 0/1
    REASON          // Why
};
enum Why { RESTING, EXPLORING, HUNGRY, TIRED, SOCIAL, ATTENTION, TOOL, PEER, MEMORY_CUE, NOVELTY };
enum Event {
    COMMIT=1,       // world tick, always every 3rd motor step
    DECISION=2,     // every 5th commit
    ACCEPT=4,       // accepted player interaction
    CHANGE=8,       // phase changed
    AWARD=16,       // milestone. Save before showing. Also save ACCEPT/CHANGE
    RESOLVED=32,    // visit 2 choice locked
    ATLAS_FULL=64   // unvisited parcel would exceed local capacity
};
void garden_init(uint32_t seed, int flags);
int garden_step(int intent); // returns Events, input consumed immediately
int garden_get(int field);
int garden_morph(int index, int field); // index 0 Pip 1 Brin, z[0..23] x1000, socket IDs [24..29]
int garden_visit(void); // 1 success, 0 unavailable. Save if successful
uint8_t *garden_buffer(void);
int garden_save(void); // bytes written to garden_buffer()
int garden_load(int length); // 1 success, 0 invalid. No mutation on error
uint32_t garden_record(void); // after step, unsigned action/contact word
int garden_replay(int intent, uint32_t record); // one motor step, negative on divergence

// Query only. Returns a START_WALK address, zero for an unknown location.
// Both county and house number are one-based.
int garden_farm(int county,int number);
// Working landscape type, numbered 0..5 for signed survey cells.
int garden_stead(int i,int j);
// Read-only index queries. garden_address(-1) is the number of saved
// parcels. Other indices give the farm's START_WALK address or 0 for a leg.
int garden_address(int patch);
int garden_card(int address);
