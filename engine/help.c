// Directed social impressions. Physical callers decide what happened and
// who could perceive it. No farm number, plot step, clock script or renderer
// state participates in the decision to reciprocate.
#include "trail.h"
#include <string.h>

static const Impression *last(void){
    const Impression *a=g.residents[0].help.book,*b=g.residents[1].help.book;
    return a->serial>=b->serial?a:b;
}
static int context(void){
    if(g.yard.state==2||g.yard.state==3)return HELP_YARD;
    if(g.walk.site&&g.atlas.active)
        return g.atlas.records[g.atlas.active-1].road?HELP_TRAIL:HELP_FARM;
    return g.progress.den_phase?HELP_DEN:0;
}
static int visit(int origin){
    return origin==HELP_DEN?g.progress.den_since:g.tick-g.walk.age;
}
static int here(const Impression *p){
    int origin=p->origin==HELP_FREIGHT?HELP_FARM:p->origin;
    return origin==context()&&p->place==g.atlas.active&&p->visit==visit(origin);
}
int help_busy(void){
    const Impression *p=last();
    return p->serial && g.tick-p->tick<60;
}
// A repayment closes the earlier obligation. It does not manufacture a
// second debt. Forgetting a scene does not erase an older pending gift.
static const Impression *pending(int i){
    const Help *h=&g.residents[i].help;
    for(int j=0;j<h->count;j++){
        const Impression *p=h->book+j;
        if(p->helper==i || !p->seen || p->reply ||
           (p->place==g.atlas.active&&p->visit==visit(p->origin)))continue;
        int repaid=0;
        for(int k=0;k<j;k++)if(h->book[k].reply==p->serial)repaid=1;
        if(!repaid)return p;
    }
    return NULL;
}
int help_motive(int i){
    if((unsigned)i>1 || g.help_control==2 || help_busy() || !context())return 0;
    const Impression *p=pending(i);
    if(!p)return 0;
    const Resident *r=g.residents+i;
    int age=(g.tick-p->tick)/6000;
    int score=85+r->temperament/100+r->bond.respect/12-r->fatigue/65-
              r->hunger/90-r->bond.strain/3-(age>20?20:age);
    return score<0?0:score>100?100:score;
}

