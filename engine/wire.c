#include "internal.h"
#include <float.h>
#include <stddef.h>
#include <string.h>

static_assert(sizeof(float)==4 && FLT_RADIX==2 && FLT_MANT_DIG==24 && FLT_MAX_EXP==128);
static_assert(STATE+512==RELATIONS && RELATIONS+32*32==MOTOR);
static_assert(MOTOR+4032+16*4==MIND && MIND+49152==SKILLS);
static_assert(SKILLS+4096==TRACE && TRACE+166*40==WIRE);
static_assert(4*((72+200)+(200+160)+(160+98)+(98+20))==4032);
static_assert(72*200+200*160+160*98+98*20+200+160+98+20 < 65536);

// HAND is frozen. Keep the new orientation words in ATLS, so old readers'
// field offsets and the legacy yaw-only representation stay unambiguous.
#define ROTATION(F,b) F(b.qx) F(b.qy) F(b.qz) F(b.qw) F(b.wx) F(b.wz)
#define ATLAS_FIELDS(F) F(atlas.active) HAND_WORDS(F,atlas.actor[0]) HAND_WORDS(F,atlas.actor[1]) \
    ROTATION(F,handling.piece[0]) ROTATION(F,handling.piece[1]) ROTATION(F,handling.piece[2]) \
    ROTATION(F,handling.piece[3]) ROTATION(F,handling.piece[4]) ROTATION(F,handling.piece[5]) \
    F(practice) MOVE_FIELDS(F,0) MOVE_FIELDS(F,1)
#define PART(F,b) COMPOUND_WORDS(F,b) ROTATION(F,b)
#define PATCH_FIELDS(F,p) F(p.road) F(p.i) F(p.j) F(p.u) F(p.v) F(p.mask) \
    F(p.id[0]) F(p.id[1]) F(p.id[2]) F(p.id[3]) F(p.id[4]) F(p.id[5]) F(p.id[6]) F(p.id[7]) F(p.id[8]) \
    TOYS(F,p.ball) PART(F,p.piece[0]) PART(F,p.piece[1]) PART(F,p.piece[2]) \
    PART(F,p.piece[3]) PART(F,p.piece[4]) PART(F,p.piece[5])

#define WORD(field) +1
static_assert(32+4*(0 WORLD_FIELDS(WORD) PROGRESS_FIELDS(WORD))<=ENVELOPE);
enum {
    BOND_MAGIC=0x444e4f42, BOND_VERSION=1,
    BOND_START=244, BOND_DATA=BOND_START+12, BOND_WORDS=0 BOND_FIELDS(WORD),
    PHYS_MAGIC=0x53594850, PHYS_VERSION=1,
    PHYS_WORDS=0 PHYSICS_FIELDS(WORD), PHYS_DATA=SNAPSHOT+12,
    HAND_MAGIC=0x444e4148, HAND_VERSION=1,
    HAND_COUNT=0 HANDLING_FIELDS(WORD), HAND_DATA=PHYSICAL_SNAPSHOT+12,
    ATLAS_MAGIC=0x534c5441, ATLAS_VERSION=1, ATLAS_DATA=HANDLING_SNAPSHOT+16,
    ATLAS_WORDS=0 ATLAS_FIELDS(WORD),
    MARKET_MAGIC=0x5952434d, MARKET_VERSION=1, MARKET_WORDS=0 LEDGER(WORD),
    ROAD_MAGIC=0x44414f52, ROAD_VERSION=1, ROAD_HEADER=24,
    CARAVAN_WORDS=0 CARAVAN_FIELDS(WORD), TRADER_WORDS=0 TRADER_FIELDS(WORD),
    COUNTY_BYTES=0 COUNTY_FIELDS(WORD), ROAD_TRADERS=3, ROAD_COUNTIES=1000,
    ROAD_DATA=MARKET_SNAPSHOT+ROAD_HEADER,
    COUNTY_START=ROAD_DATA+4*(CARAVAN_WORDS+ROAD_TRADERS*TRADER_WORDS),
    COUNTY_END=COUNTY_START+ROAD_COUNTIES*COUNTY_BYTES,
    POST_MAGIC=0x31545350, POST_WORDS=0 POST_FIELDS(WORD),
    HOME_MAGIC=0x454d4f48, HOME_VERSION=1, HOME_HEADER=20,
    HOME_WORDS=0 HOME_FIELDS(WORD), FARM_WORDS=0 HOME_RECORD_FIELDS(WORD),
    HOME_DATA=CARAVAN_SNAPSHOT+HOME_HEADER
};
static_assert(136+4*(0 RESIDENT_FIELDS(WORD))==BOND_START);
static_assert(BOND_WORDS>0 && BOND_DATA+4*BOND_WORDS<=RELATIONS);
static_assert(PHYS_WORDS>0 && PHYS_DATA+4*PHYS_WORDS<=PHYSICAL_SNAPSHOT);
static_assert(HAND_COUNT>0 && HAND_DATA+4*HAND_COUNT<=HANDLING_SNAPSHOT);
static_assert(ATLAS_DATA+4*ATLAS_WORDS<=ATLAS_SNAPSHOT);
static_assert(12+4*MARKET_WORDS<=512);
static_assert(COUNTY_END+4+POST_WORDS*4+LETTER_COUNT+2*MAIN_COUNT<=CARAVAN_SNAPSHOT);
static_assert(COUNTY_BYTES==8 && (int)COUNTY_END<=CARAVAN_SNAPSHOT);
static_assert(sizeof(g.caravan.county)/sizeof(g.caravan.county[0])==ROAD_COUNTIES);
static_assert(sizeof(g.caravan.trader)/sizeof(g.caravan.trader[0])==ROAD_TRADERS);
static_assert(PATCH_WORDS==0 PATCH_FIELDS(WORD,p));
static_assert(HOME_HEADER+4*HOME_WORDS<=512 && HOME_BYTES==4*FARM_WORDS);
static_assert(sizeof(g.homes.records)/sizeof(g.homes.records[0])==PATCH_LIMIT);
enum { YARD_MAGIC=0x44524159, YARD_WORDS=0 YARD_FIELDS(WORD), BODY_WORDS_Y=0 YARD_BODY_FIELDS(WORD) };
enum { WILD_V1=0x31444c57, WILD_V2=0x32444c57, WILD_V3=0x33444c57, WILD_MAGIC=0x34444c57 };
// WLD4 stores bounded critter fields in signed halfwords, retaining both
// halves of the unbounded phase clock. The fixed schema 10 length survives.
enum { BODY_HALF=1 CRITTER_FIELDS(WORD) TRAVEL_FIELDS(WORD),
       TRACK_WORDS=8+WILD_CAPACITY PACK_FIELDS(WORD) JOURNEY_FIELDS(WORD) };
