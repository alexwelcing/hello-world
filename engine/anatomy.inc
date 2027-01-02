// Posed in the same +Z threshold frame and millimetres as walk.c. A ball
// belongs to a real link. Bounds are for pruning only, never for damage.
#include <math.h>
#include "wild_shapes.inc"
static_assert(sizeof contact_specs/sizeof *contact_specs==WILD_COUNT);
enum { HOST_SLOT=9, CONTACT_CAP=11, MAX_BALLS=56 };
typedef struct { int x,y,z,r,link; } Lobe;
typedef struct {
    int x,z,n,weight,range;
    Lobe v[MAX_BALLS];
} Hull;
typedef struct {int x,y,z;} VectorMM;
static Hull before[CONTACT_CAP],after[CONTACT_CAP],body[CONTACT_CAP];
static int previous_slot;
static int root2(int x,int z){return (int)sqrt((double)x*x+(double)z*z);}
static int unit(int x,int d){return clip(x*1000/high(1,d),-1000,1000);}
static void face(Touch *t,int x,int z,int smooth){
    int d=root2(x,z);
    if(d<5){
        if(!t->v[FACE_X]&&!t->v[FACE_Z])t->v[FACE_Z]=1000;
        return;
    }
    int a=unit(x,d),b=unit(z,d);
    if(smooth&&(t->v[FACE_X]||t->v[FACE_Z])){
        int u=t->v[FACE_X],v=t->v[FACE_Z];
        if(a*u+b*v< -800000){
            int sign=a*v-b*u>=0?1:-1;
            a=u+sign*v;b=v-sign*u;
        }else{a+=u;b+=v;}
        int size=root2(a,b);a=unit(a,size);b=unit(b,size);
    }
    t->v[FACE_X]=a;t->v[FACE_Z]=b;
}
// Integer rotation tables in milliradians. The same quarter wave drives
// facing, the leap and the fold, including on a reduced-motion display.
static int wave(int rad){
    int a=rad%6284;if(a<0)a+=6284;
    int sign=a>3142?-1:1;
    if(a>3142)a-=3142;
    int v=a*(3142-a);
    return sign*(int)(16000LL*v/(5*3142*3142-4*v));
}
static void turn(int *u,int *v,int a,int b,int angle){
    if(!angle)return;
    int x=*u-a,y=*v-b,cs=wave(angle+1571),sn=wave(angle);
    *u=a+(cs*x-sn*y)/1000;*v=b+(sn*x+cs*y)/1000;
}
static int action_age(const Pack *p,int i){return p->swing&&p->who==i?14-p->swing:-1;}
static int guarding(const Pack *p,int i){
    int t=action_age(p,i);
    return t>=2&&t<=11&&p->move==3&&!p->hit[i];
}
static int swinging(const Pack *p,int i){
    int t=action_age(p,i);
    return t>=2&&t<=6&&p->move==1&&!p->hit[i];
}
static int falling(const Pack *p,int i){
    int t=action_age(p,i);
    return t>=8&&t<=10&&p->move==2&&!p->hit[i];
}
static int species_scale(const Critter *b,const ContactSpec *s){
    return s->scale*(941000+118*b->variant)/1000000;
}
static int guardian_scale(int i){
    int growth=low(12,garden_get(80+8*i)+garden_get(81+8*i));
    int age=low(1000,g.residents[i].morph[1]+55*growth);
    return (i?904:1000)*(928+age*24/100)/1000;
}
static int lift(const Critter *b,int kind,int model){
    int moving=low(1000,span(b->vx,b->vz)*14);
    int h=model==13?186+moving*156/1000:
        model==6||model==17?moving*37/1000:model==10?moving*198/1000:model==2?moving*127/1000:0;
    if(b->phase!=STRIKE)return h;
    int t=b->age;
    if(kind==POUNCE)h+=920*wave(3142*t/14)/1000;
    if(kind==SKY_DIVE&&t<12)h+=1860*4*t*(12-t)/144;
    if(kind==BURROW){
        if(t<12)h-=t==1?435:t?870:0;
        else h+=520*wave(3142*(t-12)/4)/1000-(t==12?435:0);
    }
    if(kind==WHEEL)h+=113*wave(3142*t/12)/1000;
    return h;
}
static void orient(Pack *p){
    for(int i=0;i<p->count+2;i++){
        Touch *t=p->touch+i;
        if(i<2){
            const Walker *a=g.walk.agent+i;
            int age=action_age(p,i);
            if(age>=0||(p->order&&p->who==i)){
                const Critter *b=p->b+p->aim;
                face(t,b->x-a->x,b->z-a->z,age<0);
            }else if(!p->hit[i]||(!t->v[0]&&!t->v[1]))face(t,a->vx,a->vz,1);
            t->v[LIFT_Y]=age>=0&&age<=9&&p->move==2?768*wave(3142*age/9)/1000:0;
            continue;
        }
        Critter *b=p->b+i-2;
        const WildCard *c=card(b->id);
        int k=c->attack;
        if(b->phase==STRIKE&&k==WHEEL){
            int x=b->dx,z=b->dz;turn(&z,&x,0,0,b->age*12568/12);face(t,x,z,0);
        }else if(b->phase==STRIKE&&(k==RUSH||k==RAM||k==ROLL||k==SKY_DIVE||k==POUNCE||k==FEINT))
            face(t,b->dx,b->dz,0);
        else if(b->phase==WIND||b->phase==EAT||b->phase==TEND||b->phase==DIG)
            face(t,b->ax-b->x,b->az-b->z,b->age<3);
        else if(b->phase==RUN||b->phase==FLEE)face(t,b->vx,b->vz,1);
        else if(!t->v[0]&&!t->v[1])face(t,-b->x,7600-b->z,0);
        int y=lift(b,k,contact_specs[c-wild_cards].body);
        if((b->phase==HURT||b->phase==RECOVER)&&t->v[LIFT_Y]>y+210)y=t->v[LIFT_Y]-210;
        t->v[LIFT_Y]=y;
    }
}
static void put_lobe(Hull *h,const Touch *t,int s,int x,int y,int z,int r,int link){
    int c=t->v[FACE_Z],d=t->v[FACE_X];
    if(!c&&!d)c=1000;
    int u=((x*c+z*d)/1000)*s/1000,v=((z*c-x*d)/1000)*s/1000;
    int radius=high(1,r*s/1000);
    h->v[h->n++]=(Lobe){u,y*s/1000+t->v[LIFT_Y],v,radius,link};
    h->range=high(h->range,abs_i(u)+abs_i(v)+radius);
}
// Follow the same parent pivots as skin.js and pose.js, without render-time
// breathing, blinks or decorative quill flicks changing the outcome.
static void animal_hull(Hull *h,const Critter *b,Touch *t,int adjust,int release){
    if(submerged(b))return;
    const WildCard *c=card(b->id);
    const ContactSpec *s=contact_specs+(c-wild_cards);
    const ContactRig *rig=contact_rigs+s->rig;
    int scale=species_scale(b,s),kind=c->attack,model=s->body;
    int hip=rig->hip,l=rig->length;
    int phase=b->phase,age=b->age,blend=1000;
    if(release&&(phase==HURT||phase==RECOVER)&&age<5){
        blend=1000-age*200;phase=release/100;age=release%100;
    }
    int prep=phase==WIND?low(1000,blend*age/c->wind):0;
    int p=phase==STRIKE?low(1000,1000*age/duration[kind]):0;
    int stroke=phase==STRIKE?wave(251+2891*p/1000)*blend/1000:0;
    int chew=phase==EAT||phase==DIG?low(1000,250*low(age,4)):0;
    int cover=b->intent==INTERCEPT?(phase==TEND?1000:phase==RUN?410:0):0;
    int lowback=model==5||model==9||model==14||model==16||model==18;
    int flex=kind==STOMP||kind==SHRIEK||kind==QUAKE?0:prep+390*cover/1000;
    int fold=kind==ROLL?clip(low(p,1000-p)*1000/180,0,1000):0;
    int curl=(int)((long long)fold*fold*(3000-2*fold)/1000000)*blend/1000;
    int roll=12568*p/1000;
    if(blend<1000)roll=((roll+3142)%6284-3142)*blend/1000;
    int lower=kind==RAM?prep+930*stroke/1000:0;
    int lash=kind==HOOK?stroke:0,blast=kind==SHRIEK?stroke:0;
    int gust=kind==BUFFET?stroke:0,fan=kind==FAN?stroke:0,howl=kind==HOWL?stroke:0;
    int feint=kind==FEINT?wave(p*6284/1000)*(b->variant%2?1:-1):0;
    int drill=kind==BURROW&&phase==STRIKE&&age<=12?500:0;
    int cast=kind==SNARE?stroke:0,spin=kind==WHEEL?stroke:0;
    int recoil=kind==SPIT||kind==FAN||kind==RICOCHET?stroke:0;
    int pulse=wave(6284*p/1000);
    int quake=kind==QUAKE?prep+850*pulse*pulse/1000000:0;
    int rear=kind==STOMP?prep:kind==QUAKE?530*quake/1000:kind==RALLY?560*stroke/1000:310*howl/1000;
    int nod=chew*(lowback?16:model==6||model==17?873:model==2||model==10||model==13?994:
                  model==4?860:model==12?126:model==1||model==19?165:490)/1000+(phase==TEND?160:0);
    int pitch=(260*drill-210*spin-213*howl+133*flex+190*chew+180*stroke-480*rear-340*blast-250*recoil+99*lower)/1000;
    if(kind==SKY_DIVE&&phase==STRIKE&&age<12)pitch+=570*4*age*(12-age)*(2*age-12)/1728;
    if(lowback)pitch=pitch*48/100;
    int bob=(-38*lower+115*rear-93*flex-61*chew)/1000;
    int forward=(79*gust+91*cast+69*stroke-69*flex+50*chew+(kind==SIPHON?129*stroke:0))/1000;
    int work=kind==STOMP?280*stroke:kind==SPIT?280*prep:81*stroke-383*howl-92*cast+117*quake;
    int neck=nod+(work-180*gust+(lowback?70:197)*lower+575*curl-570*blast-270*recoil)/1000;
    int skull=(-308*howl-340*pitch+180*flex-240*blast+420*lash+120*nod+358*curl)/1000;
    if(lowback)bob/=2;
    int jaw=53+(191*prep+656*blast+353*stroke+374*gust+389*cast+463*howl-480*curl)/1000;
    if(kind==SIPHON)jaw+=stroke*(510-clip((p-210)*970/330,0,970))/1000;
    h->weight=clip((rig->width+hip/5+rig->cheek/7)*scale/100,900,6500);
    int lowest=30000;
    for(int j=0;j<rig->count;j++){
        const ContactBall *q=rig->ball+j;
        int x=q->x,y=q->y,z=q->z,k=q->link;
        if(k>=2&&k<=5){
            if(k==3)turn(&y,&z,rig->eye-91,rig->head+76,high(16,jaw)*(model==16?38:100)/100);
            turn(&y,&z,rig->eye-106,rig->head-90,skull);
            turn(&z,&x,rig->head-90,0,(-520*lash-750*gust-411*feint+770*fan)/1000);
        }
        if(k>=1&&k<=5)turn(&y,&z,hip+51,l*38/100,neck);
        if(model!=19&&(k==18||k==19||k==20)){
            int droop=model==8?183:model==16||model==14?-198:model==12?11:-290;
            turn(&y,&z,hip+74,-l,droop+prep*570/1000-curl*59/100);
        }
        if(k>=21&&k<=24){
            int side=k%2?-1:1;
            if(model==15){
                if(k>=23)turn(&y,&z,hip+411,524,240-1390*stroke/1000);
                turn(&y,&z,hip+226,190,(428*stroke-382*prep)/1000);
            }else if(model!=13&&model!=18){
                turn(&z,&x,86,side*117,-side*490*low(1000,prep+stroke)/1000);
                turn(&x,&y,side*117,hip+141,side*(-422+663*low(1000,prep+stroke)/1000));
            }
        }
        if(k<6||k>=18){
            turn(&x,&y,0,hip,(190*spin+290*feint+190*cover)/1000);
            turn(&z,&x,0,0,(490*lash+410*gust+390*feint-340*fan)/1000);
            turn(&y,&z,hip,0,pitch);
            z+=forward;y+=bob;
        }else if(k>=10){
            int front=(k-10)%4>=2;
            z+=front?(106*rear-161*curl)/1000:153*curl/1000;
            y+=curl*hip*41/100000+(front?290*rear/1000:0);
        }
        if(curl)turn(&y,&z,hip+74,0,roll);
        lowest=low(lowest,y-q->r);
        put_lobe(h,t,scale,x,y,z,q->r,k);
    }
    if(curl&&adjust){
        int delta=-lowest*scale/1000-t->v[LIFT_Y];
        t->v[LIFT_Y]+=delta;
        for(int j=0;j<h->n;j++)h->v[j].y+=delta;
    }
}
// Smoothstep in thousandths. Use the same knots as paws() for wind-up,
// follow-through and the five ticks of a cancelled swing.
static int ease_arm(int t,int span_ticks){
    int u=clip(t*1000/span_ticks,0,1000);
    return (int)((long long)u*u*(3000-2*u)/1000000);
}
// Two residents, with the same growth and paw targets as the dual-quaternion
// rig. An open hand or guard is part of the body, never a wide protection zone.
static void resident_hull(Hull *h,int i,const Pack *p){
    const Walker *a=g.walk.agent+i;
    h->x=a->x;h->z=a->z;
    if(a->z<3600)return;
    Touch t=p->touch[i];
    t.v[LIFT_Y]+=clip(g.atlas.actor[i].y,0,7000);
    int s=guardian_scale(i),age=action_age(p,i),brace=guarding(p,i);
    int move=age<0?0:p->move,hold=1000;
    if(p->broken[i]){
        move=p->broken[i]/32;age=p->broken[i]%32;
        hold=ease_arm(5-t.v[CONTACT_AGE],5);
    }
    int open=move==3?ease_arm(age,2)*ease_arm(14-age,3)/1000:
             move==2?ease_arm(age-5,3)*ease_arm(14-age,4)/1000:
             move==1?ease_arm(age,2)*ease_arm(11-age,5)/1000:0;
    int extension=open*hold/1000;
    int shield=move==3?extension:0;
    int crouch=high(p->hit[i]?63:0,move==2?122*extension/1000:117*shield/1000);
    h->weight=brace?11500:(i?3200:3960);
    put_lobe(h,&t,s,0,596-crouch,-295,189,3);
    put_lobe(h,&t,s,0,611-crouch,-66,200,0);
    put_lobe(h,&t,s,0,639-crouch,188,199,1);
    put_lobe(h,&t,s,0,746-crouch,330,168,1);
    put_lobe(h,&t,s,0,910-crouch,486-85*shield/1000,208,2);
    put_lobe(h,&t,s,0,855-crouch,694-109*shield/1000,115,2);
    for(int j=0;j<2;j++){
        int sign=j?1:-1;
        put_lobe(h,&t,s,sign*105,375,-252,94,6+j);
        put_lobe(h,&t,s,sign*122,171,-264,88,6+j);
        put_lobe(h,&t,s,sign*122,78,-175,78,6+j);
        int x=sign*116,y=82,z=369;
        int pad=88;
        if(shield){x+=sign*49*shield/1000;y+=403*shield/1000;z+=396*shield/1000;pad+=20*shield/1000;}
        else if(move==1&&j==i){
            static const int side[]={-390,-220,0,220,390},reach[]={735,845,905,845,735};
            int knot=clip(age-2,0,4);
            x+=((i?-1:1)*side[knot]-x)*extension/1000;
            y+=378*extension/1000;z+=(reach[knot]-z)*extension/1000;pad+=32*extension/1000;
        }else if(move==2){x+=sign*56*extension/1000;y+=47*extension/1000;z+=308*extension/1000;}
        else if(move==4&&j==i){
            int offer=ease_arm(age-3,6)*ease_arm(14-age,5)/1000*hold/1000;
            x+=sign*18*offer/1000;y+=229*offer/1000;z+=400*offer/1000;
        }
        put_lobe(h,&t,s,x,y,z,pad,4+j);
        for(int n=1;n<=3;n++)
            put_lobe(h,&t,s,x+(sign*93-x)*n/4,y+(640-crouch-y)*n/4,z+(267-z)*n/4,
                     81+25*shield/1000,4+j);
    }
}
static void pose_hulls(Hull *dst,Pack *p,int adjust){
    for(int i=0;i<CONTACT_CAP;i++){
        Hull *h=dst+i;
        h->n=h->range=0;
        if(i<2)resident_hull(h,i,p);
        else if(i<2+p->count){
            const Critter *b=p->b+i-2;h->x=b->x;h->z=b->z;
            animal_hull(h,b,p->touch+i,adjust,p->release[i-2]);
        }else if(i>=HOST_SLOT){
            const Host *a=g.homes.live+i-HOST_SLOT;
            h->x=a->x;h->z=a->z;
            if(a->z<3450)continue;
            // The farm pathfinder owns the householder. Other bodies yield
            // to their planted legs, upper body and head.
            h->weight=100000;
            Touch straight={0};
            put_lobe(h,&straight,1000,0,945,0,247,2);
            put_lobe(h,&straight,1000,0,648,0,267,1);
            put_lobe(h,&straight,1000,0,353,0,193,3);
            put_lobe(h,&straight,1000,-110,123,0,120,6);
            put_lobe(h,&straight,1000,110,123,0,120,7);
        }
    }
}
// Captured before walk_tick, rebuilt from portable state on every step.
// No transient collider, previous pose or warm-start cache affects replay.
void wild_begin(void){
    Pack *p=&g.wild.pack;
    previous_slot=p->slot;
    if(p->slot)pose_hulls(before,p,0);
}
