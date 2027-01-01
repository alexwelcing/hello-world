// The physical survey underlying landform.js, lines.js and settlement.js.
// Never call the JS renderer from a motor step. Angles and terrain samples
// are evaluated only during planning. All route nodes are quantized to mm.
#include "survey.h"
#include <math.h>
#include <stddef.h>

static uint32_t hash(int x,int y,int key) {
    uint32_t v=x*0x1f123bb5u ^ y*0x5f356495u ^ key*0x9e3779b1u;
    v=(v^(v>>16))*0x7feb352du;
    v=(v^(v>>15))*0x846ca68bu;
    return v^(v>>16);
}
typedef struct { uint32_t key; int index; } Stream;
static double draw(Stream *s) {return hash(s->index++,(int)s->key,167)/4294967296.;}
static double ease(double t) {return t*t*(3-2*t);}
static double ramp(double a,double b,double x) {
    double t=(x-a)/(b-a);
    return t<0 ? 0 : t>1 ? 1 : ease(t);
}
static double noise(double x,double z,int key) {
    int i=(int)floor(x), j=(int)floor(z);
    double u=ease(x-i),v=ease(z-j);
    return ((hash(i,j,key)*(1-u)+hash(i+1,j,key)*u)*(1-v)+
        (hash(i,j+1,key)*(1-u)+hash(i+1,j+1,key)*u)*v)/2147483648.-1;
}
double road_x(int net,int side,double z) {
    int id=net*2+(side>0);
    return net*228.+side*(67+9*noise(z/128,id,493)+3*noise(z/64,id,659));
}
double bank_x(int net,double z,double *width) {
    uint32_t k=42u+(uint32_t)net*257u;
    double u=net ? 1 : ramp(1.55,15,fabs(z));
    double bend=32*noise(.009*z,3,k)+11*noise(.033*z,7,k)+1.9*noise(.116*z,11,k);
    double lock=net ? 0 : 1-ramp(14,39,fabs(z));
    double c=net*228.+(1-lock)*bend+lock*(u*3.25*sin(z*.41)+.064*sin(2.42*z));
    *width=.657+.04*cos(4.1*z)+u*(1.12+.88*noise(.072*z,9,k))*(1-.72*lock);
    if (!net && z> -46 && z< -6) {
        double t=ramp(-46,-28,z)*(1-ramp(-10,-6,z));
        c+=(-5.1-5.7*ramp(22,29,-z)+9.8*ramp(-17.65,-10.85,z)-c)*t;
        *width+=(1.02-*width)*t;
    }
    return c;
}
static double exposure(double x,double z) {
    return ramp(-.36,.6,noise(x*.004,z*.006,443)+.37*noise(x*.014,z*.013,473));
}
static int district(double x) {return (int)floor(x/228+.5);}
static double dry(double x,double z) {
    double width,c=bank_x(district(x),z,&width);
    return fabs(x-c)-width;
}
double terrain(double x,double z) {
    double d=dry(x,z),home=ramp(2.4,15,fmax(fabs(x),fabs(z)));
    double hills=ramp(24,95,fabs(x)+fabs(z));
    double s=noise(.016*x,.017*z,44),g=noise(.055*x,.062*z,46);
    double top=1.12+s*.95+.41*g+hills*(4.7+3.9*noise(.006*x,.008*z,49)+s*2.9);
    double rough=.039*noise(x*1.7,z*1.6,47)+.089*noise(.33*x,.34*z,57);
    double cut=hills*exposure(x,z);
    double strike=noise(x*.044,z*.018,179)+.28*noise(x*.094,z*.083,103);
    double lip=ramp(-.15,.26,strike)*3.6+1.48*strike;
    double terrace=fmax(.075,top*(1-.36*hills+.42*cut)+cut*lip);
    double width=8.8+hills*(10-7*cut+4*g);
    double wash=.15+ramp(.5,width,d)*(.24+home*terrace),b=ramp(-.14,.38,d);
    return b*(wash+rough*(.41+.68*home)+.027*sin(x*4+1.2*z))-(1-b)*.074;
}
// Graded pads are protected from erosion within r=8.56, including the
// probe beyond the bottom tread. No catchment cache is needed here.
static int buildable(double x,double z,double yaw,double scale) {
    double c=cos(yaw)*scale,s=sin(yaw)*scale,high=-1e6,low=1e6;
    const double v[3]={-3.86,.48,4.05};
    for (int i=-1;i<=1;i++) for (int j=0;j<3;j++) {
        double u=i*4.26,h=terrain(x+c*u+s*v[j],z-s*u+c*v[j]);
        if (h>high) high=h;
        if (h<low) low=h;
    }
    return high-low<1.89*scale && high-terrain(x+s*7.54,z+c*7.54)<1.28*scale;
}
static double lane(double x,double z) {
    int n=district(x),side=x<n*228. ? -1:1;
    double d=fabs(x-road_x(n,side,z));
    return fmin(d,fabs(x-road_x(fabs(x-n*228.)<12?n:n+side,-side,z)));
}
int survey(int i,int j,Lot *house,Mark mark) {
    double X=32.*i,Z=32.*j;
    if (i>=-1 && i<=1 && j>=-1 && j<=0) {
        if (mark) mark(X,Z,0,32,32);
        return 0;
    }
    Stream rng={hash(i,j,134),0};
    double x=X+14*draw(&rng)-7,z=Z+14*draw(&rng)-7;
    double yaw=(draw(&rng)-.5)*1.17;
    if (draw(&rng)<.5) yaw+=3.141592653589793;
    double d=dry(x,z),e=exposure(x,z),road=lane(x,z);
    int occupied=0,is_house=0;
    if (d>12 && road>14 && draw(&rng)<.19-.16*e) {
        int barn=draw(&rng)<.46;
        double size=.76+.36*draw(&rng);
        int mill=draw(&rng)<.58;
        double pump=mill ? .71+.4*draw(&rng) : 0;
        int cart=draw(&rng)<.75;
        occupied=barn || buildable(x,z,yaw,size);
        if (occupied) {
            is_house=!barn;
            if (house && is_house) *house=(Lot){x,z,yaw,size};
            if (mark) {
                mark(x,z,yaw,(barn?8.2:8.6)*size,(barn?10:8)*size);
                if (mill) mark(x+8,z-4,yaw,2.5*pump,2.5*pump);
                mark(x,z+(!barn && cos(yaw)>0?-7:7),yaw*.07,12.36,.23);
                if (cart) mark(x-6,z+5,yaw+.48,1.76,2.992);
            }
        }
    } else if (road>12 && draw(&rng)<.19) {
        occupied=1;
        if (mark) mark(x,z,yaw,16.2,.30);
    }
    if (!mark) return is_house;
    int trees=d<9 ? (int)(draw(&rng)*6) : (draw(&rng)<.65-e*.47);
    for (int n=0;n<trees;n++) {
        double a=X+draw(&rng)*25-12.5,b=Z+draw(&rng)*25-12.5;
        if (lane(a,b)>5 && dry(a,b)>1 && (!occupied || hypot(a-x,b-z)>(is_house?14:7))) {
            double angle=draw(&rng)*6.28,scale=.49+draw(&rng)*.73;
            mark(a,b,angle,.8*scale,.8*scale);
            occupied=1;
        }
    }
    return is_house;
}