static_assert(4*TRACK_WORDS+2*(WILD_CAPACITY*BODY_HALF+(2+WILD_CAPACITY)*TOUCH_WORDS)
              +4*WILD_LIMIT*PATCH_LIMIT<=WILD_BYTES);
static void half_write(uint8_t *dst,int v){
    dst[0]=(uint8_t)v;dst[1]=(uint8_t)((uint32_t)v>>8);
}
static int half_read(const uint8_t *src){return (int16_t)(src[0]|src[1]<<8);}
enum { CONSIGN_MAGIC=0x31474953, CLAIM_WORDS=0 CLAIM_FIELDS(WORD),
       CONSIGN_WORDS=0 CONSIGN_FIELDS(WORD), HELP_MAGIC=0x31504c48 };
static_assert(16+4*(CONSIGN_WORDS+CLAIM_WORDS*CLAIM_LIMIT)+2*PATCH_LIMIT<=CONSIGN_BYTES);
static_assert(HELP_WORDS==0 IMPRESSION_FIELDS(WORD));

#undef WORD
static_assert((YARD_WORDS+29*BODY_WORDS_Y+3)*4<=YARD_BYTES);
static uint8_t bytes[MAX_SNAPSHOT];
static const uint8_t shape[9] = {4,68,72,200,160,98,20,18,16};

void put32(uint8_t *p, uint32_t u) {
    for (int n=0;n<4;++n) p[n] = (uint8_t)(u >> (n*8));
}
static uint32_t get32(const uint8_t *p) {
    return p[0] | (uint32_t)p[1]<<8 | (uint32_t)p[2]<<16 | (uint32_t)p[3]<<24;
}
static void put64(uint8_t *p, uint64_t u) {
    put32(p,(uint32_t)u);
    put32(p+4,(uint32_t)(u>>32));
}
static uint64_t get64(const uint8_t *p) {
    return get32(p) | ((uint64_t)get32(p+4) << 32);
}
static void copy(uint8_t *out, const uint8_t *in, int size) {
    for (int n=0;n<size;++n) out[n]=in[n];
}
static int zeroes(const uint8_t *p, int n) {
    for (int j=0;j<n;++j) if (p[j]) return 0;
    return 1;
}
static void put_float(uint8_t *p, float value) {
    uint32_t bits;
    copy((uint8_t *)&bits,(const uint8_t *)&value,4);
    put32(p,bits);
}
static int take_float(const uint8_t *p, float *value, float low, float high) {
    uint32_t bits=get32(p);
    if ((bits & 0x7f800000u)==0x7f800000u) return 0;
    copy((uint8_t *)value,(const uint8_t *)&bits,4);
    return *value >= low && *value <= high;
}

// FNV-1a guards against accidental corruption, not hostile manipulation.
uint32_t digest(const uint8_t *data, int length) {
    uint32_t hash=2166136261u;
    for (int i=0;i<length;++i) hash=(hash^data[i])*16777619u;
    return hash;
}

static uint64_t uid(int id) { return 0x4752444e00000001ULL+(unsigned)id; }

// BOND occupies reserved STATE bytes only. Never add a header to an
// untouched resident: the canonical old record remains byte-for-byte
// identical, including its digest and the independently owned link table.
static int has_bond(const Bond *bond) {
#define NONZERO(field) | bond->field
    return (0 BOND_FIELDS(NONZERO))!=0;
#undef NONZERO
}

void resident_encode(uint8_t *p, const Resident *r, int id) {
    put32(p,0x53455247); // GRES
    put32(p+4,SCHEMA);
    put32(p+8,WIRE);
    put64(p+STATE,uid(id));
    copy(p+24,shape,9);
    copy(p+33,r->socket,6);
    p[39] = 0;
    int k=40;
    for (int n=0;n<24;++n,k+=4) put32(p+k,r->morph[n]);
#define WRITE(field) put32(p+k,r->field); k+=4;
    RESIDENT_FIELDS(WRITE)
#undef WRITE
    if (has_bond(&r->bond)) {
        put32(p+BOND_START,BOND_MAGIC);
        put32(p+BOND_START+4,BOND_VERSION);
        put32(p+BOND_START+8,BOND_WORDS);
        k=BOND_DATA;
#define WRITE(field) put32(p+k,r->bond.field); k+=4;
        BOND_FIELDS(WRITE)
#undef WRITE
    }
    while (k<RELATIONS) p[k++]=0;
    k=RELATIONS;
    for (int slot=0;slot<32;++slot,k+=32) {
        put64(p+k,r->relationships[slot].uid);
        for (int j=0;j<6;++j) put_float(p+k+8+j*4,r->relationships[slot].values[j]);
    }
    copy(p+MOTOR,r->adapter,4032);
    for (int i=0;i<16;++i) put_float(p+MOTOR+4032+i*4,r->scales[i]);
    copy(p+MIND,r->utility,49152);
    copy(p+SKILLS,r->skills,4096);
    if(r->help.count){
        put32(p+SKILLS,HELP_MAGIC);
        put32(p+SKILLS+4,HELP_WORDS);
        put32(p+SKILLS+8,r->help.count);
        k=SKILLS+12;
#define WRITE_IMPRESSION(field) put32(p+k,r->help.book[i].field); k+=4;
        for(int i=0;i<r->help.count;i++){IMPRESSION_FIELDS(WRITE_IMPRESSION)}
#undef WRITE_IMPRESSION
        while(k<SKILLS+HELP_BYTES)p[k++]=0;
    }
    copy(p+TRACE,r->experience,6640);
    put32(p+12,digest(p+STATE,WIRE-STATE));
}

