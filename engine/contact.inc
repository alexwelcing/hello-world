// All participants are sampled at the same fixed motor boundary. A lobe
// retains its link across samples, so even a thin paw that crosses a horn
// between two drawings can be stopped at the first time of contact.
typedef struct {
    int a,b,la,lb,x,y,z,nx,nz,time;
} Meeting;
enum { NEVER=1025, STEP_END=1024 };
static int mix_mm(int a,int b,int t){return a+(b-a)*t/STEP_END;}
static Lobe world_ball(const Hull *h,int j){
    Lobe q=h->v[j];q.x+=h->x;q.z+=h->z;return q;
}
static Lobe past(int i,int j){
    return world_ball(before[i].n==after[i].n?before+i:after+i,j);
}
static int interval(int x,int v,int r){
    return (x>r&&x+v>r)||(x< -r&&x+v< -r);
}
// Relative motion along both chords, measured in mm. The quadratic only
// runs once the swept intervals of both shapes overlap on all three axes.
static void crossing(Meeting *m,int a,int b,Lobe u,Lobe v,Lobe s,Lobe e){
    int x=s.x-u.x,y=s.y-u.y,z=s.z-u.z;
    int dx=e.x-v.x-x,dy=e.y-v.y-y,dz=e.z-v.z-z;
    int r=u.r+s.r,dr=v.r+e.r-r,bound=high(r,r+dr);
    if(interval(x,dx,bound)||interval(y,dy,bound)||interval(z,dz,bound))return;
    double c=(double)x*x+(double)y*y+(double)z*z-r*r;
    int t=0;
    if(c>0){
        double q=(double)x*dx+(double)y*dy+(double)z*dz-r*dr;
        double d=(double)dx*dx+(double)dy*dy+(double)dz*dz-dr*dr;
        double disc=q*q-c*d;
        if(disc<0)return;
        double denom=sqrt(disc)-q;
        if(denom<c)return;
        t=(int)(STEP_END*c/denom+.5);
    }
    if(t>=m->time)return;
    int sx=x+dx*t/STEP_END,sy=y+dy*t/STEP_END,sz=z+dz*t/STEP_END;
    int len=root2(sx,sz),radius=mix_mm(u.r,v.r,t),total=r+dr*t/STEP_END;
    int nx=unit(sx,len),nz=unit(sz,len);
    if(len<5){
        nx=unit(-dx,root2(dx,dz));nz=unit(-dz,root2(dx,dz));
        if(!nx&&!nz)nx=a<b?1000:-1000;
    }
    *m=(Meeting){a,b,v.link,e.link,
        mix_mm(u.x,v.x,t)+sx*radius/total,
        mix_mm(u.y,v.y,t)+sy*radius/total,
        mix_mm(u.z,v.z,t)+sz*radius/total,nx,nz,t};
}
enum { ALL_PARTS, PAW, FEET, TEETH, FRONT, TRUNK };
static int selected(int mode,int link,int slot){
    if(mode==PAW)return link==4+slot;
    if(mode==FEET)return link>=4&&link<=7;
    if(mode==TEETH)return link==2||link==3;
    if(mode==FRONT)return link<4||(link>=8&&link<=17)||(link>=21&&link<=24);
    if(mode==TRUNK)return link<4;
    return 1;
}
static void sweep(Meeting *m,int a,int b,int mode){
    const Hull *u=after+a,*v=after+b;
    if(!u->n||!v->n)return;
    int radius=high(before[a].range,u->range)+high(before[b].range,v->range);
    int x=before[a].x-before[b].x,z=before[a].z-before[b].z;
    if(interval(x,u->x-v->x-x,radius)||interval(z,u->z-v->z-z,radius))return;
    for(int i=0;i<u->n;i++){
        if(!selected(mode,u->v[i].link,a))continue;
        Lobe start=past(a,i),end=world_ball(u,i);
        for(int j=0;j<v->n;j++){
            Lobe to=world_ball(v,j);
            crossing(m,a,b,start,end,past(b,j),to);
            if(!m->time)return;
        }
    }
}
static void note(Pack *p,Meeting m,int side,int event,int power){
    int i=side?m.b:m.a,other=side?m.a:m.b;
    if(i<0||i>=2+p->count)return;
    int16_t *v=p->touch[i].v;
    if(event==BRUSH&&v[REACTION]&&v[CONTACT_AGE]<(v[REACTION]==BRUSH?5:14))return;
    if(v[REACTION]>=MELEE_HIT&&!v[CONTACT_AGE]&&v[FORCE]>power)return;
    v[REACTION]=event;v[CONTACT_AGE]=0;v[FORCE]=clip(power,1,1000);
    v[NORMAL_X]=side?-m.nx:m.nx;v[NORMAL_Z]=side?-m.nz:m.nz;
    v[LOCAL_X]=m.x-after[i].x;v[LOCAL_Y]=m.y-v[LIFT_Y];v[LOCAL_Z]=m.z-after[i].z;
    v[LINK]=side?m.lb:m.la;v[PARTNER]=other;
    v[POINT_X]=m.x;v[POINT_Y]=m.y;v[POINT_Z]=m.z;
}
static void carry_impulse(Pack *p){
    for(int i=0;i<2+p->count;i++){
        int16_t *v=p->touch[i].v;
        if(i<2&&v[CONTACT_AGE]>=13)p->broken[i]=0;
        if(!v[REACTION])continue;
        if(++v[CONTACT_AGE]>=24){
            memset(v+REACTION,0,(TOUCH_WORDS-REACTION)*sizeof *v);continue;
        }
        int k=v[REACTION],age=v[CONTACT_AGE];
        if(i<2||age>6||(k!=CHECKED&&k!=INTERRUPTED&&k!=STUMBLE))continue;
        // A damped rebound, largest on the first free step. It is fed
        // back through the full solver so a third body can stop the recoil.
        int d=v[FORCE]*(7-age)*(7-age)/196;
        Critter *b=p->b+i-2;
        walk(b,-v[NORMAL_X]*d/1000,-v[NORMAL_Z]*d/1000);
    }
}
static int force_of(const Critter *b){
    return clip(230+card(b->id)->power*16+span(b->dx,b->dz)*3/5,300,1000);
}
static void receive(Pack *p,int i,Meeting hit,int event){
    Critter *b=p->b+i;
    int who=hit.b,power=force_of(b);
    if(who>=2||p->hit[who]||b->struck&(1<<who))return;
    int caught=guarding(p,who)&&(hit.lb==4||hit.lb==5);
    if(caught){
        b->struck|=1<<who;
        note(p,hit,1,GUARD_LOAD,power);
        if(event==MELEE_HIT){
            note(p,hit,0,CHECKED,power);
            hurt(b,32);
        }
        if(who!=b->target)help_contact(who,0x50000000+p->slot*8+i,1,help_motive(who)>0);
        show(p,EV_BRACED,i);
        return;
    }
    if(event==MELEE_HIT)note(p,hit,0,LANDED,power*3/4);
    note(p,hit,1,event,power);
    impact(p,i,who);
}
// A projectile can be caught between the shooter and the target. Once
// it has left the muzzle a successful guard does not stun the distant owner.
static int shot_contact(Pack *p,int i,int x,int y,int z,int u,int v,int w){
    Lobe a={x,y,z,106,0},b={u,v,w,106,0};
    Meeting hit={.time=NEVER};
    for(int j=0;j<CONTACT_CAP;j++){
        if(j==i+2)continue;
        const Hull *h=after+j;
        if(!h->n)continue;
        for(int n=0;n<h->n;n++)crossing(&hit,i+2,j,a,b,past(j,n),world_ball(h,n));
    }
    if(hit.time==NEVER)return 0;
    if(hit.b<2)receive(p,i,hit,SEED_HIT);
    else if(hit.b<HOST_SLOT)note(p,hit,1,BRUSH,211);
    return 1;
}
static void swing_contact(Pack *p){
    int who=p->who;
    int slam=falling(p,who);
    if(!slam&&!swinging(p,who))return;
    int16_t *v=p->touch[who].v;
    if(v[REACTION]==SWEEP_HIT&&v[CONTACT_AGE]<7)return;
    Meeting m={.time=NEVER};
    for(int slot=2;slot<CONTACT_CAP;slot++){
        if(slot<HOST_SLOT&&slot>=p->count+2)continue;
        sweep(&m,who,slot,slam?FEET:PAW);
    }
    if(m.time==NEVER)return;
    if(m.b>=HOST_SLOT||(!slam&&m.b!=p->aim+2)||
       (m.b==guest(&g.wild)+2&&m.b!=p->aim+2)){
        note(p,m,0,PARRIED,410);note(p,m,1,BRUSH,291);
        break_gesture(p,who);show(p,EV_SHOO,p->aim);return;
    }
    int i=m.b-2;
    Critter *b=p->b+i;
    if(b->phase==HURT)return;
    if(!slam&&b->phase==STRIKE&&card(b->id)->attack==ROLL){
        note(p,m,0,PARRIED,820);note(p,m,1,LANDED,440);
        break_gesture(p,who);p->hit[who]=10;p->pushx[who]=-m.nx/2;p->pushz[who]=-m.nz/2;
        b->struck|=1<<who;show(p,EV_SHOO,i);return;
    }
    int power=slam?935:b->phase==WIND?830:666;
    note(p,m,0,SWEEP_HIT,power);note(p,m,1,INTERRUPTED,power);
    scare(p,i,who,slam?44:62);practice_reward(who,slam?3:2,1);
}
static void intervene(Pack *p,int i){
    Critter *b=p->b+i;
    if(b->intent!=INTERCEPT||b->phase!=RUN||b->tired>=85)return;
    int d,k=aggressor(p,i,&d);
    if(k<0)return;
    Critter *foe=p->b+k;
    Meeting m={.time=NEVER};
    sweep(&m,i+2,k+2,FRONT);
    if(m.time==NEVER)return;
    b->target=foe->target;b->ax=foe->x;b->az=foe->z;
    b->tired=low(100,b->tired+18);b->trust=low(100,b->trust+2);
    foe->fear=low(100,foe->fear+12);foe->cool=high(foe->cool,54);foe->choose=0;
    note(p,m,0,INTERPOSE,490);note(p,m,1,INTERRUPTED,729);
    change(foe,HURT);change(b,TEND);assist(p,i,EV_COVER);
}
static void melee(Pack *p,int i,int kind){
    Critter *b=p->b+i;
    if((kind==FEINT&&b->age<=5)||(kind==SIPHON&&(b->age<3||b->age>5))||
       (kind==BURROW&&b->age<12)||!b->age)return;
    int mode=kind==SIPHON?TEETH:kind==WHEEL||kind==ROLL||kind==SKY_DIVE||kind==POUNCE?ALL_PARTS:FRONT;
    Meeting m={.time=NEVER};
    for(int j=0;j<CONTACT_CAP;j++){
        if(j==i+2||!after[j].n)continue;
        // A glancing blow can still reach the other resident while the
        // first is reeling. Both bodies remain solid in project_pack.
        if(j<2&&(kind==WHEEL||kind==ROLL)&&(p->hit[j]||(b->struck&(1<<j))))continue;
        sweep(&m,i+2,j,mode);
    }
    if(m.time==NEVER)return;
    if(m.b<2)receive(p,i,m,MELEE_HIT);
    else{
        int power=force_of(b);
        note(p,m,0,STUMBLE,power);note(p,m,1,BRUSH,power/2);
        b->cool=high(48,b->cool);change(b,HURT);
        show(p,EV_STUMBLE,i);return;
    }
    // End the driving step on contact. Spinning and rolling bodies may
    // glance into another target but cannot apply the same blow twice.
    if(b->phase==STRIKE&&kind!=WHEEL&&kind!=ROLL)change(b,RECOVER);
}
// Ground, air and rope attacks have their own visible advancing surfaces.
// Sample the same annulus or the same 12-segment throw the renderer uses.
static void wavefront(Pack *p,int i,int kind){
    Critter *b=p->b+i;
    const WildCard *c=card(b->id);
    if(!b->age)return;
    const Hull *h=after+2+i;
    if(kind==SNARE){
        if(b->age!=5)return;
        const ContactSpec *s=contact_specs+(c-wild_cards);
        int y=(contact_rigs[s->rig].eye-71)*species_scale(b,s)/1000+p->touch[i+2].v[LIFT_Y];
        Lobe from={h->x,y,h->z,17,0};
        for(int j=1;j<=12;j++){
            Lobe end={mix_mm(h->x,b->ax,j*1024/12),y+(226-y)*j/12+360*wave(j*3142/12)/1000,
                      mix_mm(h->z,b->az,j*1024/12),17,0};
            Meeting m={.time=NEVER};
            for(int slot=0;slot<CONTACT_CAP;slot++)if(slot!=i+2){
                const Hull *target=after+slot;
                for(int k=0;k<target->n;k++){
                    Lobe q=world_ball(target,k);
                    crossing(&m,i+2,slot,from,end,q,q);
                }
            }
            if(m.time<NEVER){
                if(m.b<2)receive(p,i,m,SEED_HIT);
                return;
            }
            from=end;
        }
        return;
    }
    int period=kind==QUAKE?8:duration[kind];
    int step=(b->age-1)%period;
    int inner=c->reach*step/period,outer=c->reach*(step+1)/period;
    for(int j=0;j<2;j++){
        int closest=99999;
        Meeting m={.time=NEVER};
        for(int k=0;k<after[j].n;k++){
            Lobe q=world_ball(after+j,k);
            if((kind==QUAKE||kind==STOMP)&&q.y-q.r>155)continue;
            if(q.y-q.r>1550)continue;
            int x=q.x-h->x,z=q.z-h->z,d=root2(x,z);
            if(d+q.r<inner||d-q.r>outer||d-q.r>=closest)continue;
            if(kind==BUFFET&&!cone(b,x,z,c->reach+q.r))continue;
            closest=d-q.r;
            int nx=unit(x,d),nz=unit(z,d);
            m=(Meeting){i+2,j,0,q.link,q.x-nx*q.r/1000,q.y,q.z-nz*q.r/1000,nx,nz,0};
        }
        if(m.time<NEVER)receive(p,i,m,WAVE_HIT);
    }
}
// Find the deepest intersecting pair of slices. For bodies planted on the
// ground the separating direction is horizontal. The circular section at
// this height, not the radius at the widest point, defines the constraint.
static int penetration(const Hull *a,const Hull *b,Meeting *m){
    int bound=a->range+b->range;
    if(!within(a->x-b->x,a->z-b->z,bound))return 0;
    int best=0;
    for(int i=0;i<a->n;i++){
        const Lobe *u=a->v+i;
        int cx=a->x+u->x-b->x,cz=a->z+u->z-b->z;
        if(abs_i(cx)>b->range+u->r||abs_i(cz)>b->range+u->r)continue;
        for(int j=0;j<b->n;j++){
            const Lobe *v=b->v+j;
            int r=u->r+v->r,dx=v->x-cx,dz=v->z-cz;
            if(abs_i(dx)>=r||abs_i(dz)>=r)continue;
            int dy=v->y-u->y,d2=dx*dx+dz*dz,rr=r*r-dy*dy;
            if(rr<=d2)continue;
            int d=(int)sqrt((double)d2),amount=(int)sqrt((double)rr)-d;
            if(amount<=best)continue;
            best=amount;
            int nx=unit(dx,d),nz=unit(dz,d);
            int x=b->x-a->x,z=b->z-a->z;
            if(d<8||nx*x+nz*z<0){
                int mag=root2(x,z);
                nx=mag?unit(x,mag):1000;nz=unit(z,mag);
            }
            m->la=u->link;m->lb=v->link;m->nx=nx;m->nz=nz;
            m->x=a->x+u->x+dx*u->r/r;m->y=u->y+dy*u->r/r;m->z=a->z+u->z+dz*u->r/r;
        }
    }
    return best;
}
static int move_to(int i,int u,int v){
    Hull *h=body+i;
    if(i>=HOST_SLOT)return 0;
    if(abs_i(u)>2860&&v>7230&&v<8970)u=u<0?-2860:2860;
    if(i<2){
        // Leave door traversal to walk.c. Respect the same clearances as
        // the route planner, even when sliding sideways along a pantry.
        const Walker *home=g.walk.agent+i;
        if(home->z<=4200||v<=4200||v>11000||abs_i(u)>3875)return 0;
        if(!within(u-home->x,v-home->z,475))return 0;
        const Hull *peer=body+(1-i);
        if(within(u-peer->x,v-peer->z,930))return 0;
        for(int j=HOST_SLOT;j<CONTACT_CAP;j++)if(within(u-body[j].x,v-body[j].z,755))return 0;
    }else{
        u=clip(u,-3950,3950);v=clip(v,4510,10790);
    }
    if(u==h->x&&v==h->z)return 0;
    h->x=u;h->z=v;
    return 1;
}
static int shift(int i,int x,int z){
    return move_to(i,body[i].x+x,body[i].z+z);
}
static int overlap_cost(int i,int limit){
    int score=0;
    Meeting m={0};
    for(int j=0;j<CONTACT_CAP;j++)if(i!=j&&body[j].n){
        int d=penetration(body+i,body+j,&m);
        score+=d*d;
        if(score>=limit)break;
    }
    return score;
}
// If two normals oppose at a gate, a push along either can be impossible.
// Minimize the residual over short lateral steps. Score the whole crowd,
// not only the pinned pair. Only run for unresolved contact islands.
static void slide(int i,int depth){
    if(i>=HOST_SLOT)return;
    Hull *h=body+i;
    int x=h->x,z=h->z,score=overlap_cost(i,10000000),u=x,v=z;
    if(score<16)return;
    for(int r=low(200,depth+5);r<=480;r=r>=480?481:low(480,high(r+24,r*3/2))){
        int best=2147483647;
        for(int k=0;k<24;k++){
            int dx=r*wave(k*6284/24)/1000,dz=r*wave(1571+k*6284/24)/1000;
            h->x=x;h->z=z;
            if(!move_to(i,x+dx,z+dz))continue;
            int residual=overlap_cost(i,score+1);
            int distance=(h->x-x)*(h->x-x)+(h->z-z)*(h->z-z);
            if(residual<score||(residual==score&&distance<best&&score<=4)){
                score=residual;u=h->x;v=h->z;best=distance;
            }
        }
        if(score<=4)break;
    }
    h->x=u;h->z=v;
}
// If the pantry blocks translation, try folding the shoulder away from the
// obstructing neighbour. Rotate the actual rig and its saved heading together.
// A committed attack keeps its direction even in a crush.
static void yield_shoulder(Pack *p,int i){
    if(i<2||i>=2+p->count)return;
    Critter *b=p->b+i-2;
    if(b->phase==STRIKE||b->phase==WIND)return;
    int score=overlap_cost(i,10000000);
    if(score<=16)return;
    Hull original=body[i],chosen=original;
    Touch *t=p->touch+i,rest=*t,best=rest;
    for(int a=1;a<=6&&score>4;a++){
        for(int side=-1;side<=1;side+=2){
            int x=rest.v[0],z=rest.v[1];
            turn(&z,&x,0,0,a*side*84);
            *t=rest;face(t,x,z,0);
            Hull *h=body+i;*h=original;h->n=h->range=0;
            animal_hull(h,b,t,0,p->release[i-2]);
            // A long horn can be trapped when a translation or rotation
            // alone cannot fit. Try a combined side-step on that heading.
            int cost=overlap_cost(i,score+1);
            if(cost>16&&score>36&&a%2==0){
                slide(i,low(110,(int)sqrt(score)));
                cost=overlap_cost(i,score+1);
            }
            if(cost<score){score=cost;chosen=*h;best=*t;}
        }
    }
    body[i]=chosen;*t=best;
}
static int separate(Pack *p,int a,int b,int effects){
    Hull *u=body+a,*v=body+b;
    Meeting m={.a=a,.b=b};
    int depth=penetration(u,v,&m);
    if(depth<=2)return 0;
    if(effects&&depth>=27){
        int power=clip(depth*2,65,310);
        note(p,m,0,BRUSH,power);note(p,m,1,BRUSH,power);
    }
    int length=low(240,depth+2);
    int aMove=b>=HOST_SLOT?length:length*v->weight/(u->weight+v->weight);
    int bMove=length-aMove;
    if(!shift(a,-aMove*m.nx/1000,-aMove*m.nz/1000))bMove=length;
    if(bMove&&!shift(b,bMove*m.nx/1000,bMove*m.nz/1000)&&bMove!=length)
        shift(a,-bMove*m.nx/1000,-bMove*m.nz/1000);
    return depth;
}
// A pinned shoulder can have no free step on its own. Transfer a small
// correction down the line of neighbours. Each trial either clears every
// displaced body or returns all of them to their original positions.
static int pass_load(int i,int dx,int dz,int fixed){
    if(i>=HOST_SLOT||(fixed&(1<<i))||!shift(i,dx,dz))return 0;
    fixed|=1<<i;
    for(int j=0;j<CONTACT_CAP;j++)if(j!=i&&body[j].n){
        Meeting m={0};
        int d=penetration(body+i,body+j,&m);
        if(d<=3)continue;
        if(d>165||!pass_load(j,(d+3)*m.nx/1000,(d+3)*m.nz/1000,fixed))return 0;
    }
    return overlap_cost(i,10)<=9;
}
static void unpin(int i,int j){
    Meeting m={0};
    int d=penetration(body+i,body+j,&m);
    if(d<=3||d>165)return;
    int x[HOST_SLOT],z[HOST_SLOT];
    for(int k=0;k<HOST_SLOT;k++){x[k]=body[k].x;z[k]=body[k].z;}
    for(int a=0;a<5;a++){
        int dx=d+3,dz=0;
        if(a)dz=(a%2?1:-1)*(a<3?dx/2:dx);
        int u=(dx*m.nx-dz*m.nz)/1000,v=(dx*m.nz+dz*m.nx)/1000;
        for(int first=0;first<2;first++){
            int left=(body[i].weight<=body[j].weight)^first;
            if(left?pass_load(i,-u,-v,1<<j):pass_load(j,u,v,1<<i))return;
            for(int k=0;k<HOST_SLOT;k++){body[k].x=x[k];body[k].z=z[k];}
        }
    }
}
static void project_pack(Pack *p){
    // Adaptive substeps follow both translation and limb rotation. Preserve
    // positional corrections between slices, then pass motion to neighbours.
    int slices=1;
    for(int i=0;i<CONTACT_CAP;i++){
        Hull *u=before+i,*v=after+i;
        if(!v->n||u->n!=v->n)*u=*v;
        body[i]=*u;
        int d=span(u->x-v->x,u->z-v->z);
        if(i>=2&&i<2+p->count&&p->b[i-2].phase==STRIKE)d=high(340,d);
        slices=high(slices,low(5,1+d/160));
    }
    for(int t=1;t<=slices;t++){
        for(int i=0;i<CONTACT_CAP;i++){
            const Hull *u=before+i,*v=after+i;
            Hull *w=body+i;
            if(!v->n)continue;
            w->x+=(v->x-u->x)*t/slices-(v->x-u->x)*(t-1)/slices;
            w->z+=(v->z-u->z)*t/slices-(v->z-u->z)*(t-1)/slices;
            w->weight=v->weight;w->range=high(u->range,v->range);
            if(t==slices)memcpy(w->v,v->v,v->n*sizeof *v->v);
            else for(int k=0;k<w->n;k++){
                const Lobe *a=u->v+k,*b=v->v+k;
                w->v[k]=(Lobe){a->x+(b->x-a->x)*t/slices,a->y+(b->y-a->y)*t/slices,
                    a->z+(b->z-a->z)*t/slices,a->r+(b->r-a->r)*t/slices,b->link};
            }
        }
        if(t==slices)for(int i=0;i<p->count+2;i++){
            Hull *h=body+i;
            if(!h->n)continue;
            int u=h->x,v=h->z;
            // Remaining translation after an earlier projection can carry
            // an already-corrected body back outside the legal yard.
            h->x=after[i].x;h->z=after[i].z;
            move_to(i,u,v);
        }
        int remaining=0;
        for(int pass=0;pass<(t==slices?7:2);pass++){
            int worst=0;
            for(int i=0;i<p->count+2;i++)if(body[i].n)
                for(int j=i+1;j<CONTACT_CAP;j++)if(body[j].n)
                    worst=high(worst,separate(p,i,j,!pass&&t==slices));
            remaining=worst;
            if(worst<=3)break;
        }
        if(t==slices&&remaining>3){
            for(int i=0;i<p->count+2;i++)if(body[i].n){
                for(int j=i+1;j<CONTACT_CAP;j++)if(body[j].n){
                    Meeting m={0};
                    int d=penetration(body+i,body+j,&m);
                    if(d<=3)continue;
                    int first=body[i].weight<=body[j].weight?i:j;
                    slide(first,d);
                    d=penetration(body+i,body+j,&m);
                    if(d>3)slide(first==i?j:i,d);
                    if(penetration(body+i,body+j,&m)>4){
                        yield_shoulder(p,i);yield_shoulder(p,j);
                    }
                }
            }
            for(int i=0;i<p->count+2;i++)if(body[i].n)
                for(int j=i+1;j<CONTACT_CAP;j++)if(body[j].n)unpin(i,j);
        }
    }
    for(int i=0;i<p->count+2;i++){
        const Hull *h=body+i;
        if(!h->n)continue;
        if(i<2){
            Walker *w=g.walk.agent+i;
            if(!within(h->x-body[1-i].x,h->z-body[1-i].z,929)){
                w->x=h->x;w->z=h->z;
            }
        }else{
            Critter *b=p->b+i-2;
            b->x=h->x;b->z=h->z;
            if(b->phase==RUN||b->phase==FLEE){
                b->vx=clip(h->x-before[i].x,-315,315);
                b->vz=clip(h->z-before[i].z,-315,315);
            }
        }
    }
}
static void solve_contacts(Pack *p){
    // Keep the outgoing pose through recovery. The render sample at a
    // block or interruption must still show the hand or horn that landed.
    for(int i=0;i<p->count;i++){
        const Critter *b=p->b+i;
        if(b->phase==WIND||b->phase==STRIKE)p->release[i]=100*b->phase+b->age;
        else if((b->phase!=RECOVER&&b->phase!=HURT)||b->age>=5)p->release[i]=0;
    }
    orient(p);pose_hulls(after,p,1);
    if(previous_slot!=p->slot)memcpy(before,after,sizeof before);
    swing_contact(p);
    for(int i=0;i<p->count;i++)intervene(p,i);
    for(int i=0;i<p->count;i++){
        Critter *b=p->b+i;
        if(b->phase==STRIKE&&b->age==0)continue;
        if(b->life)missile(p,i);
        if(b->fan)scatter_shot(p,i);
        if(b->phase!=STRIKE)continue;
        int kind=card(b->id)->attack;
        if(kind==STOMP||kind==QUAKE||kind==SHRIEK||kind==BUFFET||kind==HOWL||kind==SNARE)
            wavefront(p,i,kind);
        else if(kind!=SPIT&&kind!=RICOCHET&&kind!=FAN&&kind!=RALLY)melee(p,i,kind);
        if(b->phase==STRIKE&&b->age>=duration[kind])change(b,RECOVER);
    }
    project_pack(p);
}
