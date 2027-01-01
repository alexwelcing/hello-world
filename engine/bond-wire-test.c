// The BOND extension must fit in a single resident, leave dormant model
// bytes alone and reject malformed data before committing either resident.
#include "internal.h"
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

#define CHECK(test) do { if (!(test)) { \
    fprintf(stderr, "bond-wire failure at line %d: %s\n", __LINE__, #test); exit(1); \
} } while (0)
#define WORD(field) +1
enum { START=244, DATA=256, WORDS=0 BOND_FIELDS(WORD), END=DATA+4*WORDS,
       PEER_LINK=RELATIONS+6*32 };
#undef WORD
static_assert(WORDS==68 && END==528); // A new payload size needs explicit v1 compatibility.

static uint8_t legacy[SNAPSHOT], saved[ATLAS_SNAPSHOT], encoded[WIRE];
static int length, rejected;
static Resident decoded;

static uint32_t word(const uint8_t *p) {
    return p[0] | (uint32_t)p[1]<<8 | (uint32_t)p[2]<<16 | (uint32_t)p[3]<<24;
}
static uint8_t *resident(int i) {
    return garden_buffer()+ENVELOPE+i*WIRE;
}
static void seal(int i) {
    uint8_t *r=resident(i), *p=garden_buffer();
    put32(r+12,digest(r+STATE,WIRE-STATE));
    put32(p+12,digest(p+16,length-16));
}
static void rejected_import(int i, int off) {
    if (garden_load(length)) {
        fprintf(stderr,"unexpectedly accepted resident %d at %s\n",
                i,wire_field(ENVELOPE+i*WIRE+off));
        exit(1);
    }
    CHECK(garden_save()==length && !memcmp(saved,garden_buffer(),length));
    ++rejected;
}
static void bad_word(int i, int off, uint32_t value) {
    uint8_t *r=resident(i);
    put32(r+off,value);
    seal(i);
    CHECK(!resident_decode(&decoded,r,WIRE,i));
    rejected_import(i,off);
}
static void restore(const uint8_t *source, int size) {
    memcpy(garden_buffer(),source,size);
    CHECK(garden_load(size));
    CHECK(garden_save()==size && !memcmp(source,garden_buffer(),size));
}
static void legacy_record(void) {
    garden_init(42,0);
    CHECK(garden_save()==SNAPSHOT);
    // Golden hashes from the shipped 0cbb1ac reactor before this extension.
    CHECK(word(garden_buffer()+12)==0x5f26f963u);
    CHECK(word(resident(0)+12)==0xa58ad185u && word(resident(1)+12)==0x64814500u);
    for (int i=0;i<2;++i) {
        for (int k=START;k<RELATIONS;++k) CHECK(!resident(i)[k]);
        Resident *r=&g.residents[i];
        r->relationships[6].values[0]=-0.25f; // Legal pre-BOND peer data
        r->relationships[31].uid=0x3412000056abcdefULL+i;
        r->relationships[31].values[4]=-0.375f;
        r->adapter[0]=0x5c;
        r->scales[15]=.125f;
        r->utility[49151]=0xf2;
        r->skills[4095]=0x7d;
        r->experience[6639]=0x39;
    }
    CHECK(garden_save()==SNAPSHOT);
    memcpy(legacy,garden_buffer(),SNAPSHOT);
    restore(legacy,SNAPSHOT);
}
static void check_resident(int i) {
    uint8_t *r=resident(i), *old=legacy+ENVELOPE+i*WIRE;
    CHECK(!memcmp(r+START,"BOND",4) && word(r+248)==1 && word(r+252)==WORDS);
    CHECK(word(r+DATA)==(uint32_t)g.residents[i].bond.trust);
    CHECK(word(r+END-4)==(uint32_t)g.residents[i].bond.book[7][4] && word(r+END-4));
    CHECK(!strcmp(wire_field(ENVELOPE+i*WIRE+DATA),"bond.trust"));
    CHECK(!strcmp(wire_field(ENVELOPE+i*WIRE+END-1),"bond.book[7][4]"));
    CHECK(!memcmp(old+RELATIONS+31*32,r+RELATIONS+31*32,32));
    CHECK(!memcmp(old+MOTOR,r+MOTOR,TRACE-MOTOR));
    CHECK(r[WIRE-1]==0x39);
    CHECK(resident_decode(&decoded,r,WIRE,i));
    resident_encode(encoded,&decoded,i);
    CHECK(!memcmp(r,encoded,WIRE));
    CHECK(resident_decode(&decoded,old,WIRE,i));
    resident_encode(encoded,&decoded,i);
    CHECK(!memcmp(old,encoded,WIRE));

    // Reject a wrong local checksum even if the outer digest is correct.
    r[DATA]^=1;
    put32(garden_buffer()+12,digest(garden_buffer()+16,length-16));
    rejected_import(i,12);
    bad_word(i,START,0); // Hidden payload under a missing header
    bad_word(i,START,0x444e4f43);
    bad_word(i,248,2);
    bad_word(i,252,WORDS+1);
    bad_word(i,DATA,101);
    // A legal float for an ordinary link must still match the active bond.
    put32(r+PEER_LINK+8,0xbf400000u); // -0.75f
    seal(i);
    rejected_import(i,PEER_LINK);
    // Exercise both the directional and paired validators, including
    // entries outside the live portion of the eight-encounter history.
    for (int k=DATA;k<END;k+=4) {
        put32(r+k,0x80000000u);
        seal(i);
        rejected_import(i,k);
    }
    // A header containing an entirely absent relationship would have
    // two encodings for the same state, breaking exact checkpoint replay.
    memset(r+DATA,0,RELATIONS-DATA);
    seal(i);
    CHECK(!resident_decode(&decoded,r,WIRE,i));
    rejected_import(i,DATA);
}
static void run(int intent, int ticks) {
    CHECK(garden_step(intent)&ACCEPT);
    for (int n=1;n<ticks*3;++n) garden_step(NONE);
}
static void layered_saves(void) {
    // A resident's history belongs to the resident, independent of
    // which version of the world and object layers encloses it.
    run(PART,90);
    run(FIND_HOUSE,180);
    run(OPEN_DOOR,46);
    run(MOVE_IN,138);
    CHECK(garden_save()==ATLAS_SNAPSHOT && g.residents[0].bond.episodes>0);
    memcpy(saved,garden_buffer(),ATLAS_SNAPSHOT);
    const int sizes[]={ATLAS_SNAPSHOT,HANDLING_SNAPSHOT,PHYSICAL_SNAPSHOT,SNAPSHOT};
    for (int n=0;n<4;n++) {
        int size=sizes[n];
        put32(saved+4,snapshot_schema(size));
        put32(saved+8,size);
        put32(saved+12,digest(saved+16,size-16));
        restore(legacy,SNAPSHOT);
        restore(saved,size);
        CHECK(g.residents[0].bond.episodes>0 && g.residents[1].bond.episodes>0);
    }
}
int main(void) {
    legacy_record();
    run(TOGETHER,45);
    // Roll the history past eight entries. On the fourth shared rest
    // each resident earned a path, now in the very last payload word.
    for (int n=0;n<11;n++) run((n&1 ? PIP_BID : BRIN_BID)+NESTLE-1,160);
    CHECK(g.residents[0].bond.episodes==11 && g.residents[1].bond.episodes==11);
    length=garden_save();
    CHECK(length==SNAPSHOT);
    memcpy(saved,garden_buffer(),length);
    garden_init(731,SCREENED);
    restore(saved,length);
    for (int i=0;i<2;++i) check_resident(i);
    // Test a structurally valid resident in the wrong pair. Only the
    // garden-level validator has both records available to reject it.
    // Also change a valid, opaque byte in the first resident. The second
    // resident's mismatch must roll back that otherwise valid write too.
    resident(0)[MOTOR]^=1;
    seal(0);
    memset(resident(1)+START,0,RELATIONS-START);
    memcpy(resident(1)+PEER_LINK,legacy+ENVELOPE+WIRE+PEER_LINK,32);
    seal(1);
    CHECK(resident_decode(&decoded,resident(1),WIRE,1));
    rejected_import(1,START);
    restore(legacy,SNAPSHOT);
    restore(saved,length);
    layered_saves();
    restore(legacy,SNAPSHOT);
    printf("PASS BOND v1, %d words per resident, %d staged rejections, exact legacy and live bytes in schemas 1-4\n",
           WORDS,rejected);
    return 0;
}