static int between(int n, int low, int high) { return n>=low && n<=high; }

int resident_decode(Resident *r, const uint8_t *p, int length, int id) {
    if (length!=WIRE || get32(p)!=0x53455247 || get32(p+4)!=SCHEMA || get32(p+8)!=WIRE ||
        get32(p+12)!=digest(p+STATE,WIRE-STATE) || get64(p+16)!=uid(id) || p[39]) return 0;
    for (int n=0;n<9;++n) if (p[24+n]!=shape[n]) return 0;
    for (int n=0;n<6;++n) {
        if (p[33+n] != (n==3 || n==4 ? 1 : id+1)) return 0;
        r->socket[n]=p[33+n];
    }
    int k=40;
    for (int n=0;n<24;++n,k+=4) {
        r->morph[n]=(int32_t)get32(p+k);
        if (!between(r->morph[n],n==0 ? -1000 : 0,1000)) return 0;
    }
#define READ(field) r->field=(int32_t)get32(p+k); k+=4;
    RESIDENT_FIELDS(READ)
#undef READ
    // Reuse of staging storage must not carry a previous resident's bond
    // into a legacy load. A present extension has one canonical encoding.
    if (get32(p+BOND_START)) {
        if (get32(p+BOND_START)!=BOND_MAGIC || get32(p+BOND_START+4)!=BOND_VERSION ||
            get32(p+BOND_START+8)!=BOND_WORDS) return 0;
        k=BOND_DATA;
#define READ(field) r->bond.field=(int32_t)get32(p+k); k+=4;
        BOND_FIELDS(READ)
#undef READ
        if (!has_bond(&r->bond)) return 0;
    } else {
        r->bond=(Bond){0};
    }
    int left=id ? 1050 : -1840, right=id ? 1840 : -1050;
    if (!training_valid(r) || !zeroes(p+k,RELATIONS-k) || !between(r->x,left,right) || !between(r->target_x,left,right) ||
        !between(r->z,-1000,1100) || !between(r->target_z,-1000,1100) ||
        !between(r->look_x,-3000,3000) || !between(r->look_z,-4000,4000) ||
        !between(r->action,IDLE,GAZE) || !between(r->reason,RESTING,NOVELTY) ||
        !between(r->hunger,0,1000) || !between(r->fatigue,0,1000) ||
        !between(r->history,0,1) || !between(r->affinity,0,1000) ||
        !between(r->temperament,0,1000) || !between(r->rolling_head,0,165) ||
        !between(r->since,0,MAX_TICK) || !between(r->until,0,MAX_TICK+256) ||
        !between(r->greetings,0,MAX_TICK) || !between(r->last_touch,0,MAX_TICK)) return 0;
    k=RELATIONS;
    for (int slot=0;slot<32;++slot,k+=32) {
        uint64_t key=get64(p+k);
        if ((slot<6 && key!=(unsigned)slot+1) || (slot==6 && key!=uid(1-id)) ||
            (!key && !zeroes(p+k,32))) return 0;
        if (key) {
            if (key==uid(id)) return 0;
            for (int j=0;j<slot;++j) if (key==r->relationships[j].uid) return 0;
        }
        r->relationships[slot].uid=key;
        for (int j=0;j<6;++j) {
            if (!take_float(p+k+8+j*4,&r->relationships[slot].values[j],
                            j==0 || j==4 ? -1 : 0, j==5 ? (float)MAX_TICK : 1)) return 0;
        }
    }
    if (!bond_resident_valid(r)) return 0;
    copy(r->adapter,p+MOTOR,4032);
    for (int i=0;i<16;++i)
        if (!take_float(p+MOTOR+4032+4*i,&r->scales[i],FLT_MIN,FLT_MAX)) return 0;
    copy(r->utility,p+MIND,49152);
    copy(r->skills,p+SKILLS,4096);
    r->help=(Help){0};
    if(get32(p+SKILLS)==HELP_MAGIC){
        uint32_t n=get32(p+SKILLS+8);
        if(get32(p+SKILLS+4)!=HELP_WORDS||!n||n>HELP_LIMIT)return 0;
        r->help.count=(int)n;
        k=SKILLS+12;
#define READ_IMPRESSION(field) r->help.book[i].field=(int32_t)get32(p+k); k+=4;
        for(int i=0;i<r->help.count;i++){IMPRESSION_FIELDS(READ_IMPRESSION)}
#undef READ_IMPRESSION
        if(!zeroes(p+k,SKILLS+HELP_BYTES-k)||!help_book_valid(&r->help,id))return 0;
        memset(r->skills,0,HELP_BYTES);
    }
    copy(r->experience,p+TRACE,6640);
    return 1;
}

uint8_t *garden_buffer(void) { return bytes; }

// Keep both resident records and the original two-visit timeline byte
// identical. PHYS and HAND append independent fixed-size versioned blocks.
// The field list defines the format independently of C layout or padding.
static int has_physics(const Garden *s) {
#define NONZERO(field) | s->field
    return (0 PHYSICS_FIELDS(NONZERO))!=0;
#undef NONZERO
}

static int patch_start(void) {
    if(g.wild.ready)return WILD_SNAPSHOT;
    if(g.consign.ready)return CONSIGN_SNAPSHOT;
    if(g.yard.visits)return YARD_SNAPSHOT;
    if(g.homes.ready)return HOME_SNAPSHOT;
    return g.caravan.ready?CARAVAN_SNAPSHOT:g.market.day?MARKET_SNAPSHOT:ATLAS_SNAPSHOT;
}

