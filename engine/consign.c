// The chalk mark follows one real lot through a sale, meal or loss.
// Household inventories and market tills remain the only spendable stores.
// A receipt never pays out. It can affect a later choice by its witnesses.
#include "internal.h"
#include <string.h>

static int min(int a,int b){return a<b?a:b;}
static int county(const Garden *s,int slot){
    const Patch *p=s->atlas.records+slot-1;
    return 1+(p->i+20*768)/768+40*((p->j+12*768)/768);
}
static int urgency(int slot){
    const Kin *a=g.homes.records[slot-1].kin;
    return a[1].hunger>a[0].hunger;
}
static void revise(void){
    g.consign.ready=1;
    g.consign.revision=(g.consign.revision+1)&MAX_TICK;
    g.events|=CHANGE;
}
static Claim *begin(int slot,int kind,int source,int courier,int kin,int good){
    Consign *c=&g.consign;
    // Keep the Yard and any open freight pinned. Forgetting an old mark
    // cannot affect the actual pantry or the worker's opinion of visitors.
    int j=CLAIM_LIMIT-1;
    while(j>0&&(c->lot[j].state==LOT_TRANSIT||c->lot[j].kind==YARD_LOT))--j;
    for(;j>0;--j)c->lot[j]=c->lot[j-1];
    c->serial=c->serial==MAX_TICK?1:c->serial+1;
    c->lot[0]=(Claim){.serial=c->serial,.slot=slot,.day=g.market.day,
        .visit=g.homes.records[slot-1].visits,.kind=kind,.source=source,.state=LOT_TRANSIT,
        .good=good,.courier=courier,.kin=kin,.diner=-1};
    revise();
    return c->lot;
}
static Claim *claim(int kind){
    for(int j=0;j<CLAIM_LIMIT;j++)if(g.consign.lot[j].kind==kind&&
        g.consign.lot[j].state==LOT_TRANSIT)return g.consign.lot+j;
    return NULL;
}
static void esteem(Claim *p,int delta){
    int32_t *trust=g.homes.records[p->slot-1].kin[p->kin].trust+p->courier;
    *trust=min(60,*trust+delta);
    if(*trust< -20)*trust=-20;
    g.homes.serial=(g.homes.serial+1)&MAX_TICK;
}
void consign_claim(int slot,int source){
    if(!claim(YARD_LOT)){
        Claim *p=begin(slot,YARD_LOT,source?FROM_ADA:FROM_COUNTY,0,urgency(slot),0);
        p->paid=1; // crew wage already debited on dispatch
    }
}
void consign_sighting(int mask){
    Claim *p=claim(YARD_LOT);
    if(p&&(mask&7&~p->witness)){
        p->witness|=mask&7;
        revise();
    }
}
void consign_yard(int slot,int saved,int witness,int courier,int source){
    Claim *p=claim(YARD_LOT);
    if(!p){
        // A version 8 save in flight predates marks. Adopt its one existing
        // shipment on settlement without dispatching or debiting it again.
        if(g.yard.load!=3&&g.yard.load!=4)return;
        for(int j=0;j<CLAIM_LIMIT;j++)if(g.consign.lot[j].kind==YARD_LOT)return;
        consign_claim(slot,source);
        p=claim(YARD_LOT);
    }
    p->witness|=witness&7;
    p->state=saved?IN_BIN:CREW_MEAL;
    p->courier=courier;
    if(saved)esteem(p,5);
    revise();
}
void consign_gift(int slot,int kin,int courier,int eaten){
    Claim *p=begin(slot,NEIGHBOUR_LOT,FROM_GUEST,courier,kin,0);
    p->state=eaten?FAMILY_MEAL:IN_BIN;
    if(eaten)p->diner=kin;
}
void consign_parcel(int slot,int courier,int good){
    Claim *p=begin(slot,NEIGHBOUR_LOT,FROM_GUEST,courier,urgency(slot),good);
    p->state=IN_BIN;
}
// Unpack the oldest marked lot of a commodity before opening a new one.
// The caller has already charged exactly one unit against the pantry.
void consign_debit(int slot,int good,int diner){
    if(!g.consign.serial)return;
    for(int j=CLAIM_LIMIT-1;j>=0;j--){
        Claim *p=g.consign.lot+j;
        if(p->slot!=slot||p->state!=IN_BIN||p->good!=good)continue;
        p->state=diner<0?PASSED_ON:FAMILY_MEAL;
        p->diner=diner;revise();
        return;
    }
}
static int available(const Claim *p){
    int who=p->courier,helper=1-who;
    const Walker *a=g.walk.agent+who,*b=g.walk.agent+helper;
    const Resident *hand=g.residents+helper;
    if(help_busy()||g.atlas.actor[who].held||g.atlas.actor[who].y||a->goal==DOZE||hand->fatigue>870||hand->hunger>905||g.atlas.actor[helper].held||
       g.atlas.actor[helper].y||b->goal==DOZE)return 0;
    return 1;
}
// Recall can redirect a walker to a loaded companion. Both conditions
// still require the same physical separation and a clear path to the load.
int consign_approach(int helper){
    if(!g.market.loaded||!g.homes.active||g.market.courier==helper)return 0;
    const Claim *p=claim(FREIGHT_LOT);
    if(!p||p->assisted||p->slot!=g.homes.active||
       p->visit!=g.homes.records[p->slot-1].visits||!available(p))return 0;
    int urge=help_motive(helper);
    return urge?2500+min(2200,urge*22):0;
}
static int share_weight(const Claim *p){
    if(!available(p))return 0;
    int who=p->courier,helper=1-who;
    const Walker *a=g.walk.agent+who,*b=g.walk.agent+helper;
    int dx=a->x-b->x,dz=a->z-b->z;
    int remember=help_motive(helper)>0;
    int reach=1200;
    if(dx*dx+dz*dz>reach*reach)return 0;
    for(int k=1;k<=7;k++)if(!farm_clear(b->x+dx*k/8,b->z+dz*k/8))return 0;
    // Boxed grain and lamp oil need both paws. A light bundle of cane
    // only needs help if the bearer is worn down or the peer knows why.
    if(p->good==1&&!remember&&g.residents[who].fatigue<480)return 0;
    help_freight(helper,0x40000000|p->serial,1,remember);
    return 1;
}
// Shipment value is secured on pickup, never by signing a waybill. Use
// local inventory above a reserve, then county surplus. Failure to find
// a lot leaves the order open instead of creating cargo out of thin air.
int consign_collect(void){
    Market *m=&g.market;
    int slot=g.homes.active,id=m->consignor-1;
    if(!slot||id<0||m->loaded||g.homes.address!=garden_farm(m->county,m->number))return 0;
    Homestead *f=g.homes.records+slot-1;
    County *c=g.caravan.county+m->county-1;
    int good=-1,fromFarm=0;
    for(int k=0;k<4;k++){
        int j=(id+k)%4;
        if(f->stock[j]>(j?1:2)){good=j;fromFarm=1;break;}
        if(c->stock[j]>2){good=j;break;}
    }
    if(good<0)return 0;
    int kin=garden_get(HOST_BASE+32+1)==good;
    if(fromFarm){
        --f->stock[good];consign_debit(slot,good,-1);
    }else --c->stock[good];
    Claim *p=begin(slot,FREIGHT_LOT,fromFarm?FROM_FARM:FROM_COUNTY,m->courier,kin,good);
    p->issuer=id+1;
    // An unpaid requisition is legal under the holder's claim but comes
    // at the cost of the carrier's welcome. Never overflow a full till.
    if(m->till[id]&&(fromFarm?f->cash<200:c->cash<220)){
        --m->till[id];
        if(fromFarm)++f->cash;else ++c->cash;
        p->paid=1;
    }
    Resident *r=g.residents+p->courier;
    r->fatigue=min(1000,r->fatigue+16);
    return 1;
}
// A single-file sill commonly separates the two walkers during pickup.
// The second paw can still catch the load when their actual paths meet.
// Never credit a helper who was still outside by the time the pair left.
void consign_carry(void){
    Claim *p=claim(FREIGHT_LOT);
    if(!p||p->assisted||p->slot!=g.homes.active||
       p->visit!=g.homes.records[p->slot-1].visits||!share_weight(p))return;
    p->assisted=1;
    revise();
}
void consign_close(int delivered){
    Market *m=&g.market;
    Claim *p=claim(FREIGHT_LOT);
    if(!p){
        // Legacy manifests were five externally supplied units and never
        // debited a farm. They must still redeem under their original terms.
        if(delivered){
            int id=m->consignor-1;
            int n=min(5,60-m->stock[id][id]);
            m->stock[id][id]+=n;m->incoming+=n;
        }
        return;
    }
    int effort=p->good==1?32:92;
    for(int i=0;i<2;i++){
        Resident *r=g.residents+i;
        int exertion=p->assisted?effort/2:(i==p->courier?effort:0);
        r->fatigue=min(1000,r->fatigue+exertion);
    }
    if(delivered){
        int32_t *s=&m->stock[p->issuer-1][p->good];
        ++m->incoming;
        if(*s<60)++*s;
        else ++m->consumed; // full stall sends this load straight to the mill
        p->state=AT_DEPOT;
        esteem(p,p->paid?4:-2);
    }else{
        // An abandoned or expired manifest spoils on the road. No second
        // debit or restitution, and the carrier cannot redeem it later.
        p->state=WRITTEN_OFF;
        esteem(p,-3);
    }
    revise();
}
// An earlier kindness competes with fatigue, hunger and ordinary work.
// Only the recipient remembers this particular courier on a later visit.
int consign_interest(int slot,int kin,int visitor){
    if(!g.consign.serial)return 0;
    for(int j=0;j<CLAIM_LIMIT;j++){
        const Claim *p=g.consign.lot+j;
        if(p->slot!=slot||p->kin!=kin||p->courier!=visitor||
           p->visit>=g.homes.records[slot-1].visits||p->state==LOT_TRANSIT)continue;
        if(p->state==CREW_MEAL)return 0;
        if(p->state==WRITTEN_OFF||(p->state==AT_DEPOT&&!p->paid))return -25;
        return 38-min(30,(g.market.day-p->day)*2);
    }
    return 0;
}
int consign_watch(int number){
    if(!g.consign.serial)return 0;
    int watch=0;
    for(int i=0;i<CLAIM_LIMIT;i++){
        const Claim *p=g.consign.lot+i;
        if(!p->serial||g.market.day-p->day>5||county(&g,p->slot)!=number)continue;
        if(p->state==WRITTEN_OFF)watch+=2;
        if(p->witness&&p->state!=CREW_MEAL)
            watch+=1+!!(p->witness&1)+!!(p->witness&2)+!!(p->witness&4);
    }
    return min(7,watch);
}
int consign_stop(int trader){
    if(g.consign.serial)for(int i=0;i<CLAIM_LIMIT;i++){
        const Claim *p=g.consign.lot+i;
        if(p->issuer==trader+1&&p->state==AT_DEPOT&&g.market.day-p->day<=5)
            return county(&g,p->slot);
    }
    return 0;
}
int consign_bias(int trader,int number){
    if(!g.consign.serial)return 0;
    int risk=consign_watch(number)*(6-g.caravan.trader[trader].risk/20);
    return (consign_stop(trader)==number?17:0)-risk;
}
int consign_get(int field){
    int slot=g.yard.state?g.yard.owner:g.homes.active;
    if(!g.consign.serial||!slot)return 0;
    for(int i=0;i<CLAIM_LIMIT;i++){
        const Claim *p=g.consign.lot+i;
        if(p->slot!=slot||(g.yard.state&&p->kind!=YARD_LOT))continue;
        switch(field){
        case 1370:return p->serial;
        case 1371:return p->state;
        case 1372:return p->source;
        case 1373:return p->kin;
        case 1374:return p->courier;
        case 1375:return p->good;
        case 1376:return p->witness;
        case 1377:return county(&g,slot);
        case 1378:return g.homes.records[slot-1].visits>p->visit;
        case 1379:return consign_watch(county(&g,slot));
        case 1380:return p->kind;
        case 1381:return p->diner;
        }
    }
    return 0;
}
uint32_t consign_record(void){
    const Consign *c=&g.consign;
    if(!c->ready)return 0;
    unsigned h=16777619u*(unsigned)c->revision^(unsigned)c->serial;
    if(g.homes.active)h^=65537u*c->work[g.homes.active-1];
    if(c->serial){
        const Claim *p=c->lot;
        h^=(unsigned)(p->slot+4096*p->state+65536*p->assisted+131072*p->witness);
    }
    return (h^(h>>16))&0xfffffu;
}
int consign_valid(const Garden *s){
    const Consign *c=&s->consign;
    if(!c->ready){
        static const Consign empty;
        return !memcmp(c,&empty,sizeof empty);
    }
    if(c->ready!=1||!s->homes.ready||(unsigned)c->serial>MAX_TICK||
       (unsigned)c->revision>MAX_TICK||c->serial!=c->lot[0].serial)return 0;
    for(int i=0;i<PATCH_LIMIT;i++){
        if(c->work[i]>6000)return 0;
        if(c->work[i]&&(i>=s->atlas.count||!s->homes.records[i].visits))return 0;
    }
    int yard=0,inTransit=0;
    for(int i=0;i<CLAIM_LIMIT;i++){
        const Claim *p=c->lot+i;
        if(!p->serial){
            static const Claim blank;
            if(memcmp(p,&blank,sizeof blank))return 0;
            continue;
        }
        if((i&&!c->lot[i-1].serial)||(unsigned)p->serial>MAX_TICK||p->slot<1||
           p->slot>s->atlas.count||p->day<1||p->day>s->market.day||
           (i&&p->day>c->lot[i-1].day)||p->visit<1||p->visit>s->homes.records[p->slot-1].visits||
           (unsigned)p->good>3||(unsigned)p->courier>1||(unsigned)p->kin>1||
           (unsigned)p->witness>7||p->diner< -1||p->diner>1||
           (unsigned)p->paid>1||(unsigned)p->assisted>1)return 0;
        if((p->diner>=0)!=(p->state==FAMILY_MEAL)||(p->diner>=0&&p->good))return 0;
        int inBin=1;
        for(int j=0;j<i;j++){
            const Claim *q=c->lot+j;
            if(p->serial==q->serial)return 0;
            if(q->state==IN_BIN&&q->slot==p->slot&&q->good==p->good)++inBin;
        }
        if(p->state==IN_BIN&&inBin>s->homes.records[p->slot-1].stock[p->good])return 0;
        if(p->kind==YARD_LOT){
            if(++yard>1||!s->yard.visits||p->slot!=s->yard.owner||
               (p->source!=FROM_COUNTY&&p->source!=FROM_ADA)||p->issuer||p->good||
               p->assisted||p->paid!=1||p->state<LOT_TRANSIT||p->state>PASSED_ON||
               (p->state==LOT_TRANSIT)!=(s->yard.load<3)||
               (p->state==CREW_MEAL)!=(s->yard.load==4))return 0;
        }else if(p->kind==FREIGHT_LOT){
            if((p->source!=FROM_COUNTY&&p->source!=FROM_FARM)||p->issuer<1||
               p->issuer>3||p->witness)return 0;
            if(p->state==LOT_TRANSIT){
                const Market *m=&s->market;
                const Patch *q=s->atlas.records+p->slot-1;
                if(++inTransit>1||!m->loaded||m->consignor!=p->issuer||m->courier!=p->courier||
                   garden_farm(m->county,m->number)!=(0x40000000|((q->i+16384)<<15)|(q->j+16384)))return 0;
            }else if(p->state!=AT_DEPOT&&p->state!=WRITTEN_OFF)return 0;
        }else if(p->kind==NEIGHBOUR_LOT){
            if(p->source!=FROM_GUEST||p->witness||p->issuer||p->paid||p->assisted||
               (p->state!=IN_BIN&&p->state!=FAMILY_MEAL&&p->state!=PASSED_ON))return 0;
        }else return 0;
    }
    return 1;
}
