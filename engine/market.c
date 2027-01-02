// Mercy Switch. Production, household consumption and trade clear on the
// simulation clock. A quoted order is checked again before any lot moves.
#include "internal.h"
enum { FRUIT_LOT, CANE, OIL, CLOTH, COIN };
enum { ADA, ORRIS, MOTH };
enum { BUY_LOT, SELL_LOT, WORK, HAUL, SPECIAL };
enum { OK, SHORT, SOLD_OUT, NO_MONEY, STORE_FULL, DONE_TODAY, BUSY, IN_TRANSIT,
       PAYMENT_DUE, NEED_TRUST, BIN_FULL, CLOSED };
enum { DAY_TICKS=6000, FINAL_DAY=1000000, LOT_LIMIT=60, CASH_LIMIT=999 };
static const int gives[]={FRUIT_LOT,CANE,OIL};
static const int wants[]={CLOTH,OIL,FRUIT_LOT};
static const int lots[]={2,3,1};
static const int orders[]={1,1,2};
static int low(int a,int b){return a<b?a:b;}
static int bound(int n,int limit){return n<0?0:low(n,limit);}
static int weather(int day){
    if(day==1)return 0;
    uint32_t h=(uint32_t)g.seed^((uint32_t)day*0x9e3779b9u);
    h=(h^(h>>16))*0x7feb352du;
    h^=h>>15;
    int n=h%10;
    return n<4?0:n<7?1:n<9?2:3;
}
static int available(void){
    return !g.flags && !bond_active() && !g.walk.site && !g.progress.mode &&
        !g.progress.den_phase && !g.progress.activity && (g.phase==FREE || g.phase==SETTLED);
}
static void open_market(void){
    progress_begin();
    g.atlas.ready=1;
    g.market=(Market){.day=1,.pump=2,.pantry=4,.signal=1,
        .stock={{9,1,0,2},{1,10,1,2},{3,0,6,1}},.till={14,12,18}};
}
static void trust(int id,int who,int amount){
    int32_t *p=&g.market.standing[id][who];
    *p=bound(*p+amount,12);
}
static void account(int code,int price,int amount){
    Market *m=&g.market;
    for(int j=7;j>0;j--)for(int k=0;k<4;k++)m->log[j][k]=m->log[j-1][k];
    m->log[0][0]=m->day;
    m->log[0][1]=code;
    m->log[0][2]=price;
    m->log[0][3]=amount;
    if(m->deals<100000000)++m->deals;
}
static void clear_job(Market *m){
    m->consignor=m->courier=m->county=m->number=m->loaded=m->deadline=0;
}
static int relief(int storm){return 3+(storm==1)+(storm==2)*2;}
static int inbound(const Market *m,int storm){
    return m->signal? (storm==2?2:4) : storm==0 || storm==3 ? 2 : 0;
}
static void unload(Market *m,int id,int good,int qty){
    int *p=&m->stock[id][good];
    int n=low(LOT_LIMIT-*p,qty);
    *p+=n;
    m->incoming+=n;
}
// Stores can run out of working capital. Each stall pays its neighbour
// for a needed input, provided the neighbour keeps two lots in reserve.
static void wholesale(Market *m,int id,int good,int seller){
    int32_t *stock=m->stock[id],*source=m->stock[seller];
    if(stock[good]>=4 || source[good]<=2 || m->till[id]<1 || m->till[seller]>=CASH_LIMIT)return;
    --m->till[id]; ++m->till[seller];
    ++stock[good]; --source[good]; ++m->traded;
}
static void dawn(void){
    Market *m=&g.market;
    int storm=weather(++m->day),demand=relief(storm);
    m->daily=0;m->clock=0;
    int train=inbound(m,storm);
    unload(m,MOTH,OIL,train);
    unload(m,ORRIS,CANE,train/2+(storm==3?3:0));
    unload(m,ADA,FRUIT_LOT,m->pump?(storm==2?1:3)+(storm==3?2:0):0);
    if(storm==3)m->pump=low(6,m->pump+1);
    else m->pump=bound(m->pump-1-(storm==2),6);
    if(m->signal)--m->signal;
    // The station runs a canteen. The clerk buys up to two apples a day
    // from her own bins when the public shelf would otherwise fall short.
    int draw=low(m->stock[ADA][FRUIT_LOT],bound(demand-m->pantry,2));
    m->stock[ADA][FRUIT_LOT]-=draw; m->pantry+=draw;
    mail_relief(demand-m->pantry);
    int ate=low(demand,m->pantry);
    m->pantry-=ate; m->served+=ate; m->shortage=demand-ate; m->missed+=m->shortage;
    // The freight crew and mill each consume their input. Stalls get
    // paid from outside traffic only while the rail spur is open.
    wholesale(m,ORRIS,OIL,MOTH);
    wholesale(m,MOTH,FRUIT_LOT,ADA);
    wholesale(m,ADA,CLOTH,ORRIS);
    for(int id=0;id<3;++id){
        int got=m->stock[id][wants[id]]>0;
        if(got){--m->stock[id][wants[id]];++m->consumed;}
        if(train)m->till[id]=low(CASH_LIMIT,m->till[id]+1+got);
        if(got && id==ORRIS)unload(m,ORRIS,CANE,2);
        if(got && id==MOTH && train)unload(m,MOTH,OIL,1);
        if(got && id==ADA && m->pump)unload(m,ADA,FRUIT_LOT,1);
    }
    if(m->debt && !m->defaulted && m->day>m->due){
        m->defaulted=1;
        for(int i=0;i<2;i++)trust(MOTH,i,-3);
        account(94,m->debt,0);
    }
    if(m->consignor && m->day>m->deadline){
        trust(m->consignor-1,m->courier,-2);
        account(93,m->consignor,m->courier);
        ++m->lost;
        if(m->loaded)consign_close(0);
        clear_job(m);
    }
    account(NEXT_DAWN,train,m->shortage);
}
static int freight_price(int trader){
    return 4+trader;
}
static int fare(int id,int who,int action){
    const Market *m=&g.market;
    int w=weather(m->day),friend=m->standing[id][who]>=4;
    int trouble=caravan_price_pressure(gives[id])+(w==2)+(!m->pump && id==ADA)+(!m->signal && id==MOTH);
    if(action==BUY_LOT)
        return low(6,2+(m->stock[id][gives[id]]<5)+trouble+m->defaulted-
               (friend && (id!=ADA || m->pantry>=6)));
    if(action==SELL_LOT)
        return 1+(m->stock[id][wants[id]]<3)+friend+(w==2 && id==ORRIS);
    if(action==HAUL)return freight_price(id);
    if(action==SPECIAL && id==MOTH)return m->debt?m->debt:4;
    return 0;
}
static int day_bit(int id,int action){return 1<<(id*3+(action==WORK?0:action==HAUL?1:2));}
static int blocked(int id,int who,int action,int price){
    const Market *m=&g.market;
    const int32_t *bag=g.progress.bag;
    if(!available() || !m->day)return CLOSED;
    if(action==BUY_LOT){
        if(m->stock[id][gives[id]]<lots[id])return SOLD_OUT;
        if(bag[COIN]<price)return SHORT;
        if(bag[gives[id]]+lots[id]>999 || m->till[id]+price>CASH_LIMIT)return STORE_FULL;
    }else if(action==SELL_LOT){
        if(bag[wants[id]]<orders[id])return SHORT;
        if(m->till[id]<price)return NO_MONEY;
        if(m->stock[id][wants[id]]+orders[id]>LOT_LIMIT || bag[COIN]+price>999)return STORE_FULL;
    }else if(action==HAUL && m->consignor){
        if(m->consignor!=id+1 || m->courier!=who)return BUSY;
        if(!m->loaded)return IN_TRANSIT;
        if(bag[COIN]+price>999)return STORE_FULL;
    }else if(m->daily&day_bit(id,action))return DONE_TODAY;
    else if(action==WORK){
        if(id==ADA && (m->pantry>16 || bag[FRUIT_LOT]<2))return m->pantry>16?BIN_FULL:SHORT;
        if(id==ORRIS && (m->pump==6 || bag[CANE]<2 || !bag[CLOTH]))return m->pump==6?BIN_FULL:SHORT;
        if(id==MOTH && (m->signal==4 || !bag[OIL]))return m->signal==4?BIN_FULL:SHORT;
    }else if(action==HAUL){
        if(id==MOTH && m->defaulted)return PAYMENT_DUE;
        if(m->day>=FINAL_DAY-3)return CLOSED;
    }else if(action==SPECIAL){
        if(id==MOTH){
            if(m->debt)return bag[COIN]<price?SHORT:m->till[id]+price>CASH_LIMIT?STORE_FULL:OK;
            if(m->day>=FINAL_DAY-3)return CLOSED;
            if(m->till[id]<4)return NO_MONEY;
            if(bag[COIN]+4>999)return STORE_FULL;
        }else{
            if(m->standing[id][who]<3)return NEED_TRUST;
            if(id==ADA && (!m->pantry || bag[FRUIT_LOT]>=999))return !m->pantry?SOLD_OUT:STORE_FULL;
            if(id==ORRIS && (bag[CANE]<3 || bag[CLOTH]>=999))return bag[CANE]<3?SHORT:STORE_FULL;
        }
    }
    return OK;
}
static void skill(int who,int stat){
    int32_t *n=&g.progress.stats[who][stat];
    if(*n<999)++*n;
}
static void order(int code,int id,int who,int action,int price){
    Market *m=&g.market;
    int32_t *bag=g.progress.bag;
    int amount=0;
    if(action==BUY_LOT || action==SELL_LOT){
        int buy=action==BUY_LOT,good=buy?gives[id]:wants[id];
        amount=buy?lots[id]:-orders[id];
        if(buy)price=-price;
        bag[COIN]+=price;m->till[id]-=price;
        bag[good]+=amount;m->stock[id][good]-=amount;
        trust(id,who,1);
    }else if(action==WORK){
        m->daily|=day_bit(id,action);
        if(id==ADA){bag[FRUIT_LOT]-=2;m->pantry+=2;}
        if(id==ORRIS){bag[CANE]-=2;--bag[CLOTH];m->pump=low(6,m->pump+3);}
        if(id==MOTH){--bag[OIL];m->signal=low(4,m->signal+2);}
        ++m->services[id];trust(id,who,3);
        skill(who,id==ORRIS?CRAFT:STAMINA);
    }else if(action==HAUL){
        m->daily|=day_bit(id,action);
        if(!m->consignor){
            m->consignor=id+1;m->courier=who;
            m->county=1+garden_draw(310+id,m->day)%1000;
            m->number=1+garden_draw(313+id,m->day)%4096;
            m->deadline=m->day+2;
            price=0;
        }else{
            bag[COIN]+=price;
            m->cash_spent+=price;
            consign_close(1);
            ++m->freight[id];trust(id,who,4);skill(who,AGILITY);
            clear_job(m);
        }
    }else{
        m->daily|=day_bit(id,action);
        if(id==ADA){--m->pantry;++bag[FRUIT_LOT];trust(id,who,-1);}
        if(id==ORRIS){bag[CANE]-=3;++bag[CLOTH];}
        if(id==MOTH){
            if(m->debt){price=-price; m->debt=m->due=m->defaulted=0;trust(id,who,2);}
            else {m->debt=5;m->due=m->day+3;}
            m->till[id]-=price;bag[COIN]+=price;
        }
    }
    account(code,price,amount);
}
int market_intent(int intent){
    if((intent<MERCY_OPEN || intent>LAST_AID) && (intent<FIRST_ORDER || intent>LAST_FARM_ORDER))return 0;
    Market *m=&g.market;
    int farm=(intent==MERCY_OPEN||intent>=FIRST_FARM_ORDER)&&caravan_local()&&!g.flags;
    if(!available()&&!farm)return 1;
    if(intent==MERCY_OPEN) {
        if(!m->day)open_market();
        else return 1;
        caravan_start();
    }else if(!m->day)return 1;
    else if((intent>=FIRST_AID&&intent<=LAST_AID)||intent>=FIRST_FARM_ORDER){
        if(!caravan_action(intent))return 1;
    }
    else if(intent==NEXT_DAWN){
        if(m->day>=FINAL_DAY)return 1;
        caravan_tick(DAY_TICKS-m->clock);
        dawn();caravan_dawn();
    }else if(intent==ABANDON_FREIGHT){
        if(!m->consignor)return 1;
        account(intent,m->consignor,m->courier);
        trust(m->consignor-1,m->courier,-1);
        if(m->loaded)consign_close(0);
        clear_job(m);
    }else{
        int n=intent-FIRST_ORDER,id=n/10,who=n/5%2,action=n%5;
        int price=fare(id,who,action);
        if(blocked(id,who,action,price))return 1;
        order(intent,id,who,action,price);
    }
    m->serial=(m->serial+1)&0x3fffffff;
    // A quiet bank uses only the low ten bits for ambient choices.
    g.record|=(intent-MERCY_OPEN+1)<<10;
    g.events|=ACCEPT|CHANGE|AWARD;
    return 1;
}
void market_tick(void){
    if(!g.caravan.ready)caravan_start();
    Market *m=&g.market;
    if(m->day<FINAL_DAY)caravan_tick(1);
    if(m->day<FINAL_DAY && ++m->clock==DAY_TICKS){
        dawn();caravan_dawn();m->serial=(m->serial+1)&0x3fffffff;g.events|=CHANGE|AWARD;
    }
    if(!m->consignor||!g.walk.site)return;
    if(m->loaded){consign_carry();return;}
    int a=garden_farm(m->county,m->number);
    if(g.walk.path.i==((a>>15)&32767)-16384 && g.walk.path.j==(a&32767)-16384 &&
       (g.walk.agent[m->courier].seen&1)&&consign_collect()){
        m->loaded=1;
        m->serial=(m->serial+1)&0x3fffffff;
        g.events|=CHANGE|AWARD;
    }
}
int market_get(int field){
    const Market *m=&g.market;
    if(!m->day || field>=MARKET_END)return 0;
    if(field>=LEDGER_BASE)return m->log[(field-LEDGER_BASE)/4][(field-LEDGER_BASE)%4];
    if(field>=QUOTE_BASE){
        int n=field-QUOTE_BASE,id=n/10,who=n/5%2,action=n%5,price=fare(id,who,action);
        return price+256*blocked(id,who,action,price);
    }
    if(field>=STALL_BASE){
        int n=field-STALL_BASE,i=n/12,j=n%12;
        if(j<4)return m->stock[i][j];
        if(j==4)return m->till[i];
        if(j<=6)return m->standing[i][j-5];
        if(j==7)return m->services[i];
        if(j==8)return m->freight[i];
        if(j==9)return gives[i];
        if(j==10)return wants[i];
        return lots[i]+256*orders[i];
    }
    switch(field){
    case MARKET_DAY:return m->day;
    case WEATHER:return weather(m->day);
    case FORECAST:return weather(m->day+1);
    case PUMP:return m->pump;
    case PANTRY:return m->pantry;
    case SIGNAL_LAMP:return m->signal;
    case MEALS_SERVED:return m->served;
    case MISSED_MEALS:return m->missed;
    case LAST_SHORTAGE:return m->shortage;
    case DEBT:return m->debt;
    case DUE:return m->due;
    case DEFAULTED:return m->defaulted;
    case CONSIGNOR:return m->consignor;
    case COURIER:return m->courier;
    case JOB_COUNTY:return m->county;
    case JOB_NUMBER:return m->number;
    case JOB_LOADED:return m->loaded;
    case JOB_DEADLINE:return m->deadline;
    case JOB_ADDRESS:return m->consignor?garden_farm(m->county,m->number):0;
    case DEALS:return m->deals;
    case MARKET_SERIAL:return m->serial;
    case DAILY:return m->daily;
    case LOCAL_TRADES:return m->traded;
    case FREIGHT_LOST:return m->lost;
    case NEXT_DELIVERY:return inbound(m,weather(m->day+1));
    case MARKET_SECONDS:return (DAY_TICKS-m->clock+19)/20;
    case MARKET_OPEN:return available();
    default:return 0;
    }
}