int garden_save(void) {
    int length=g.atlas.ready ? patch_start()+(g.homes.ready?HOME_STRIDE:PATCH_BYTES)*g.atlas.count :
        g.handling.ready ? HANDLING_SNAPSHOT :
        has_physics(&g) ? PHYSICAL_SNAPSHOT : SNAPSHOT;
    put32(bytes,0x4e445247); // GRDN
    put32(bytes+4,snapshot_schema(length));
    put32(bytes+8,length);
    put32(bytes+16,POLICY);
    put32(bytes+20,MODEL);
    put32(bytes+24,BASIS);
    put32(bytes+28,MATERIAL);
    int k=32;
#define WRITE(field) put32(bytes+k,g.field); k+=4;
    WORLD_FIELDS(WRITE) PROGRESS_FIELDS(WRITE)
    // Only the reed flags are visible to existing world policies.
    put32(bytes+32+4,(uint32_t)g.flags|((uint32_t)g.help_control<<3));
    while (k<ENVELOPE) bytes[k++]=0;
    for (int i=0;i<2;++i) resident_encode(bytes+ENVELOPE+i*WIRE,&g.residents[i],i);
    if (length>=PHYSICAL_SNAPSHOT) {
        put32(bytes+SNAPSHOT,PHYS_MAGIC);
        put32(bytes+SNAPSHOT+4,PHYS_VERSION);
        put32(bytes+SNAPSHOT+8,PHYS_WORDS);
        k=PHYS_DATA;
        PHYSICS_FIELDS(WRITE)
        while (k<PHYSICAL_SNAPSHOT) bytes[k++]=0;
    }
    if (length>=HANDLING_SNAPSHOT) {
        put32(bytes+PHYSICAL_SNAPSHOT,HAND_MAGIC);
        put32(bytes+PHYSICAL_SNAPSHOT+4,HAND_VERSION);
        put32(bytes+PHYSICAL_SNAPSHOT+8,HAND_COUNT);
        k=HAND_DATA;
        HANDLING_FIELDS(WRITE)
        while (k<HANDLING_SNAPSHOT) bytes[k++]=0;
    }
    if (length>=ATLAS_SNAPSHOT) {
        put32(bytes+HANDLING_SNAPSHOT,ATLAS_MAGIC);
        put32(bytes+HANDLING_SNAPSHOT+4,ATLAS_VERSION);
        put32(bytes+HANDLING_SNAPSHOT+8,PATCH_WORDS);
        put32(bytes+HANDLING_SNAPSHOT+12,g.atlas.count);
        k=ATLAS_DATA;
        ATLAS_FIELDS(WRITE)
        while (k<ATLAS_SNAPSHOT) bytes[k++]=0;
        if(g.market.day) {
            put32(bytes+k,MARKET_MAGIC); put32(bytes+k+4,MARKET_VERSION);put32(bytes+k+8,MARKET_WORDS);
            k+=12;
#define SAVE_MARKET(field) WRITE(market.field)
            LEDGER(SAVE_MARKET)
#undef SAVE_MARKET
            while(k<MARKET_SNAPSHOT)bytes[k++]=0;
        }
        if(g.caravan.ready){
            put32(bytes+k,ROAD_MAGIC); put32(bytes+k+4,ROAD_VERSION);
            put32(bytes+k+8,CARAVAN_WORDS); put32(bytes+k+12,TRADER_WORDS);
            put32(bytes+k+16,COUNTY_BYTES); put32(bytes+k+20,ROAD_COUNTIES);
            k+=ROAD_HEADER;
#define SAVE_ROAD(field) WRITE(caravan.field)
#define SAVE_TRADER(field) WRITE(caravan.trader[i].field)
#define SAVE_COUNTY(field) bytes[k++]=g.caravan.county[i].field;
            CARAVAN_FIELDS(SAVE_ROAD)
            for(int i=0;i<ROAD_TRADERS;i++){TRADER_FIELDS(SAVE_TRADER)}
            for(int i=0;i<ROAD_COUNTIES;i++){COUNTY_FIELDS(SAVE_COUNTY)}
#undef SAVE_ROAD
#undef SAVE_TRADER
#undef SAVE_COUNTY
            // Optional PST1 correspondence in the ROAD reserve. Inactive
            // gardens keep their canonical legacy payload and digest.
            if(g.post.track){
                put32(bytes+k,POST_MAGIC);k+=4;
#define SAVE_POST(field) WRITE(post.field)
                POST_FIELDS(SAVE_POST)
#undef SAVE_POST
                copy(bytes+k,g.post.choices,LETTER_COUNT);k+=LETTER_COUNT;
                copy(bytes+k,g.post.rounds,MAIN_COUNT);k+=MAIN_COUNT;
                copy(bytes+k,g.post.work,MAIN_COUNT);k+=MAIN_COUNT;
            }
            while(k<CARAVAN_SNAPSHOT)bytes[k++]=0;
        }
        // Keep the physical patches contiguous. The corresponding farm
        // records have the same indices, including empty slots on roads.
        if(g.homes.ready){
            put32(bytes+k,HOME_MAGIC); put32(bytes+k+4,HOME_VERSION);
            put32(bytes+k+8,HOME_WORDS); put32(bytes+k+12,FARM_WORDS);
            put32(bytes+k+16,g.atlas.count);
            k+=HOME_HEADER;
#define SAVE_HOME(field) WRITE(homes.field)
            HOME_FIELDS(SAVE_HOME)
#undef SAVE_HOME
            while(k<HOME_SNAPSHOT)bytes[k++]=0;
            if(g.yard.visits){
                put32(bytes+k,YARD_MAGIC);put32(bytes+k+4,1);put32(bytes+k+8,29);k+=12;
#define WRITE_Y(field) WRITE(yard.field)
#define WRITE_B(field) WRITE(yard.b[i].field)
                YARD_FIELDS(WRITE_Y)
                for(int i=0;i<29;i++){YARD_BODY_FIELDS(WRITE_B)}
#undef WRITE_B
#undef WRITE_Y
                while(k<YARD_SNAPSHOT)bytes[k++]=0;
            }
            if(g.consign.ready){
                while(k<YARD_SNAPSHOT)bytes[k++]=0;
                put32(bytes+k,CONSIGN_MAGIC);put32(bytes+k+4,1);
                put32(bytes+k+8,CLAIM_LIMIT);put32(bytes+k+12,CLAIM_WORDS);k+=16;
#define WRITE_CONSIGN(field) WRITE(consign.field)
#define WRITE_CLAIM(field) WRITE(consign.lot[i].field)
                CONSIGN_FIELDS(WRITE_CONSIGN)
                for(int i=0;i<CLAIM_LIMIT;i++){CLAIM_FIELDS(WRITE_CLAIM)}
#undef WRITE_CLAIM
#undef WRITE_CONSIGN
                for(int i=0;i<g.atlas.count;i++){
                    unsigned w=g.consign.work[i];
                    bytes[k++]=(uint8_t)w;bytes[k++]=(uint8_t)(w>>8);
                }
                while(k<CONSIGN_SNAPSHOT)bytes[k++]=0;
                if(g.wild.ready){
                    put32(bytes+k,WILD_MAGIC);k+=4;
                    WRITE(wild.ready) WRITE(wild.following) WRITE(wild.revision)
#define SAVE_PACK(field) WRITE(wild.pack.field)
#define SAVE_BODY(field) half_write(bytes+k,g.wild.pack.b[i].field);k+=2;
                    PACK_FIELDS(SAVE_PACK)
                    for(int i=0;i<WILD_CAPACITY;i++){
                        CRITTER_FIELDS(SAVE_BODY) TRAVEL_FIELDS(SAVE_BODY)
                        half_write(bytes+k,g.wild.pack.b[i].age>>16);k+=2;
                    }
                    for(int i=0;i<2+WILD_CAPACITY;i++)for(int j=0;j<TOUCH_WORDS;j++){
                        half_write(bytes+k,g.wild.pack.touch[i].v[j]);k+=2;
                    }
#define SAVE_TRIP(field) WRITE(wild.road.field)
                    JOURNEY_FIELDS(SAVE_TRIP)
#undef SAVE_TRIP
                    WRITE(wild.pack.snare[0]) WRITE(wild.pack.snare[1])
                    WRITE(wild.pack.broken[0]) WRITE(wild.pack.broken[1])
                    for(int i=0;i<WILD_CAPACITY;i++){WRITE(wild.pack.release[i])}
#undef SAVE_BODY
#undef SAVE_PACK
                    for(int j=0;j<g.atlas.count;j++)for(int i=0;i<WILD_LIMIT;i++){
                        WRITE(wild.memory[j][i])
                    }
                    while(k<WILD_SNAPSHOT)bytes[k++]=0;
                }
            }
        }
        for (int i=0;i<g.atlas.count;i++) {
            PATCH_FIELDS(WRITE,atlas.records[i])
        }
        if(g.homes.ready){
#define SAVE_FARM(field) WRITE(homes.records[i].field)
            for(int i=0;i<g.atlas.count;i++){HOME_RECORD_FIELDS(SAVE_FARM)}
#undef SAVE_FARM
        }
    }
#undef WRITE
    put32(bytes+12,digest(bytes+16,length-16));
    return length;
}

