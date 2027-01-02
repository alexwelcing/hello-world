// A tick is 50 ms. Reflect independent paths inside a 30x30 m yard
// or the 4x6 m patch at its gate. All distances are millimetres.
#include <stdint.h>
enum { MAX = 192, SIDE = 30 };
static int x[MAX], z[MAX];
static int16_t head[SIDE * SIDE], link[MAX];
static uint32_t candidates, hits, signature;

static int reflect(uint32_t seed, int tick, int width) {
    int p = (seed % (2 * width) + tick * (40 + (seed >> 16) % 60)) % (2 * width);
    return p < width ? p : 2 * width - 1 - p;
}

void place(int n, int gate, int tick) {
    uint32_t seed = 1935;
    for (int i = 0; i < n; ++i) {
        seed = seed * 1664525u + 1013904223u;
        x[i] = (gate ? 13000 : 0) + reflect(seed, tick, gate ? 4000 : 30000);
        seed = seed * 1664525u + 1013904223u;
        z[i] = reflect(seed, tick, gate ? 6000 : 30000);
    }
}

static void check(int i, int j) {
    ++candidates;
    int dx = x[i] - x[j], dz = z[i] - z[j];
    if (dx * dx + dz * dz <= 1000000) {
        ++hits;
        uint32_t key = (i * MAX + j) * 2654435761u;
        signature += key ^ (key >> 16);
    }
}

uint32_t scan(int n, int grid) {
    candidates = hits = signature = 0;
    if (grid) {
        for (int k = 0; k < SIDE * SIDE; ++k) head[k] = 0;
        for (int i = 0; i < n; ++i) {
            int a = x[i] / 1000, b = z[i] / 1000;
            for (int r = b - 1; r <= b + 1; ++r)
                for (int c = a - 1; c <= a + 1; ++c)
                    if ((unsigned)r < SIDE && (unsigned)c < SIDE)
                        for (int k = head[r * SIDE + c]; k; k = link[k - 1])
                            check(i, k - 1);
            link[i] = head[b * SIDE + a];
            head[b * SIDE + a] = i + 1;
        }
    } else {
        for (int i = 0; i < n; ++i)
            for (int j = 0; j < i; ++j) check(i, j);
    }
    return signature;
}

uint32_t pairs(void) { return candidates; }
uint32_t near_count(void) { return hits; }
int grid_bytes(void) { return sizeof head + sizeof link; }

#ifndef __wasm32__
#define _POSIX_C_SOURCE 200809L
#include <stdio.h>
#include <time.h>
static double now_us(void) {
    struct timespec ts;
    clock_gettime(CLOCK_MONOTONIC, &ts);
    return ts.tv_sec * 1e6 + ts.tv_nsec / 1e3;
}

int main(void) {
    printf("%d\n", grid_bytes());
    for (int n = 24; n <= MAX; n *= 2)
        for (int gate = 0; gate <= 1; ++gate)
            for (int tick = 0; tick < 1200; ++tick) {
                place(n, gate, tick);
                for (int grid = 0; grid <= 1; ++grid) {
                    double start = now_us();
                    uint32_t sig = scan(n, grid);
                    double elapsed = now_us() - start;
                    printf("%d %d %d %d %u %u %u %.3f\n", n, gate, tick, grid,
                           candidates, hits, sig, elapsed);
                }
            }
    return 0;
}
#endif