int market_valid(const Garden *s){
    const Market *m=&s->market;
    if(!s->progress.version || s->flags || m->day<1 || m->day>FINAL_DAY ||
        (unsigned)m->clock>=DAY_TICKS || (unsigned)m->pump>6 || (unsigned)m->pantry>18 ||
        (unsigned)m->signal>4 || (unsigned)m->shortage>5 ||
        (unsigned)m->served>5u*(m->day-1) || (unsigned)m->missed>5u*(m->day-1) ||
        m->served+m->missed>5*(m->day-1) || m->served+m->missed<3*(m->day-1) ||
        m->shortage>m->missed || (unsigned)m->daily>511 || (unsigned)m->traded>3u*m->day ||
        (unsigned)m->lost>(unsigned)m->day || (unsigned)m->incoming>50u*m->day ||
        (unsigned)m->consumed>3u*m->day || (unsigned)m->cash_spent>18u*m->day ||
        (unsigned)m->serial>MAX_TICK || (unsigned)m->deals>100000000 ||
        (unsigned)m->defaulted>1 || (unsigned)m->courier>1 || (unsigned)m->loaded>1)return 0;
    if(m->debt){
        if(m->debt!=5 || m->due<4 || m->due>m->day+3 ||
            m->defaulted!=(m->day>m->due))return 0;
    }else if(m->due || m->defaulted)return 0;
    if(m->consignor){
        if(m->consignor<1 || m->consignor>3 || m->deadline<m->day || m->deadline>m->day+2 ||
           m->deadline<3 || m->county<1 || m->county>1000 || m->number<1 || m->number>4096)return 0;
        int start=m->deadline-2,id=m->consignor-1;
        if(m->county!=1+(int)(seeded_draw(s->seed,310+id,start)%1000) ||
           m->number!=1+(int)(seeded_draw(s->seed,313+id,start)%4096))return 0;
        if(m->loaded){
            int address=garden_farm(m->county,m->number),found=0;
            for(int n=0;n<s->atlas.count;n++){
                const Patch *p=s->atlas.records+n;
                if(!p->road && p->i==((address>>15)&32767)-16384 && p->j==(address&32767)-16384){
                    found=1; break;
                }
            }
            if(!found)return 0;
        }
    }else if(m->county || m->number || m->loaded || m->courier || m->deadline)return 0;
    int paid=0;
    for(int i=0;i<3;i++){
        if((unsigned)m->till[i]>CASH_LIMIT || (unsigned)m->services[i]>(unsigned)m->day ||
           (unsigned)m->freight[i]>(unsigned)m->day)return 0;
        paid+=freight_price(i)*m->freight[i];
        for(int j=0;j<4;j++)if((unsigned)m->stock[i][j]>LOT_LIMIT)return 0;
        for(int j=0;j<2;j++)if((unsigned)m->standing[i][j]>12)return 0;
    }
    if(paid!=m->cash_spent)return 0;
    for(int i=0;i<8;i++){
        const int32_t *p=m->log[i];
        if(i>=m->deals){if(p[0] || p[1] || p[2] || p[3])return 0;continue;}
        if(p[0]<1 || p[0]>(i?m->log[i-1][0]:m->day) || p[1]<91 ||
           (p[1]>94 && p[1]<FIRST_ORDER) || p[1]>LAST_ORDER ||
           p[2]<-6 || p[2]>6 || p[3]<-2 || p[3]>5)return 0;
    }
    return 1;
}
