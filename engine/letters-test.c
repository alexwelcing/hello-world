// Exercise the first correspondence and its local wagon through the native motor.
#include "internal.h"
#include <stddef.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

#define CHECK(expr) do { if (!(expr)) { \
    fprintf(stderr, "letters-test line %d at tick %d: %s\n", __LINE__, g.tick, #expr); \
    exit(1); \
} } while (0)

static uint8_t snapshot[MAX_SNAPSHOT];

static void accept(int intent) {
    CHECK(garden_step(intent) & ACCEPT);
}
static void reject(int intent) {
    int serial = g.post.serial;
    CHECK(!(garden_step(intent) & ACCEPT));
    CHECK(g.post.serial == serial);
}
static void finish(int action) {
    accept(action);
    for (int i = 0; g.progress.activity && i < 3000; ++i) garden_step(NONE);
    CHECK(!g.progress.activity);
}
static void pick(void) {
    accept(ORCHARD);
    finish(PICK);
    accept(HOME);
}
static void enter(int farm) {
    accept(garden_farm(501, farm));
    CHECK(g.homes.active);
}
static Homestead *house(void) {
    return g.homes.records + g.homes.active - 1;
}
static void start(void) {
    garden_init(42, 0);
    accept(OPEN_POST);
    CHECK(g.post.track == 1 && g.post.serial == 1);
    reject(NEXT_POST);
    reject(OTHER_POST);
    pick();
    CHECK(g.post.step[0] == 1);
}
static void branches(void) {
    start();
    int fruit = g.progress.bag[0];
    accept(FIRST_ORDER + 2);
    CHECK(g.progress.bag[0] == fruit - 2);
    CHECK(g.post.step[0] == 2 && !g.post.choices[0]);

    start();
    enter(3);
    int serial = g.post.serial;
    accept(FIRST_HOUSEHOLD + 1);
    // The independent pot mender wants a shared apple in any yard.
    // The household below is still the wrong yard for Ada's fork.
    CHECK(g.post.serial == serial + 1 && g.post.work[0] == 2 && g.post.step[0] == 1);
    reject(FILE_WORK);
    accept(END_WALK);
    enter(1);
    fruit = g.progress.bag[0];
    accept(FIRST_HOUSEHOLD + 1);
    CHECK(g.progress.bag[0] == fruit - 1);
    CHECK(g.post.step[0] == 2 && g.post.choices[0] == (1u << 1));
    CHECK(mail_valid(&g.post));
}
static void local_round(void) {
    start();
    accept(LOCAL_POST);
    CHECK(g.post.track == 3 && g.post.local == 0);
    enter(101);
    accept(FIRST_HOUSEHOLD);
    CHECK(g.post.rounds[0] == 1);
    accept(END_WALK);
    pick();
    CHECK(g.post.rounds[0] == 2);
    reject(PARCEL_LEFT);
    enter(102);
    reject(PARCEL_LEFT);
    accept(END_WALK);
    enter(101);
    int fruit = g.progress.bag[0];
    g.progress.bag[0] = 1;
    reject(PARCEL_LEFT);
    CHECK(g.progress.bag[0] == 1 && !g.post.delivered);
    g.progress.bag[0] = fruit;
    house()->stock[0] = 17;
    int gifts = house()->gifts;
    reject(PARCEL_LEFT + 1);
    accept(PARCEL_LEFT);
    CHECK(g.progress.bag[0] == fruit - 2 && house()->stock[0] == 18);
    CHECK(g.post.rounds[0] == 3 && g.post.delivered == 2 && g.post.used == 1);
    CHECK(house()->gifts == gifts + 1);
    reject(PARCEL_LEFT);
    accept(END_WALK);
    finish(REST);
    CHECK(g.post.rounds[0] == 4 && g.post.step[0] == 1);
    CHECK(garden_get(POST_LOCAL_STEP) == 4);
    accept(LOCAL_POST);
    CHECK(g.post.track == 1 && g.post.step[0] == 1);
    enter(101);
    house()->stock[0] = 0;
    accept(END_WALK);
    accept(NEXT_DAWN);
    enter(101);
    g.market.pantry = 8;
    house()->stock[0] = 6;
    house()->kin[0].hunger = house()->kin[1].hunger = 100;
    int aid = g.post.aid;
    mail_relief(1);
    CHECK(g.post.aid == aid && house()->stock[0] == 6);
    house()->stock[0] = 7;
    house()->kin[1].hunger = 500;
    mail_relief(1);
    CHECK(g.post.aid == aid && house()->stock[0] == 7);
    house()->kin[1].hunger = 100;
    mail_relief(0);
    CHECK(g.post.aid == aid && house()->stock[0] == 7);
    mail_relief(1);
    CHECK(g.post.aid == aid + 1 && g.market.pantry == 9 && house()->stock[0] == 6);
}
static void forge(int size, int offset, uint32_t value) {
    uint8_t *wire = garden_buffer();
    put32(wire + offset, value);
    put32(wire + 12, digest(wire + 16, size - 16));
    CHECK(!garden_load(size));
    CHECK(garden_save() == size && !memcmp(snapshot, wire, size));
}
static void reload(void) {
    int size = garden_save();
    CHECK(size >= CARAVAN_SNAPSHOT && size <= MAX_SNAPSHOT);
    memcpy(snapshot, garden_buffer(), size);
    garden_init(111, 0);
    memcpy(garden_buffer(), snapshot, size);
    CHECK(garden_load(size));
    CHECK(garden_save() == size && !memcmp(snapshot, garden_buffer(), size));
    CHECK(mail_valid(&g.post));

    int header = 0;
    for (int i = size - 4; i >= 16; --i) {
        if (!memcmp(snapshot + i, "PST1", 4)) {
            header = i + 4;
            break;
        }
    }
    CHECK(header);
    // Fields before the byte arrays have the same order on the wire.
    forge(size, header + offsetof(Post, done[0]), MAIN_COUNT + 1);
    forge(size, header + offsetof(Post, step[0]), UINT32_MAX);
    forge(size, header + offsetof(Post, local), MAIN_COUNT);
    forge(size, header + offsetof(Post, delivered), g.post.delivered + 1);
    forge(size, header + offsetof(Post, choices), 0x80);
    forge(size, header + offsetof(Post, rounds), 5);
    forge(size, header + offsetof(Post, work), 6);
}
// A clean EOF is valid only between complete intent and decision pairs.
static int read_word(uint32_t *word) {
    uint8_t bytes[4];
    size_t count = fread(bytes, 1, sizeof bytes, stdin);
    if (!count && feof(stdin) && !ferror(stdin)) return 0;
    CHECK(count == sizeof bytes);
    *word = (uint32_t)bytes[0] | (uint32_t)bytes[1] << 8 |
            (uint32_t)bytes[2] << 16 | (uint32_t)bytes[3] << 24;
    return 1;
}
static int replay_trace(void) {
    uint32_t seed, intent, decision;
    CHECK(read_word(&seed));
    garden_init(seed, 0);
    while (read_word(&intent)) {
        CHECK(read_word(&decision));
        CHECK(garden_replay((int32_t)intent, decision) >= 0);
    }
    int size = garden_save();
    CHECK(size > 0);
    CHECK(fwrite(garden_buffer(), 1, (size_t)size, stdout) == (size_t)size);
    CHECK(fflush(stdout) == 0);
    return 0;
}
int main(int argc, char **argv) {
    if (argc == 2 && !strcmp(argv[1], "--replay")) return replay_trace();
    CHECK(argc == 1);
    branches();
    reload();
    local_round();
    reload();
    puts("PASS letters branches, parcels, local relief and save validation");
    return 0;
}
