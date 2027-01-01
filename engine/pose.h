#pragma once
#include <stdint.h>

// Projection of a resident's current motor state. Angles are milliradians,
// lengths are thousandths of bind size, MIX is in [0,1000]. No pose state
// is checkpointed. Re-sampling any saved motor frame is exact.
enum PoseChannel {
    POSE_MIX, HEAVE, SURGE, SPINE_X, TURN, BANK,
    NECK_X, SKULL_X, SKULL_Y, GAPE, LISTEN, HACKLES,
    CAUDAL_X, CAUDAL_Y, MID_X, MID_Y, TIP_Y,
    FORE_UP, FORE_OUT, HIND_UP, HIND_OUT, SPLAY, STAGGER, CURL,
    POSE_WORDS
};
void pose_sample(int i, int32_t out[POSE_WORDS]);
