import * as T from 'three'
import {joinery,blend,IRON,WOOD,CLOTH,TAU} from './room-mesh.js'
import {stream} from '../plains/landform.js'

const iron=0x4b3c30,timber=0x69503b,cedar=0x927055,ash=0xac967b
const {PI,cos,sin}=Math
const left=-11.6,right=-4.6,back=-5.6,front=1.82

function piers(g){
  const {box,rnd}=g
  // Mortised piles run below the stream bed, with knee braces under
  // the outside stringers. A continuous curb keeps light out of seams.
  const cx=(left+right)/2,cz=(front+back)/2
  box(cx,-.107,cz,7,.086,7.42,0x3c3025)
  for(let i=0;i<=4;i++){
    const x=left+.158+i*1.671
    box(x,-.225,cz,.235,.218,7.49,timber)
    for(let j=0;j<=4;j++){
      const z=back+.167+j*1.772
      const c=blend(0x493524,timber,rnd())
      box(x,-1.37,z,.243,2.26,.241,c)
      if(!i||i===4)g.rod([x,-1.121,z],[x,-.294,z+(j===4?-.72:.72)],.105,c,WOOD,.103,4)
      if(!j||j===4){
        const d=i===4?-1:1
        box(x+d*.461,-.661,z,1.2,.147,.151,cedar,WOOD,d*.701)
        box(x,-.48,z,.253,.087,.255,iron,IRON)
      }
      if(i===0)box(cx,-.223,z,7,.217,.19,blend(timber,cedar,rnd()))
    }
  }
  box(-4.265,-.107,.91,.67,.102,1.82,timber)
  for(const z of [.12,1.69])box(-4.291,-.23,z,.94,.205,.133,timber)
}

// Stagger the joints over the stringers. Pairs of old square-cut nail
// heads darken the ends. One or two have bled rust down the board.
function boards(g){
  const {box,rnd,quad,tri}=g
  const row=(x1,x2,start,run,n)=>{
    const step=run/n
    for(let i=0;i<n;i++){
      const z=start+(i+.5)*step
      const edge=x1===left?[x1,left+1.829+(i%2)*1.671,
        ...(!(i%2)&&rnd()>.32?[right-1.829]:[]),x2]:[x1,x2]
      for(let k=0;k<edge.length-1;k++){
        const a=edge[k]+.003,b=edge[k+1]-.003
        const y=rnd(-.0025,0),hue=blend(0x806749,0xbda78b,rnd(.13,.94))
        box((a+b)/2,y-.034,z,b-a,.068,step-.006,hue)
        const scuff=blend(hue,0xdcbb8c,.49)
        const e=z+step*.5-.005
        quad([a,y+.001,e],[a,y+.001,e-.006],[b,y+.001,e-.005],[b,y+.001,e],scuff)
        for(const sign of [-1,1]){
          const x=sign===1?a+.059:b-.059
          for(const d of [-1,1]){
            const t=z+step*.245*d+rnd(-.01,.01),u=x+rnd(-.013,.013),f=y+.001
            quad([u-.01,f,t-.009],[u-.009,f,t+.009],[u+.01,f,t+.008],[u+.009,f,t-.009],iron,IRON)
            if(rnd()>.7)tri([u,f,t-.01],[u+.008*sign,f,t+.011],[u+sign*rnd(.082,.21),f,t-.013],0x7b4c30)
          }
        }
        if(rnd()>.63)tri([a,y+.001,z-.009],[a,y+.001,z+.003],[a+rnd(.24,.58),y+.001,z-.005],0x483428)
      }
    }
  }
  row(left,right,back,7.42,35)
  row(right,-3.93,0,1.82,10)
  // The two forged repair straps sit flush with the boards.
  for(const [x,z] of [[-9.77,-4.74],[-6.43,.724]]){
    box(x,.001,z,.081,.009,.601,iron,IRON)
    for(const s of [-1,1])box(x,.007,z+s*.216,.028,.009,.028,0x887460,IRON)
  }
}

function rail(g,x,z,yaw,length,n,tall){
  const {rod,box,rnd}=g.at(x,z,yaw)
  const step=length/n,h=tall?.758:.486
  for(let i=0;i<=n;i++){
    const a=i*step
    // Avoid duplicate posts at the corners where the two runs meet.
    if(!yaw||(i&&i<n)||(i===n&&x> -5)){
      const cap=h+rnd(.093,.165)
      box(a,cap*.5-.066,0,.126,cap+.139,.133,blend(timber,ash,rnd(.33,.93)))
      box(a,cap-.044,0,.14,.051,.146,iron,IRON)
      box(a,.054,0,.141,.138,.148,timber)
      for(const y of [.163,h]){
        box(a,y,.077,.063,.076,.046,0x665543,IRON)
        rod([a,y,.09],[a,y,.119],.017,iron,IRON,.013,6)
      }
    }
    if(i===n)continue
    const b=a+step,c=blend(cedar,ash,rnd())
    box((a+b)*.5,.119,-.077,step-.008,.162,.062,blend(c,timber,.31))
    const dip=rnd(-.041,.025)
    box((a+b)*.5,h+dip*.5,-.066,step-.004,.108,.079,c,WOOD,dip/step)
    if(tall&&i%3===1){
      const rise=h-.229
      for(const side of [-1,1])box((a+b)*.5,.432,.004*side,Math.hypot(step-.15,rise),
        .067,.053,cedar,WOOD,side*Math.atan2(rise,step-.15))
    }else{
      // A slack strand of baling wire between upright posts.
      const v=[(a+b)*.5,h*.55,-.031]
      for(const u of [a,b])rod([u,h*.62,-.035],v,.006,iron,IRON,.006,4)
    }
  }
}

