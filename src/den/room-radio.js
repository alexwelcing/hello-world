// Early-thirties farm radio in a bent veneer case. The dark silk, fretted
// sunburst, tuning scale and two hard-rubber knobs are recessed in steps.
// Build the arches as ruled surfaces so the silhouette survives a side view.
import {WOOD,IRON,CLOTH,GLAZE} from './room-mesh.js'
const {sin,cos,PI}=Math
const walnut=0x633221,edge=0x381e14,maple=0xc07a3d,ebony=0x251812,brass=0xbc8645

export function radio(mesh){
  const {box,cloth,rod,tri,quad}=mesh.at(-.032,-5.509)
  // The right end of the plank rests on the washstand's backsplash.
  box(0,1.06,-.194,.728,.058,.43,walnut)
  box(0,1.077,.021,.737,.021,.017,maple)
  box(-.291,.929,-.368,.046,.235,.056,edge)
  rod([-.291,.82,-.356],[-.291,1.038,-.04],.031,walnut,WOOD,.029,4)
  for(let i=0;i<6;i++){
    const x=-.347+.126*i
    tri([x,1.09,.031],[x+.038,1.084,.031],[x+.079,1.09,.031],0xe4ac69)
  }
  box(0,1.108,-.16,.545,.038,.363,edge)
  box(0,1.135,-.16,.521,.022,.349,maple)
  box(0,1.232,-.164,.487,.191,.313,walnut)
  function arch(r,h,a,b,c){
    const top=(u,v)=>[r*cos(u*PI),h+r*sin(u*PI),a+(b-a)*v]
    cloth(18,1,top,c,WOOD,r*PI,b-a)
    // One fan per cap avoids generating a line of coincident triangles.
    for(const v of [0,1]){
      for(let i=0;i<18;i++)tri([0,h,v?b:a],top(i/18,v),top((i+1)/18,v),c)
    }
  }
  arch(.244,1.327,-.321,-.006,walnut)
  arch(.252,1.327,-.029,.001,edge)
  arch(.237,1.327,.001,.006,maple)
  arch(.226,1.327,.006,.01,walnut)
  // A pierced fan covering the speaker cloth, with a fine gilt reveal.
  const y=1.348
  arch(.201,y,.01,.013,brass)
  arch(.194,y,.013,.016,ebony)
  for(let i=1;i<20;i+=2){
    const pt=(k,r)=>[cos(PI*k/21)*r,y+sin(PI*k/21)*r,.018]
    quad(pt(i,.05),pt(i,.18),pt(i+1.28,.18),pt(i+1.28,.05),0xad783f,CLOTH,.123,.021)
  }
  for(const s of [-1,1]){
    box(s*.232,1.234,.004,.039,.208,.027,edge)
    box(s*.225,1.23,.022,.012,.191,.011,maple)
    for(let j=0;j<3;j++){
      const x=s*(.101+j*.038)
      box(x,1.281,.002,.016,.095,.031,edge)
      box(x,1.281,.019,.008,.084,.004,brass,IRON)
    }
  }
  box(0,1.335,.002,.426,.019,.039,maple)
  const disc=(x,Y,z,r,c,k=IRON)=>rod([x,Y,z],[x,Y,z+.014],r,c,k,r*.96,14)
  disc(0,1.329,.021,.076,edge,WOOD)
  disc(0,1.329,.035,.063,brass)
  disc(0,1.329,.049,.053,0xffd487,GLAZE)
  rod([0,1.319,.065],[-.024,1.361,.065],.003,ebony,IRON,.002,4)
  for(const x of [-.098,.098]){
    disc(x,1.195,.004,.042,brass)
    disc(x,1.195,.018,.035,ebony)
    disc(x,1.195,.032,.026,edge)
    box(x,1.215,.047,.004,.014,.004,0xd8b787,IRON)
  }
}