static void keep(Help *h,const Impression *p){
    if(h->count<HELP_LIMIT)h->count++;
    for(int j=h->count-1;j>0;--j)h->book[j]=h->book[j-1];
    h->book[0]=*p;
}
static void record(int i,int object,int seen,int recalled,int origin){
    if((unsigned)i>1||object<1||!origin||help_busy()||last()->serial==MAX_TICK)return;
    // A tight sequence of corrections to the same grip is one episode.
    const Impression *recent=last();
    if(recent->serial && recent->helper==i && recent->object==object &&
       here(recent) && g.tick-recent->tick<600)return;
    // Earlier builds passed untyped user skill data through unchanged.
    // Never appropriate an occupied slot for another purpose.
    for(int j=0;j<2;j++){
        const Resident *r=g.residents+j;
        if(!r->help.count)for(int k=0;k<HELP_BYTES;k++)if(r->skills[k])return;
    }
    const Impression *prior=recalled&&help_motive(i)?pending(i):NULL;
    Impression e={.serial=last()->serial+1,.tick=g.tick,.place=g.atlas.active,
        .visit=visit(origin),.object=object,.helper=i,.origin=origin,
        .seen=seen&&g.help_control!=1,.reply=prior?prior->serial:0};
    keep(&g.residents[i].help,&e);
    if(e.seen)keep(&g.residents[1-i].help,&e);
    g.events|=CHANGE|AWARD;
}
void help_contact(int i,int object,int seen,int recalled){
    record(i,object,seen,recalled,context());
}
void help_freight(int i,int object,int seen,int recalled){
    record(i,object,seen,recalled,HELP_FREIGHT);
}
// The same farm address used by the milepost, only for marks at this
// road's departure point. Never interrupt an active carry or its rejoin.
static int return_mark(int field){
    if(!travelling(g.walk.path.phase)||(g.yard.state&&g.yard.state!=4))return 0;
    for(int i=0;i<CLAIM_LIMIT;i++){
        const Claim *p=g.consign.lot+i;
        if(!p->serial)break;
        if(p->state==LOT_TRANSIT)continue;
        const Patch *home=g.atlas.records+p->slot-1;
        if(g.walk.path.i!=home->i||g.walk.path.j!=home->j)continue;
        return field==1366?garden_address(p->slot-1):p->serial;
    }
    return 0;
}
int help_get(int field){
    const Impression *p=last();
    switch(field){
        case 1348:return p->serial;
        case 1349:return p->serial?p->helper+1:0;
        case 1350:return p->serial?g.tick-p->tick:0;
        case 1351:return p->object;
        case 1352:return p->origin;
        case 1353:return p->seen;
        case 1354:return !!p->reply;
        case 1355:return p->serial&&here(p);
        case 1356:case 1357:return help_motive(field-1356);
        case 1358:case 1359:{
            int i=field-1358,n=0;
            const Help *h=&g.residents[i].help;
            for(int j=0;j<h->count;j++)n+=h->book[j].helper!=i;
            return n;
        }
        case 1360:return g.help_control;
        case 1361:return p->reply;
        case 1362:return p->place;
        case 1363:return p->tick;
        case 1364:return p->visit;
        case 1365:return g.consign.ready;
        case 1366:case 1367:return return_mark(field);
    }
    return 0;
}
uint32_t help_record(void){
    const Impression *p=last();
    return (p->serial*331u ^ p->object*17u ^ p->reply*53u ^ p->tick*187u ^
           p->helper*891u ^ p->seen*572u ^ g.help_control*1171u)&0xfffffu;
}
int help_book_valid(const Help *h,int id){
    if((unsigned)h->count>HELP_LIMIT)return 0;
    for(int j=0;j<h->count;j++){
        const Impression *p=h->book+j;
        if(p->serial<=0||p->serial>MAX_TICK||(unsigned)p->tick>MAX_TICK||
           (unsigned)p->place>PATCH_LIMIT||(unsigned)p->visit>MAX_TICK||p->object<=0||
           (unsigned)p->helper>1||p->origin<HELP_DEN||p->origin>HELP_FREIGHT||
           (unsigned)p->seen>1||(!p->seen&&p->helper!=id)||
           (unsigned)p->reply>=(unsigned)p->serial||
           (j&&(p->serial>=h->book[j-1].serial||p->tick+60>h->book[j-1].tick)))return 0;
    }
    return 1;
}
int help_valid(const Garden *s){
    if((unsigned)s->help_control>2 || (s->flags&&s->help_control))return 0;
    for(int i=0;i<2;i++){
        const Help *h=&s->residents[i].help,*other=&s->residents[1-i].help;
        for(int j=0;j<h->count;j++){
            const Impression *p=h->book+j;
            if(p->tick>s->tick||p->place>s->atlas.count||
               (s->help_control==1&&p->seen)||(s->help_control==2&&p->reply))return 0;
            if(p->origin==HELP_DEN){
                if(p->place||p->visit>p->tick)return 0;
            }else{
                if(!p->place||p->visit>p->tick)return 0;
                if(s->atlas.records[p->place-1].road!=(p->origin==HELP_TRAIL||p->origin==HELP_YARD))return 0;
            }
            if(p->reply){
                // An older episode may roll out of the finite book. While
                // present, it must be an observed gift from the other paw.
                for(int k=0;k<h->count;k++){
                    const Impression *q=h->book+k;
                    if(k!=j&&q->reply==p->reply)return 0;
                    if(q->serial==p->reply&&(!q->seen||q->reply||q->helper==p->helper||
                       (q->visit==p->visit&&q->place==p->place)))return 0;
                }
                if(h->count<HELP_LIMIT||h->book[HELP_LIMIT-1].serial<=p->reply){
                    int found=0;
                    for(int k=j+1;k<h->count;k++)found|=h->book[k].serial==p->reply;
                    if(!found)return 0;
                }
            }
            if(p->seen){
                int match=0;
                for(int k=0;k<other->count;k++)if(other->book[k].serial==p->serial)
                    match=!memcmp(p,other->book+k,sizeof *p);
                if(!match&&(other->count<HELP_LIMIT||other->book[HELP_LIMIT-1].serial<=p->serial))return 0;
            }
        }
    }
    return 1;
}