// A coil of binding twine looped over a peg on the high rail.
function twine(g,x){
  const {rod}=g.at(x,back+.203)
  rod([0,.697,-.16],[0,.722,.12],.033,timber,WOOD,.028,7)
  for(let i=0;i<4;i++){
    let last
    for(let j=0;j<=16;j++){
      const a=j*TAU/16
      const p=[sin(a)*(.13+i*.009)-.07*(1-cos(a)),.458+cos(a)*(.255+i*.013),
        .014*i+sin(a*3)*.012]
      if(last)rod(last,p,.013,i%2?0xbc935c:0x9e7344,CLOTH,.013,4)
      last=p
    }
  }
  rod([.024,.672,.067],[-.038,.375,.098],.015,ash,CLOTH,.013,5)
  rod([-.038,.375,.098],[.034,.183,.109],.013,ash,CLOTH,.008,5)
}

const vertexShader=`
  attribute vec4 pigment;
  attribute vec2 grainUV;
  varying vec4 tone;
  varying vec2 st;
  varying vec3 point;
  void main(){
    point=position;
    st=grainUV;
    tone=vec4(pigment.rgb/255.,pigment.a);
    gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
  }`

const fragmentShader=`
  uniform sampler2D fibre;
  varying vec4 tone;
  varying vec2 st;
  varying vec3 point;
  vec3 brush(vec2 p){return texture2D(fibre,(p+.5)/64.).rgb;}
  float broad(float x,float width,float blur){return 1.-smoothstep(width-blur,width+blur,abs(x));}
  void main(){
    vec3 n=normalize(cross(dFdx(point),dFdy(point)));
    vec2 p=point.xz;
    vec3 wash=brush(2.5*p+vec2(.74,3.5)*point.y);
    vec2 q=st*vec2(1.7,18.);
    vec3 swirl=brush(q*vec2(1.36,.24));
    float knot=.74*swirl.r+.54*swirl.b+.172*sin(q.x*3.+q.y);
    vec3 streak=brush(q*vec2(1.83,2.61)+knot*1.83);
    vec3 fleck=brush(st*vec2(25.,103.)+2.17*wash.gb);
    float fine=1.-smoothstep(.005,.024,length(fwidth(st)));
    float grain=sin(10.5*q.y+knot*11.37+streak.r+fleck.r*1.73);
    vec3 c=tone.rgb*(.878+.19*wash.b);
    if(tone.w<.5){
      c*=.789+.216*streak.g+.23*swirl.b+.044*fine*grain;
      c+=.118*(fleck.g-.5)*(.32+.68*fine);
      c-=.084*smoothstep(.69,.86,streak.r)*fine;
      c=mix(c,vec3(dot(c,vec3(.319,.581,.10))),.18+.18*wash.r);
    }
    float sun=smoothstep(-.43,.85,dot(n,normalize(vec3(.592,.59,-.53)))+.096*wash.g);
    vec3 light=mix(vec3(.524,.542,.571),vec3(1.33,1.233,1.126),sun);
    if(point.y<.014&&point.y>-.012&&n.y>.9){
      // The paired tracks curl in from the porch and spread into the sun.
      float axle=p.y-.78+.081*pow(max(0.,-p.x-4.3),2.);
      float wear=broad(abs(axle)-.415,.09,.074)*smoothstep(-10.9,-9.1,p.x);
      float scratch=broad(abs(axle)-.431,.017,.016)*(.62+.55*fleck.b);
      c=mix(c,vec3(.53,.379,.237),wear*(.238+.326*streak.g));
      c+=vec3(.128,.099,.057)*scratch*wear*wash.r;
      // Sun stripes and slim posts are projected from each high rail.
      float west=p.x+4.6,north=p.y+5.6;
      float stripe=broad(west+.76,.063,.049)*(1.-smoothstep(.49,.68,p.y));
      stripe+=broad(north-.697,.058,.037)*(1.-smoothstep(-5.5,-5.3,p.x));
      float rib=abs(fract((p.x+11.54+north*1.11)/1.72+.5)-.5);
      stripe+=broad(rib,.042,.029)*(1.-smoothstep(.7,.85,north));
      float edge=min(min(p.x+11.6,1.82-p.y),north);
      light*=1.-.382*min(1.,stripe)-.18*(1.-smoothstep(.016,.29,edge));
    }
    light*=.42+.58*smoothstep(-1.16,-.01,point.y);
    gl_FragColor=vec4(max(c*light,vec3(.035)),1.);
  }`

export function threshingDeck(){
  const g=joinery(329,12500)
  piers(g)
  boards(g)
  rail(g,-11.54,back+.063,0,6.88,4,true)
  rail(g,-11.54,front-.063,0,7.52,5,false)
  rail(g,left+.062,back+.063,-PI/2,7.294,4,false)
  rail(g,right-.064,back+.063,-PI/2,5.526,3,true)
  twine(g,-9.82)
  const rnd=stream(359)
  const dye=new T.DataTexture(Uint8Array.from({length:64*64*4},()=>rnd()*256),64,64)
  dye.wrapS=dye.wrapT=T.RepeatWrapping
  dye.minFilter=dye.magFilter=T.LinearFilter
  dye.needsUpdate=true
  const material=new T.ShaderMaterial({
    uniforms:{fibre:{value:dye}},vertexShader,fragmentShader,side:T.DoubleSide
  })
  const deck=new T.Mesh(g.geometry(),material)
  deck.dispose=()=>{
    deck.removeFromParent()
    deck.geometry.dispose()
    material.dispose()
    dye.dispose()
  }
  return deck
}