static int consistent(const Garden *s) {
    if (!between(s->tick,0,MAX_TICK) || !between(s->flags,0,7) || !between(s->substep,0,2) ||
        !between(s->visit,1,2) || !between(s->arrival,0,s->tick) || s->keeper!=1 ||
        !between(s->since,s->arrival,s->tick) || !between(s->phase,FREE,MISSED) ||
        s->reed!=s->visit || !between(s->seed_z,-2250,2650) || !between(s->trail_z,-2250,6000) || !between(s->grip_error,-95,95) ||
        !between(s->attempts,0,3) || (s->successes & ~s->attempts) ||
        s->owner!=(s->phase>=GRIP && s->phase<=CONTACT ? s->visit : 0) ||
        !between(s->contact_tick,0,s->tick) || !between(s->outcome_tick,0,s->tick) ||
        !between(s->choice_tick,0,s->tick) || !between(s->witness,0,3) ||
        s->contact_observer != (s->witness & 1 ? 2 : 0) ||
        s->outcome_observer != (s->witness & 2 ? 2 : 0)) return 0;
    // A successful actor cannot also own an active attempt in this visit.
    // Even a correctly checksummed import must obey the event chronology.
    if (s->visit==1) {
        if (s->arrival || s->choice_tick || (s->attempts & 2) || s->phase==RETURNED) return 0;
        if ((s->flags & NO_DEMO) && s->phase!=FREE) return 0;
    } else {
        if (s->arrival<=0 || s->phase<=OFFERED || (!s->outcome_tick && !(s->flags & NO_DEMO))) return 0;
        if ((s->phase==RETURNED) != (s->choice_tick==0)) return 0;
        if (s->choice_tick && (s->choice_tick < s->arrival+50 || s->candidates!=2 || s->excluded!=1)) return 0;
    }
    if (s->phase==CONTACT || (s->successes & s->visit)) {
        if (s->seed_z!=500 || s->flow!=(s->phase==CONTACT ? 480 : 300)) return 0;
    } else if (s->flow!=1000) return 0;
    if ((s->successes & s->visit) && s->phase!=CELEBRATE && s->phase!=SETTLED) return 0;
    if (s->phase==CELEBRATE && !(s->successes & s->visit)) return 0;
    if ((s->phase==BRACE || s->phase==CONTACT) && !(s->attempts & s->visit)) return 0;
    if (s->phase<BRACE && (s->attempts & s->visit)) return 0;
    if (s->outcome_tick && (!s->contact_tick || s->outcome_tick!=s->contact_tick+24)) return 0;
    if ((s->successes&1) && !s->outcome_tick) return 0;
    if ((s->flags & NO_DEMO) && (s->attempts&1)) return 0;
    if ((s->flags & (SCREENED|NO_DEMO)) && s->witness) return 0;
    if (s->witness && !s->contact_tick) return 0;
    if (s->witness==3 && (!s->outcome_tick || s->outcome_tick<=s->contact_tick)) return 0;
    int stored = s->witness == 3 && (s->successes & 1) && !(s->flags & NO_MEMORY);
    if (s->episode != (stored ? s->outcome_tick : 0) || s->observed_reed!=stored ||
        s->remembered_bend!=stored || s->recalled!=(s->choice_tick ? s->episode : 0)) return 0;
    for (int i=0;i<2;++i) {
        const Resident *r=&s->residents[i];
        if (r->since>s->tick || r->last_touch>s->tick || r->history!=((s->successes>>i)&1)) return 0;
        if (r->x!=r->target_x || r->z!=r->target_z) {
            // A bonded watcher walks to its own bank opposite a peer.
            // The peer may have moved, or trust changed, since that decision.
            int approaching=r->action==WATCH && r->reason==SOCIAL &&
                r->target_x==(i?1110:-1110);
            if (!approaching && r->action!=FORAGE && r->action!=CARRY && r->action!=WANDER) return 0;
        }
    }
    return 1;
}