static void box(int b[4],double x,double z,double width,double depth) {
    b[0]=(int)floor(x*1000+.5); b[1]=(int)floor(z*1000+.5);
    b[2]=(int)floor(width*1000+.5); b[3]=(int)floor(depth*1000+.5);
}
// Same stream and draw order as buildings/plan.js. The first two bars
// are openings, the others are footprints. Checked against JS by tests.
void plan_rooms(int i,int j,int bars[10][4]) {
    Stream rng={hash(i,j,4173),0};
    for (int n=0;n<10;n++) for(int k=0;k<4;k++) bars[n][k]=0;
    int count=1+(draw(&rng)>.57),first=draw(&rng)<.5?-1:1,k=2;
    double left=-4.24,right=4.24;
    for (int n=0;n<count;n++) {
        int side=n?-first:first;
        double x=side*(1.65+.48*draw(&rng)),z=-2.3-1.33*draw(&rng),width=1.18+.18*draw(&rng);
        if (side<0) left=x; else right=x;
        double center=(x+side*4.24)*.5,w=fabs(x-side*4.24);
        box(bars[side>0],x,z,.125,width);
        draw(&rng);
        box(bars[k++],center,-5.34,w-.39,1.02);
        box(bars[k++],center,-.39,w-.48,.55);
        if (draw(&rng)<.62) box(bars[k++],side*3.81,-1.22,.6,.58);
    }
    double back=draw(&rng)<.5?right-.69:left+.69;
    box(bars[k++],back,-5.41,.86,.84);
    box(bars[k++],(left+right)*.5,-4.97,fmin(1.82,right-left-2.42),.92);
    for(int side=-1;side<=1;side+=2) if ((side<0?left:right)==side*4.24) {
        box(bars[k++],side*3.84,-3.11,.62,1.55);
        box(bars[k++],side*3.4,-4.39,.78,.64);
    }
}
