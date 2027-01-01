// A jittered survey grid keeps neighbouring farms related across cell seams.
// Districts describe the built landscape. Parcel coordinates and collision
// footprints remain those of the native survey.
import {hash} from './landform.js'

export const districts=Object.freeze([
  'Red Clay Draw','Cottonwood Bend','Tin Roof Flats','Wheatland',
  'Dry Creek','Blue Stem Ridge','Windmill Row','Black Mesa'
])

export function district(i,j){
  const x=i/6,z=j/8,u=Math.floor(x),v=Math.floor(z)
  let best=Infinity,id=0
  for(let a=u-1;a<=u+1;a++)for(let b=v-1;b<=v+1;b++){
    const key=hash(a,b,1499)
    const dx=a+.21+.58*(key&1023)/1024-x
    const dz=b+.21+.58*((key>>>10)&1023)/1024-z
    const d=dx*dx+dz*dz
    if(d<best){best=d;id=key>>>29}
  }
  return id
}

// Exposed earth, grass shadow and crown, limewash, trim, roof and barn.
// Mix the first colour across district boundaries. The other colours refer
// to whole plants or constructions, so a single object cannot change wash
// at a parcel line.
export const pigments=[
  [0xb94d29,0x74341f,0xd99357,0xca9570,0x883925,0x715043,0x96452e],
  [0x6a6736,0x3c4126,0x9cab53,0x9ca27c,0x475b49,0x705b46,0x88735a],
  [0xb49168,0x78624a,0xd6ac69,0xbec1ad,0x505e62,0x727578,0x895039],
  [0xd69237,0x664123,0xedb951,0xe5ca88,0x8e5031,0x93482b,0x82452d],
  [0xcd986e,0x694939,0xb89d72,0xaf957e,0x69594e,0x845648,0x7c5541],
  [0x706848,0x424536,0x9b9f7b,0x87969a,0xd1be94,0x514d49,0x81593e],
  [0xae713f,0x724626,0xdb9845,0xe0cfac,0x8f4938,0x666562,0x9a4230],
  [0x653d2e,0x493829,0xba7338,0x8d8172,0x523f37,0x494344,0x66392b]
].map(([soil,root,tip,wall,trim,roof,barn])=>Object.freeze({soil,root,tip,wall,trim,roof,barn}))
Object.freeze(pigments)