int garden_load(int length) {
    // Use the fixed Wasm stack for imports to avoid reserving a third
    // atlas and another 4,096 farms in linear memory.
#ifdef __wasm32__
    static_assert(sizeof(Garden)<3*1024*1024);
    Garden staging;
#else
    static Garden staging;
#endif
    int schema=snapshot_schema(length);
    if (!schema || get32(bytes)!=0x4e445247 || get32(bytes+4)!=(uint32_t)schema ||
        get32(bytes+8)!=(uint32_t)length || get32(bytes+12)!=digest(bytes+16,length-16) ||
        get32(bytes+16)!=POLICY || get32(bytes+20)!=MODEL ||
        get32(bytes+24)!=BASIS || get32(bytes+28)!=MATERIAL) return 0;
    int k=32;
#define READ(field) staging.field=(int32_t)get32(bytes+k); k+=4;
    WORLD_FIELDS(READ) PROGRESS_FIELDS(READ)
    staging.help_control=(int)((uint32_t)staging.flags>>3);
    staging.flags&=7;
    if (!zeroes(bytes+k,ENVELOPE-k)) return 0;
    // Older snapshots can be read after an extended save or a failed
    // import. Never retain a body from the previous staging attempt.
    memset(&staging.homes,0,sizeof staging.homes);
    memset(&staging.caravan,0,sizeof staging.caravan);
    staging.market=(Market){0};
    memset(&staging.yard,0,sizeof staging.yard);
    memset(&staging.consign,0,sizeof staging.consign);
    memset(&staging.wild,0,sizeof staging.wild);
    memset(&staging.post,0,sizeof staging.post);
    staging.practice=0;
    memset(staging.move,0,sizeof staging.move);
    staging.physics=(Physics){0};
    staging.handling=(Handling){0};
    memset(&staging.atlas,0,offsetof(Atlas,records));
    if (length>=PHYSICAL_SNAPSHOT) {
        if (get32(bytes+SNAPSHOT)!=PHYS_MAGIC || get32(bytes+SNAPSHOT+4)!=PHYS_VERSION ||
            get32(bytes+SNAPSHOT+8)!=PHYS_WORDS) return 0;
        k=PHYS_DATA;
        PHYSICS_FIELDS(READ)
        if ((schema<4 && !has_physics(&staging)) || !zeroes(bytes+k,PHYSICAL_SNAPSHOT-k)) return 0;
    }
    if (length>=HANDLING_SNAPSHOT) {
        if (get32(bytes+PHYSICAL_SNAPSHOT)!=HAND_MAGIC ||
            get32(bytes+PHYSICAL_SNAPSHOT+4)!=HAND_VERSION ||
            get32(bytes+PHYSICAL_SNAPSHOT+8)!=HAND_COUNT) return 0;
        k=HAND_DATA;
        HANDLING_FIELDS(READ)
        if ((schema==3 && staging.handling.ready!=1) || !zeroes(bytes+k,HANDLING_SNAPSHOT-k)) return 0;
    }
    if (schema>=4) {
        int start=schema==10?WILD_SNAPSHOT:schema==9?CONSIGN_SNAPSHOT:schema==8?YARD_SNAPSHOT:schema==7?HOME_SNAPSHOT:schema==6?CARAVAN_SNAPSHOT:
            schema==5?MARKET_SNAPSHOT:ATLAS_SNAPSHOT;
        int count=(length-start)/(schema>=7?HOME_STRIDE:PATCH_BYTES);
        if (get32(bytes+HANDLING_SNAPSHOT)!=ATLAS_MAGIC ||
            get32(bytes+HANDLING_SNAPSHOT+4)!=ATLAS_VERSION ||
            get32(bytes+HANDLING_SNAPSHOT+8)!=PATCH_WORDS ||
            get32(bytes+HANDLING_SNAPSHOT+12)!=(uint32_t)count) return 0;
        staging.atlas.ready=1;
        staging.atlas.count=count;
        k=ATLAS_DATA;
        ATLAS_FIELDS(READ)
        if ((unsigned)staging.atlas.active>(unsigned)count || !zeroes(bytes+k,ATLAS_SNAPSHOT-k)) return 0;
        k=ATLAS_SNAPSHOT;
        if(schema>=5) {
            if(get32(bytes+k)!=MARKET_MAGIC || get32(bytes+k+4)!=MARKET_VERSION ||
               get32(bytes+k+8)!=MARKET_WORDS)return 0;
            k+=12;
#define LOAD_MARKET(field) READ(market.field)
            LEDGER(LOAD_MARKET)
#undef LOAD_MARKET
            if(!zeroes(bytes+k,MARKET_SNAPSHOT-k))return 0;
            k=MARKET_SNAPSHOT;
        }
        if(schema>=6){
            if(get32(bytes+k)!=ROAD_MAGIC || get32(bytes+k+4)!=ROAD_VERSION ||
               get32(bytes+k+8)!=CARAVAN_WORDS || get32(bytes+k+12)!=TRADER_WORDS ||
               get32(bytes+k+16)!=COUNTY_BYTES || get32(bytes+k+20)!=ROAD_COUNTIES)return 0;
            k+=ROAD_HEADER;
#define LOAD_ROAD(field) READ(caravan.field)
#define LOAD_TRADER(field) READ(caravan.trader[i].field)
#define LOAD_COUNTY(field) staging.caravan.county[i].field=bytes[k++];
            CARAVAN_FIELDS(LOAD_ROAD)
            for(int i=0;i<ROAD_TRADERS;i++){TRADER_FIELDS(LOAD_TRADER)}
            for(int i=0;i<ROAD_COUNTIES;i++){COUNTY_FIELDS(LOAD_COUNTY)}
#undef LOAD_ROAD
#undef LOAD_TRADER
#undef LOAD_COUNTY
            if(get32(bytes+k)==POST_MAGIC){
                k+=4;
#define READ_POST(field) READ(post.field)
                POST_FIELDS(READ_POST)
#undef READ_POST
                copy(staging.post.choices,bytes+k,LETTER_COUNT);k+=LETTER_COUNT;
                copy(staging.post.rounds,bytes+k,MAIN_COUNT);k+=MAIN_COUNT;
                copy(staging.post.work,bytes+k,MAIN_COUNT);k+=MAIN_COUNT;
                if(staging.flags||!staging.post.track||!mail_valid(&staging.post)||
                   staging.post.start>staging.market.day||staging.post.aid>=staging.market.day)return 0;
            }
            if(staging.caravan.ready!=1 || !zeroes(bytes+k,CARAVAN_SNAPSHOT-k))return 0;
            k=CARAVAN_SNAPSHOT;
        }
        if(schema>=7){
            if(get32(bytes+k)!=HOME_MAGIC || get32(bytes+k+4)!=HOME_VERSION ||
               get32(bytes+k+8)!=HOME_WORDS || get32(bytes+k+12)!=FARM_WORDS ||
               get32(bytes+k+16)!=(uint32_t)count)return 0;
            k+=HOME_HEADER;
#define READ_HOME(field) READ(homes.field)
            HOME_FIELDS(READ_HOME)
#undef READ_HOME
            if(staging.homes.ready!=1 || !zeroes(bytes+k,HOME_SNAPSHOT-k))return 0;
            k=HOME_SNAPSHOT;
            if(schema==8||(schema>=9&&get32(bytes+k)==YARD_MAGIC)){
                if(get32(bytes+k)!=YARD_MAGIC || get32(bytes+k+4)!=1 || get32(bytes+k+8)!=29)return 0;
                k+=12;
#define READ_Y(field) READ(yard.field)
#define READ_B(field) READ(yard.b[i].field)
                YARD_FIELDS(READ_Y)
                for(int i=0;i<29;i++){YARD_BODY_FIELDS(READ_B)}
#undef READ_B
#undef READ_Y
                if(!staging.yard.visits||!zeroes(bytes+k,YARD_SNAPSHOT-k))return 0;
                k=YARD_SNAPSHOT;
            }
            if(schema>=9){
                if(!zeroes(bytes+k,YARD_SNAPSHOT-k))return 0;
                k=YARD_SNAPSHOT;
                if(get32(bytes+k)!=CONSIGN_MAGIC||get32(bytes+k+4)!=1||
                   get32(bytes+k+8)!=CLAIM_LIMIT||get32(bytes+k+12)!=CLAIM_WORDS)return 0;
                k+=16;
#define READ_CONSIGN(field) READ(consign.field)
#define READ_CLAIM(field) READ(consign.lot[i].field)
                CONSIGN_FIELDS(READ_CONSIGN)
                for(int i=0;i<CLAIM_LIMIT;i++){CLAIM_FIELDS(READ_CLAIM)}
#undef READ_CLAIM
#undef READ_CONSIGN
                for(int i=0;i<count;i++){
                    staging.consign.work[i]=bytes[k]|(uint16_t)bytes[k+1]<<8;
                    k+=2;
                }
                if(staging.consign.ready!=1||!zeroes(bytes+k,CONSIGN_SNAPSHOT-k))return 0;
                k=CONSIGN_SNAPSHOT;
                if(schema==10){
                    uint32_t version=get32(bytes+k);
                    if(version!=WILD_MAGIC&&version!=WILD_V3&&version!=WILD_V2&&version!=WILD_V1)return 0;
                    k+=4;
                    READ(wild.ready) READ(wild.following) READ(wild.revision)
#define LOAD_PACK(field) READ(wild.pack.field)
#define LOAD_BODY(field) READ(wild.pack.b[i].field)
                    PACK_FIELDS(LOAD_PACK)
                    if(version==WILD_MAGIC||version==WILD_V3){
                        if(version==WILD_V3){
                            for(int i=0;i<WILD_CAPACITY;i++){CRITTER_FIELDS(LOAD_BODY) TRAVEL_FIELDS(LOAD_BODY)}
                        }else{
#define SHORT_BODY(field) staging.wild.pack.b[i].field=half_read(bytes+k);k+=2;
                            for(int i=0;i<WILD_CAPACITY;i++){
                                CRITTER_FIELDS(SHORT_BODY) TRAVEL_FIELDS(SHORT_BODY)
                                Critter *b=staging.wild.pack.b+i;
                                b->age=(int32_t)((uint16_t)b->age|((uint32_t)half_read(bytes+k)<<16));k+=2;
                            }
#undef SHORT_BODY
                            for(int i=0;i<2+WILD_CAPACITY;i++)for(int j=0;j<TOUCH_WORDS;j++){
                                staging.wild.pack.touch[i].v[j]=half_read(bytes+k);k+=2;
                            }
                        }
#define LOAD_TRIP(field) READ(wild.road.field)
                        JOURNEY_FIELDS(LOAD_TRIP)
#undef LOAD_TRIP
                        READ(wild.pack.snare[0]) READ(wild.pack.snare[1])
                        if(version==WILD_MAGIC){
                            READ(wild.pack.broken[0]) READ(wild.pack.broken[1])
                            for(int i=0;i<WILD_CAPACITY;i++){READ(wild.pack.release[i])}
                        }
                    }else{
                        for(int i=0;i<WILD_LIMIT;i++){CRITTER_FIELDS(LOAD_BODY)}
                    }
#undef LOAD_BODY
#undef LOAD_PACK
                    for(int j=0;j<count;j++)for(int i=0;i<WILD_LIMIT;i++){
                        uint32_t value=get32(bytes+k);
                        if(version==WILD_V1){
                            const uint8_t *m=bytes+k;
                            if(m[1]>100||m[2]>100||m[3]>100)return 0;
                            value=wild_memory(m[0],m[1],m[2],m[3]);
                        }
                        staging.wild.memory[j][i]=value;k+=4;
                    }
                    if(!zeroes(bytes+k,WILD_SNAPSHOT-k))return 0;
                    k=WILD_SNAPSHOT;
                }
            }
        }
        for (int i=0;i<count;i++) {
            PATCH_FIELDS(READ,atlas.records[i])
        }
        if(schema>=7){
#define READ_FARM(field) READ(homes.records[i].field)
            for(int i=0;i<count;i++){HOME_RECORD_FIELDS(READ_FARM)}
#undef READ_FARM
        }
        if(k!=length)return 0;
    }
#undef READ
    for (int i=0;i<2;++i)
        if (!resident_decode(&staging.residents[i],bytes+ENVELOPE+i*WIRE,WIRE,i)) return 0;
    static const Handling empty;
    if (!consistent(&staging) || !progress_valid(&staging) || !practice_valid(&staging) ||
        !bond_valid(&staging) ||
        (length>=PHYSICAL_SNAPSHOT && !physics_valid(&staging)) ||
        (staging.handling.ready ? !handling_valid(&staging) : memcmp(&staging.handling,&empty,sizeof empty)) ||
        (schema>=4 && !atlas_valid(&staging)) || (schema>=5 && !market_valid(&staging)) ||
        (schema>=6 && !caravan_valid(&staging)) ||
        (schema>=7 && !household_valid(&staging)) || ((schema==8||staging.yard.visits) && !yard_valid(&staging)) ||
        (schema>=9 && !consign_valid(&staging)) || (schema==10 && !wild_valid(&staging)) || !help_valid(&staging)) return 0;
    // Copy only initialized state. Records above count are never read.
    practice_invalidate();
    memcpy(&g,&staging,offsetof(Garden,atlas.records)+staging.atlas.count*sizeof(Patch));
    if(g.wild.ready)wild_index();
    return 1;
}

#ifndef GARDEN_WEB
const char *wire_field(int offset) {
#define NAME(field) #field,
    static const char *world[] = { WORLD_FIELDS(NAME) PROGRESS_FIELDS(NAME) };
    static const char *resident[] = { RESIDENT_FIELDS(NAME) };
    static const char *physics[] = { PHYSICS_FIELDS(NAME) };
    static const char *handling[] = { HANDLING_FIELDS(NAME) };
    static const char *atlas[] = { ATLAS_FIELDS(NAME) };
    static const char *patch[] = { PATCH_FIELDS(NAME,patch) };
    static const char *road[] = { CARAVAN_FIELDS(NAME) };
    static const char *trader[] = { TRADER_FIELDS(NAME) };
    static const char *county[] = { COUNTY_FIELDS(NAME) };
    static const char *home[] = { HOME_FIELDS(NAME) };
    static const char *farm[] = { HOME_RECORD_FIELDS(NAME) };
#undef NAME
#define BOND_NAME(field) "bond." #field,
    static const char *bond[] = { BOND_FIELDS(BOND_NAME) };
#undef BOND_NAME
    if (offset<32) return "header or release";
    if (offset<ENVELOPE) {
        unsigned i=(unsigned)(offset-32)/4;
        return i<sizeof(world)/sizeof(*world) ? world[i] : "world padding";
    }
    if(offset>=ATLAS_SNAPSHOT){
        int start=patch_start();
        if(g.homes.ready){
            int records=start+PATCH_BYTES*g.atlas.count;
            if(offset>=records)return farm[(offset-records)%HOME_BYTES/4];
            if(offset>=start)return patch[(offset-start)%PATCH_BYTES/4];
            if(offset>=HOME_SNAPSHOT)return "Clatter Yard";
            if(offset>=HOME_DATA){
                int i=(offset-HOME_DATA)/4;
                return i<HOME_WORDS ? home[i] : "household padding";
            }
            if(offset>=CARAVAN_SNAPSHOT)return "household header";
        }
        if(offset>=start)return patch[(offset-start)%PATCH_BYTES/4];
        if(offset<MARKET_SNAPSHOT)return "Mercy Switch ledger";
        if(offset<ROAD_DATA)return "caravan header";
        if(offset<COUNTY_START){
            int i=(offset-ROAD_DATA)/4;
            return i<CARAVAN_WORDS ? road[i] : trader[(i-CARAVAN_WORDS)%TRADER_WORDS];
        }
        if(offset<COUNTY_END)return county[(offset-COUNTY_START)%COUNTY_BYTES];
        return offset<COUNTY_END+4+POST_WORDS*4+LETTER_COUNT+2*MAIN_COUNT?"correspondence":"caravan padding";
    }
    if (offset>=HANDLING_SNAPSHOT) {
        if (offset<ATLAS_DATA) return "atlas header";
        unsigned i=(unsigned)(offset-ATLAS_DATA)/4;
        return i<ATLAS_WORDS ? atlas[i] : "atlas padding";
    }
    if (offset>=PHYSICAL_SNAPSHOT) {
        if (offset<HAND_DATA) return "handling header";
        unsigned i=(unsigned)(offset-HAND_DATA)/4;
        return i<HAND_COUNT ? handling[i] : "handling padding";
    }
    if (offset>=SNAPSHOT) {
        if (offset<PHYS_DATA) return "physics header";
        unsigned i=(unsigned)(offset-PHYS_DATA)/4;
        return i<PHYS_WORDS ? physics[i] : "physics padding";
    }
    offset=(offset-ENVELOPE)%WIRE;
    if (offset<40) return "resident header / identity / adapter shape / socket";
    if (offset<136) return "morph";
    if (offset>=BOND_START && offset<RELATIONS) {
        if (offset<BOND_DATA) return "bond header";
        unsigned i=(unsigned)(offset-BOND_DATA)/4;
        return i<BOND_WORDS ? bond[i] : "state padding";
    }
    if (offset<RELATIONS) {
        unsigned i=(unsigned)(offset-136)/4;
        return i<sizeof(resident)/sizeof(*resident) ? resident[i] : "state padding";
    }
    return offset<MOTOR ? "relationship" : offset<MIND ? "adapter" :
        offset<SKILLS ? "utility" : offset<TRACE ? "skills" : "experience";
}
#endif
