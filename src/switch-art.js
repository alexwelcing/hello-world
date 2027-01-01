// Mercy Switch • hand-tinted relief plates. The town, skies, key lines
// and last pass of broken ink are separate so each trader keeps their face.
const ink='#241c19',char='#433832',tan='#ad7b4b',gold='#dfae67',ivory='#ffe4aa',white='#fff1c8',brick='#9d4229'
const repeat=(n,draw)=>Array.from({length:n},(_,i)=>draw(i)).join('')
const group=(content,transform='',opacity=1)=>'<g'+(transform?' transform="'+transform+'"':'')+(opacity!==1?' opacity="'+opacity+'"':'')+'>'+content+'</g>'
const shape=(d,color=ink)=>'<path fill="'+color+'" d="'+d+'"/>'
const cut=(d,color=ink,w=.8)=>'<path stroke="'+color+'" stroke-width="'+w+'" fill="none" d="'+d+'"/>'
const oval=(x,y,rx,ry,color=ink)=>'<ellipse cx="'+x+'" cy="'+y+'" rx="'+rx+'" ry="'+ry+'" fill="'+color+'"/>'
const box=(x,y,w,h,color)=>shape('M'+x+' '+y+'h'+w+'v'+h+'h-'+w+'Z',color)
const move=(x,y,k=1)=>'translate('+x+' '+y+') scale('+k+')'
const edge=(x,y,n,dx,dy,w,h,color)=>shape(repeat(n,i=>'M'+(x+i*dx)+' '+(y+i*dy)+'l'+w+' '+h+' -1 .3Z'),color)

const light=[
  ['#696e63','#efad68','#ffe2a1','#7b543c','#a25f36','#49352b','wheat dawn'],
  ['#8a5130','#dc883c','#f6c76e','#9c4924','#b4632e','#522e20','dust gale'],
  ['#232426','#58372c','#d39751','#412622','#86412b','#2f2422','black blizzard'],
  ['#485861','#9e9986','#ebc894','#51585a','#94653e','#363535','rain']
]
function weatherPlate(weather,palette,sky){
  const [high,,horizon,cloud,dirt,bank]=palette
  const deep=weather===2
  return box(0,0,360,145,sky)+
    oval(216,deep?76:50,deep?13:20,deep?13:20,deep?'#e8a359':white)+
    group(shape('M0 0H360V54Q318 70 294 57Q265 47 244 55Q208 57 177 39Q145 18 107 31L0 59Z',high)+
      shape('M77 24Q170-17 246 28Q291 55 360 35V46Q306 68 254 43Q182 4 77 24Z',cloud)+
      shape('M184 32Q207 33 248 53Q280 68 347 58Q266 76 227 48Z',cloud)+
      cut('M0 42Q96 7 138 9T237 34T361 41M173 13Q202 13 236 32M257 45Q297 67 365 45M266 65l34 2',horizon,.65),
      'translate(0 '+[ -15,5,23,0 ][weather]+')',deep ? .89 : weather ? .57 : .36)+
    group(shape('M360 84V27Q342 24 339 38Q331 30 320 43Q313 36 303 50Q296 42 276 58Q258 51 250 63Q235 55 229 68Q222 65 211 72Q180 64 173 79V87L194 82Q229 75 253 78Q322 84 360 84Z',horizon)+
      cut('M198 77Q217 72 243 75M268 72L339 78M285 69Q338 60 367 68M225 74Q240 66 262 69',high,.8),
      '',[.13,.37,.45,.18][weather])+
    group(shape('M0 76Q100 88 205 71Q250 66 360 73L360 78Q273 67 216 76Q157 86 0 87Z',horizon)+
      cut('M153 60l64 2 31-2M190 66l42-1m-30 5 36-2M285 82l58-3M0 70l42 3',horizon), '',.64)+
    shape('M0 68Q56 47 110 73Q157 100 223 88Q285 77 360 89V145H0Z',dirt)+
    shape('M0 82Q50 68 152 100Q235 82 360 96V145H0Z',bank)+
    shape('M0 113L182 95L360 103V145H0Z',dirt)+
    group(shape('M0 125L178 98 93 116 208 102 148 119 241 107 195 126 238 118 170 145H0ZM247 107L360 112V138Z',horizon),'',.65)
}

function elevator(pantry){
  return shape('M208 98V83L226 76H232V46L241 46V26L251 17L279 21L289 30V50L297 54V82L325 87V101Z')+
    shape('M241 29L252 21L277 24V46L284 54V97H232V50L241 44Z','#c6965e')+
    shape('M251 21V46L258 53V98L283 97V52L276 46V24Z','#87523a')+
    shape('M242 30L251 22V45H242ZM234 53H255V98H234Z',ivory)+
    cut('M234 52H283M241 45L272 46M255 52L251 46M233 87H253M258 88H283M242 51V60M246 52V61',char,1.2)+
    cut(repeat(9,i=>'M'+(232+i*6)+' 54v42'),char,.45)+
    cut('M245 34h6M245 39h6M257 32h4m3 1h4M259 58h5m3 0h4m3 0h4',ink,2.7)+
    shape('M208 80L225 74H256L270 84H235L226 78L208 87M239 90V80L257 81V98H239M285 77L299 74L338 83L343 88L290 86')+
    shape('M209 87L225 78L235 85V99H209Z',tan)+
    box(218,88,9,11,ink)+box(287,86,38,14,'#78452e')+
    cut('M295 91h8m5 1h6M232 46L209 76M231 49L211 77',ink,1.6)+
    cut('M211 74L241 37M285 65L350 93M266 57V83M270 57V83'+repeat(9,i=>'M266 '+(58+3*i)+'h4'),ink,.6)+
    shape('M208 95l14 2 17-2 10 2 26-2 25 3 21-2 20 6H196Z')+
    // Six sacks to a course, staggered across the loading platform.
    box(243,107,84,4,ink)+box(246,107,72,1,gold)+
    repeat(pantry,i=>{
      const row=Math.floor(i/6),x=245+(i%6)*12+row*2,y=100-row*7
      return group(shape('M-1 6Q-2 3 1 0L0-2L4-1H8L12-2L11 0Q14 6 10 8H1Z')+
        shape('M0 6L2 1H10L11 4L8 7H3Z',i%3?tan:'#d39b5e')+
        shape('M1 6L2 1H9L3 2Z',ivory)+cut('M4 3L7 5M5 6L7 3',char,.65),move(x,y))
    })
}
function mill(pump){
  return shape('M222 99V87L260 70L271 80L351 88L360 99Z')+
    shape('M223 89L259 74V99H223ZM287 94H334V99H287Z',tan)+
    cut('M233 94h17M298 97h12',ink,5)+
    cut('M249 111L268 35L286 109M274 109L268 35M257 64H278M264 45H273M256 71L282 93H254L277 71L263 53H272L257 71',ink,1.7)+
    cut('M269 43L266 102M272 43L270 102'+repeat(16,i=>'M'+(269-i*.18)+' '+(48+i*3)+'h3'),ink,.55)+
    shape('M266 37L306 32L326 23L325 47L306 38ZM258 68H277V71H258Z')+
    cut('M270 37L308 34L325 24L325 40M248 109L265 46',tan,1)+
    group('<circle r="23.6" stroke="'+gold+'" stroke-width=".66" opacity=".67" fill="none"/>'+repeat(18,i=>{
      // Six surviving vanes. Each repair replaces a balanced pair.
      const fitted=[0,1,4,0,6,3,0,2,5][i%9]<=pump
      const vane=shape('M-1-4L-5-23L2-24L1-5Z')+shape('M-2-8L-5-23L-3-22Z',gold)
      return group(fitted?vane:cut('M0-4V-18',ink,1),'rotate('+i*20+')')
    })+
      '<circle r="17" stroke="'+ink+'" stroke-width="1.5" fill="none"/>'+oval(0,0,4,4)+oval(1,-1,1,1,tan),
      'translate(268 36) rotate(6) scale(.88 1)')+
    shape('M205 108V103L212 101L218 102L220 112L229 110L234 114L296 105V97L326 94L330 100V108L360 110V126Z')
}
function freight(signal){
  return group(shape('M230 79Q204 69 220 58Q204 55 213 48Q205 29 242 39Q248 21 280 33Q285 13 317 20Q346-4 360 0V39Q324 32 313 39Q303 56 281 45Q264 57 244 50Q222 54 232 79Z',char)+
    cut('M223 66Q214 55 232 53M233 46Q243 49 254 43M266 40Q280 44 290 35M299 30L330 26',tan,1.3),'',.8)+
    shape('M188 107L212 97L216 80L227 78L227 68H224V63H237V68H234V77H244V70H254V77H262V58H258V54L291 55V60H286V82L298 81V70L342 68L360 65V110Z')+
    shape('M214 94L217 80L227 79L225 94ZM212 98L202 105H217ZM228 79H263V82H228ZM228 64H236V66H228Z',tan)+
    shape('M265 60H282V76H265ZM295 76H319V99H295ZM326 73H359V99H326Z','#81432c')+
    box(269,62,9,8,ivory)+box(272,66,5,4,ink)+oval(221,85,4,4,white)+
    cut('M235 80V96M243 80V96M258 80V96M223 95H285M298 81H315M331 80H358',tan,1.2)+
    repeat(6,i=>oval(224+11*i,101,7,7)+oval(224+11*i,101,4,4,tan)+oval(224+11*i,101,3,3))+
    cut('M233 101H280L268 97',ivory)+
    // An upper quadrant semaphore. The distant freight gets a clear
    // aspect only at full signal strength.
    group(box(-2,-8,4,83,ink)+box(-1,-6,1,74,tan)+
      cut('M-3 12H6L3 17V36M4 38V68M4 59H-1M4 53H-1M4 47H-1',ink,1.4)+
      group(box(-4,-5,33,10,ink)+box(3,-3,24,6,brick)+box(20,-3,4,6,ivory),
        'rotate('+(-21*signal)+')')+
      oval(0,0,7,7)+oval(0,0,4.5,4.5,['#63251c','#e58339','#faaa43','#ffcf67','#70d494'][signal])+
      (signal?oval(1,-1,signal*.6,signal*.6,white):''),move(308,40))
}
function track(id,palette,level){
  const [,,sun,,dirt,bank]=palette
  const pole=(x,y,k)=>group(cut('M0 0L2 66M-6 4H7M-5 8H6',ink,2.4)+cut('M-5 1V9M-1 1V9M4 1V9',ink),move(x,y,k))
  return [elevator,mill,freight][id](level)+pole(193,65,.62)+pole(342,39,1.26)+
    cut('M91 14Q158 58 193 67Q260 88 342 42L360 34M91 18Q158 61 193 70Q260 91 342 47L360 39M342 54L358 75',ink,.7)+
    group(shape('M181 101L360 114V119L194 105ZM214 112L297 120L183 114Z',sun),'',.55)+
    shape('M168 145L199 106L232 109L338 145Z',bank)+
    cut(repeat(7,i=>'M'+(201-i*i)+' '+(109+i*i)+'l'+(34+i*i*3)+' '+(2+i*.5)),ink,2.1)+
    shape('M213 104L177 145H184L214 104ZM219 104L291 145H300L220 104Z')+
    cut('M213 104L180 145M219 104L292 145',sun,1.1)+
    shape('M271 123L319 130L350 121L360 122V145H327ZM0 107L62 117V145H0Z',bank)+
    cut('M275 129L344 135M308 124L347 128M10 129L34 123M3 132L40 124M0 119L14 117',dirt,1.3)+
    cut('M311 117L312 144M346 111L352 145M0 139L62 125M21 97L24 145',ink,4)+
    cut('M271 118L360 130M278 126L360 139M14 109L42 103M0 126L54 117',ink,1)+
    repeat(9,i=>group(shape('M0 0L-9-30L-3-14L-5-26L0-9L2-24L1-10L7-17Z',ink)+cut('M-4-14L-8-29',gold,.6),move(i<3?4+11*i:242+12*i,149-i%3*2,.6+i%4*.3)))
}

// The same engraved iris reads through protective lenses and deep sockets.
function eye(x,y,rotation,scale,shade){
  return group(shape('M-13-4Q-4-9 4-7L10-2L12 1L8 0Q3 8-5 5L-11 1L-8 0Z')+
    shape('M-8-2Q-1-5 6-2Q2 5-4 3Z',shade)+oval(1,-1,4,4,'#130f0c')+
    oval(3,-2,1.8,1.3,white)+oval(0,1,.6,.6,gold)+
    cut('M-8 4Q-1 8 5 5M-5-8Q3-10 9-5',tan,1.2),
    'translate('+x+' '+y+') rotate('+rotation+') scale('+scale+')')
}
function fastener(x,y,k){
  return group(oval(0,0,6,6)+oval(.6,0,4.7,4.8,gold)+oval(0,.8,3.7,3.8,tan)+
    shape('M0-2L1 0L3 1L1 2L0 4L-1 2L-3 1L-1 0Z',ink)+cut('M-2-3L1-4',white),move(x,y,k))
}
function pike(){
  // Railroad serge, stamped lapel pin, blouse collar, cracked green eyeshade.
  const slate='#52615b',jade='#31433f',stone='#a9a186'
  return shape('M5 147L10 138L26 121L57 110L61 94L124 91L145 110L172 120L183 145Z')+
    shape('M10 145L31 123L65 111L116 120L142 113L167 121L178 145Z',jade)+
    shape('M16 145L32 125L62 114L42 128L45 130ZM127 117L166 121L174 138L156 128L136 132Z',slate)+
    shape('M50 124L66 110L125 112L143 120L129 143L130 124L104 117L93 133L120 145H74L60 129Z')+
    shape('M75 103L104 118L109 125L116 118L133 108L115 146H109Z',stone)+
    shape('M78 108L109 124L97 129ZM115 122L130 112L122 126Z',ivory)+
    shape('M101 124L112 121L120 124L114 132L121 145H105L109 133Z',brick)+
    shape('M50 118L62 103L100 145H82L60 131L69 126ZM135 112L149 120L139 124L146 130L120 145Z',slate)+
    cut('M21 144L38 128L50 124M46 142L57 131M48 115L63 107M78 119L100 144M135 110L149 119M151 119L166 123L176 143',stone,1.1)+
    edge(65,133,6,2,1,6,8,jade)+edge(151,127,6,3,1,-5,7,jade)+fastener(78,129,.92)+
    group(shape('M-5 25V1L0-3L4 3V24Z')+box(-3,-1,5,18,tan)+box(-3,0,5,3,ivory)+cut('M0 2V12',ink),move(54,126,.93)+' rotate(-18)')+
    cut('M39 141L64 136L66 144',ink,3)+
    // Mask wraps over the bridge of the snout. Guard hairs break the contour.
    shape('M47 60Q50 29 86 24Q124 18 141 43L144 57L161 81L151 96L142 102L118 116L97 117L89 124L88 116L73 119L73 112L57 117L60 106L42 111L48 97L34 99L42 83L33 88Z')+
    shape('M53 50L95 30L134 36L140 58L157 81L142 98L105 105L82 94L67 102L72 91L52 98L58 91L46 93L57 79L44 82Z',char)+
    shape('M71 55L114 41L130 49L140 67L149 79L127 75L95 65L71 66L55 72L62 58Z',stone)+
    shape('M117 44L129 44L140 55L143 62L152 75L146 76L138 72L122 58L106 58Z')+
    eye(138,61,10,.62,gold)+
    shape('M71 57L95 61L117 77L140 79L144 90L134 100L123 106L110 106L93 101L95 106L86 102L75 99L79 105L66 101L51 104L56 98L44 99L59 89L47 91L56 82L47 83Z',stone)+
    shape('M62 68L84 68L119 81L146 79L138 91L119 98L100 94L112 101L91 96L80 89L84 96L69 89L55 96L68 84L52 87L64 76L58 77Z',ivory)+
    shape('M53 56L87 48L108 55L126 67L137 82L156 79L154 90L136 83L103 77L92 72L78 68L83 72L62 66Z')+
    shape('M74 57L99 54L117 63L93 59L85 63L88 59ZM84 69L104 77L96 71L114 72L105 75L114 79Z',char)+
    shape('M99 49L122 48Q127 53 135 66L155 77L147 83L134 77L125 62L112 57L117 56Z',ivory)+
    shape('M114 52L124 49L134 66L129 63L136 72L116 54Z',white)+
    eye(109,65,7,.95,gold)+
    shape('M65 60L49 52L43 37Q51 24 68 35L78 48Z')+
    shape('M49 43L49 37Q55 31 64 37L73 48L64 45L69 53L58 50Z',stone)+
    shape('M53 38Q61 33 68 45L62 42L67 51L58 48Z',char)+
    shape('M108 79L126 77L141 81L155 81L149 92L132 97L122 93L112 91L122 91Z',white)+
    shape('M137 79L142 74L157 74Q166 75 161 83L152 91L147 91L146 87L137 84Z')+
    shape('M139 79L146 76L158 76L153 79L146 78L144 82Z','#6e5b49')+
    cut('M149 77L155 77',white,1.2)+
    cut('M150 88L144 94Q126 93 120 91M129 95L140 97L148 94',ink,1.5)+
    cut('M115 83L94 79M116 85L87 84M113 88L91 92M128 85h1m3 1h1m-8 2h1M153 87L171 84M153 89L168 92',char,.63)+
    cut('M100 77L90 73M94 74L73 79M122 88L102 95M109 99L91 93M65 92L54 99M54 79L48 81M90 105L69 101M79 108L62 106M130 105L116 110',ivory,.7)+
    edge(60,82,4,4,1,10,-8,stone)+edge(101,99,4,4,1,7,4,stone)+
    shape('M48 33Q76-1 121 13L136 27L170 33L174 37L162 44L115 49L71 57L55 46Z')+
    shape('M52 33Q70 11 109 13L124 17L130 28L72 42Z',slate)+
    shape('M52 33L90 16L78 23L92 23L84 29L112 15L123 18L120 25L73 44Z',jade)+
    shape('M69 40L131 25L171 36L158 41L113 46L74 54Z',jade)+
    shape('M75 46L125 29L160 34L133 38L112 38L92 47L103 39Z',slate)+
    cut('M62 28Q92 9 119 17M133 28L169 36L138 40M160 40L89 50M95 28L75 36',stone,1.2)+
    cut('M61 39L77 48L71 53L58 45Z',tan,2)+fastener(72,46,.76)+
    shape('M128 34L135 30L146 35L142 35L143 39Z',stone)+
    cut('M136 35L126 41M129 38L120 41',ivory,.8)
}

function vane(){
  // Notched, backlit ears and two brass dust goggles pushed onto the brow.
  const coat='#a66b40',cream='#efcb8e',denim='#445254',bright='#85938a'
  const cup=(x,y,k)=>group(oval(0,0,16,14)+oval(.4,-.4,13.8,12.8,tan)+oval(2,0,12,11.2)+oval(2,0,10.4,9,denim)+
    shape('M-8 1Q-7-10 7-8L4-3L1-2L0 2Z',bright)+shape('M-8 4L9 1L11 2L4 8L-5 6Z','#272724')+
    cut('M-8-10Q-1-16 10-10M-5-2L3-6M10 8L7 9',ivory,1.2)+cut('M2 5L9-6M4 4L2 7',cream,.5),move(x,y,k)+' rotate(9)')
  return shape('M10 146L27 120L59 106L91 99L118 107L154 122L173 145Z')+
    shape('M19 145L36 120L65 110L79 122L115 116L146 121L165 145Z',denim)+
    shape('M91 123L123 116L143 126L116 145H79Z',tan)+
    shape('M40 120L60 101L116 113L85 135L65 120L59 145H42Z')+
    shape('M52 115L62 104L96 115L81 128L67 120L62 130Z','#775135')+
    cut('M22 143L37 123L48 119M34 140L50 128M84 132L64 109M133 117L151 126L163 141M115 142L137 128M102 125L110 141',bright,2)+
    shape('M55 145L64 117L84 125L79 145M122 145L137 119L145 121L138 145Z')+
    shape('M60 145L67 122L82 126L76 145M125 145L138 121L143 123L135 145Z',denim)+
    cut('M58 137L64 125L81 131L79 140L60 134M133 131L144 135',gold,2)+fastener(69,141,.84)+
    shape('M106 67Q79 48 70 23L68 3L78 1Q107 7 112 50L119 62Z')+
    shape('M103 57Q76 34 71 7Q89 5 99 26Z',coat)+
    shape('M108 51L87 22L83 11Q96 17 98 25Z',brick)+
    shape('M87 79L43 51L22 26L15 5Q32-2 50 12L59 24L59 17L74 35L85 62Z')+
    shape('M85 70L45 50L23 23L18 7Q32 3 46 13L62 34L72 38Z',coat)+
    shape('M83 69L47 41L32 12Q51 21 62 41L63 37Z','#683120')+
    shape('M75 63L49 40L35 16L49 30L59 44L61 41Z','#c25c35')+
    cut('M76 4Q93 7 102 23M20 6Q40 6 53 21M64 28L70 37L82 58M31 26L46 41M47 27L54 42',cream,1.1)+
    shape('M58 83Q61 62 82 53L84 43L97 48L98 42L108 47L128 47L140 60L143 77L155 91L152 103L146 105L143 115L125 118L111 115L88 125L64 114L62 96L49 100L51 86L45 90Z')+
    shape('M58 82L87 53L95 46L107 51L128 49L138 59L142 78L153 91L146 102L133 113L109 109L86 118L84 109L75 114L72 98L55 98L58 89L49 91Z',coat)+
    shape('M51 96L64 76L77 69L70 81L80 84L62 96L77 92L65 103L90 95L82 100L111 97L103 110L84 118L73 111L70 97Z','#6d432c')+
    shape('M90 70L115 60L134 65L145 86L137 91L132 82L117 76L110 77L98 72L99 79L81 81Z',cream)+
    shape('M90 73L106 64L118 69L127 70L138 89L121 82L111 84L95 79Z','#69371e')+
    shape('M81 88L98 83L95 86L114 82L146 90L149 102L139 109L120 106L130 110L111 108L92 119L96 113L81 110L87 106L68 107L83 97L72 95L87 90Z',cream)+
    shape('M115 96L131 86L149 94L149 102L131 102L104 108L116 99L106 99Z',white)+
    shape('M131 67L141 65L145 77L141 81L143 87L134 82Z','#633827')+
    eye(139,73,9,.48,cream)+eye(108,73,3,.95,gold)+
    shape('M131 66L140 73L141 83L150 91L141 89L136 85L140 86Z',white)+
    shape('M135 92Q143 87 156 89L155 95L148 98L143 96L137 96Z')+
    shape('M139 93L145 91H153L148 95L146 94Z','#a65841')+
    shape('M146 99L149 104L143 113L127 112L131 117L116 112L128 107L142 105Z',coat)+
    cut('M115 100L129 103L141 105L148 101L147 96M147 102L151 104M134 106L133 109',ink,1.25)+
    cut('M126 95L93 85M127 96L90 93M132 99L95 104M133 96h1m-8 2h1m0-5h1M150 97L169 95M151 99L164 102',char,.58)+
    cut('M84 89L66 98M90 95L72 100M89 105L76 106M110 79L99 81M93 81L85 84M116 65L126 67M126 95L86 91M121 100L98 106M136 78L137 81',white,.75)+
    edge(76,78,3,1,3,10,-7,tan)+edge(98,111,4,4,-1,5,-5,tan)+
    shape('M52 71L102 43L139 45L144 61L135 63L130 55L120 58L65 84Z')+
    cut('M58 72L92 55M66 77L95 62M119 52L131 50M120 55L130 53',tan,2.4)+
    cup(136,49,.78)+cup(105,50,1)+fastener(84,57,.68)+
    shape('M43 65L66 56L70 60L47 70L66 65L60 74L36 71Z',brick)+cut('M47 71L58 69',gold,1)
}

function bell(){
  // A doubled feather ruff, irregular spots, and a woollen freight scarf.
  const sand='#cc914b',amber='#954923',clay='#702f23',stone='#e3ba7f'
  const ruff='M60 28Q83 19 111 43Q144 15 153 47L155 58Q153 85 116 109L102 109Q66 97 54 76Q38 50 60 28Z'
  return shape('M12 145L21 130L49 105L41 95L38 78L32 83L35 64L28 67L34 49L31 50Q41 17 74 13Q95 4 113 17Q134 10 151 28L162 48L159 48L165 64L157 73L156 95L148 104L164 120L177 145Z')+
    shape('M33 58Q43 29 74 19L93 16L112 22L125 18L146 27L159 46L155 48L162 64L154 73L144 101L96 119L41 104L47 92L37 92L43 76L35 77L40 56Z','#86512f')+
    shape('M32 61L43 38L67 21L87 16L108 27L114 21L143 26L150 35L139 33L99 46L69 30L46 45L46 69L41 89L35 90L39 67L32 69L37 56Z',sand)+
    cut('M48 37L61 30M66 22L77 19M82 19L94 24M101 19L109 25M116 21L124 22M137 25L145 29M157 44L159 49',ivory,1.7)+
    edge(71,24,8,4,0,4,-4,amber)+edge(138,31,5,4,4,4,8,stone)+
    shape('M38 66Q34 15 80 23L110 36Q145 12 157 47Q171 69 133 103L117 116L89 110Q48 95 38 66Z')+
    shape(ruff,stone)+
    shape('M105 103L88 98L70 83L75 92L60 77L64 78L53 63L56 64L52 47Q56 18 91 36L102 46L100 39L113 54L120 42L121 46Q142 20 149 47Q158 71 116 102Z',ivory)+
    shape('M60 57L65 43L74 36L93 44L103 58L93 56L73 65L80 69L93 72L89 82L85 75L80 79L66 71L72 73L61 61L68 63Z',stone)+
    shape('M60 61Q58 35 84 40L98 46L109 62L101 56L90 58L75 64L80 58L70 62L71 51Z',white)+
    shape('M116 67L120 55L122 57L125 47L128 50L137 41Q151 50 142 65L138 75L137 69L125 85L126 78L119 86Z',stone)+
    shape('M110 39L109 54L114 64L117 48L127 40L118 50L137 33L114 58L114 48Z',white)+
    shape('M59 50Q76 44 99 57L103 64L97 73L94 72L90 77L87 73L75 71L67 62L72 62Z',tan)+
    shape('M62 49Q80 48 98 58L102 62L97 69L88 72L78 68L73 60L78 62L71 55Z')+
    shape('M122 62L125 54L145 47L138 62L141 60L136 70L127 75Z',tan)+
    shape('M122 60Q131 51 145 48L139 53L138 63L133 69L126 70Z')+
    eye(88,62,11,1.13,'#91502b')+eye(132,60,-14,.94,'#98572e')+
    oval(91,63,5.4,6,'#120d0c')+oval(133,61,4.2,5.6,'#120d0c')+
    oval(94,60,1.9,1.7,white)+oval(135,58,1.6,1.3,white)+
    shape('M111 55L116 65L120 63L117 72L123 73L115 92L108 96L105 82L95 70L104 74L105 65Z',white)+
    shape('M104 77L110 70L117 75L119 82L114 91L110 94L108 82Z')+
    shape('M106 76L110 71L115 75L117 82L111 91L112 83Z',tan)+
    shape('M110 72L114 75L116 82L112 88L113 80Z',gold)+cut('M110 72L116 78M114 81L113 85',white)+
    cut('M70 29L75 27M58 34L66 29M52 45L59 37M50 57L53 62M53 67L57 72M57 76L63 79M65 83L70 84M80 87L85 93M92 97L101 100M139 34L143 33M149 41L151 46M151 52L151 57M148 70L145 77M142 83L136 87M124 93L120 99',tan,1.5)+
    edge(68,81,5,5,3,-3,-5,tan)+edge(121,96,4,5,-5,3,-7,tan)+
    shape('M11 145L39 115L67 114L115 122L159 120L179 145Z',char)+
    repeat(5,i=>group(shape('M-7 11L-3 2L2 0L13 12L6 10L8 14L1 11L-4 19Z',tan)+cut('M-2 8L1 4L6 9',ivory),move(27+i*13,137-i%3*6,.85)))+
    shape('M10 118L28 97L13 92L22 90L0 72L0 50L12 61L21 55L18 63L28 60L38 73L48 84L39 96L50 99L38 115L22 109Z',clay)+
    shape('M13 112L27 97L1 71L9 72L2 59L17 75L15 65L35 78L44 92L29 98L17 116Z',brick)+
    cut('M2 61L24 84M6 59L21 71M15 101L23 100M18 115L24 110M1 75L27 91',gold,1)+
    shape('M44 94L39 76L83 97L107 120L120 109L155 87L156 116L147 129L137 145H95L67 129L34 113Z')+
    shape('M41 81L83 101L110 121L151 92L154 113L142 130L133 145H106L70 126L40 111L49 106Z',brick)+
    shape('M43 86L96 111L73 100L86 112L53 96ZM50 99L107 123L133 114L153 99L144 117L117 130L139 122L133 136L109 141L60 123L87 127L51 110L72 116Z',clay)+
    cut('M50 88L80 102L102 119M65 120L108 135L116 134M124 112L145 100M140 119L153 112M109 128L108 144',gold,1.15)+
    cut('M48 93L55 110M60 98L69 119M80 104L86 125M131 110L127 124M144 99L141 112',ink,.85)+fastener(99,127,.9)
}

// Seeded scratches, no SVG filters or image references. The tooth is tiled
// and each curtain of airborne dirt or rain is a single stroked path.
function surface(id,weather){
  let seed=17+id
  const pick=n=>((seed=Math.imul(1664525,seed)+1013904223>>>0)>>>8)%n
  const chips=(n,w,h,dx,dy)=>repeat(n,()=>'M'+pick(w)+' '+pick(h)+'l'+dx+' '+dy)
  const tooth=cut(chips(46,27,29,.75,-.2),ink,.63)+cut(chips(32,27,29,.9,-.55),white,.47)+
    cut(chips(7,27,29,3,-1),ink,.45)
  const dust=weather===3?cut(chips(74,370,145,-4,9),white,.85):
    weather?cut(chips(weather===2?102:51,350,145,17,-3),ivory,.67)+cut(chips(40,340,145,23,-4),ink,.72):''
  return [tooth,group(dust,'',weather===2 ? .26 : .21)]
}
export function switchArt(id=0,weather=0,{pantry=0,pump=0,signal=0}={}){
  const max=[18,6,4][id]
  const level=Math.min(max,Math.max(0,[pantry,pump,signal][id]|0))
  const status=[level+' relief sack'+(level===1?'':'s'),'pump '+level+' of 6','signal '+level+' of 4'][id]
  const key='mercy-'+id+'-'+weather+'-'+level
  const sky=light[weather]
  const [tooth,dust]=surface(id,weather)
  const label=['Ada Pike at the grain elevator','Orris Vane at the windmill','Moth Bell beside the night freight'][id]
  return '<svg class="switchArt" viewBox="0 0 360 145" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="'+label+', '+sky[6]+', '+status+'" style="display:block;width:100%;height:auto;stroke:none">'+
    '<defs><linearGradient id="'+key+'-sky" x2="0" y2="1">'+
      [0,1,2].map(j=>'<stop offset="'+[0,.4,.69][j]+'" stop-color="'+sky[j]+'"/>').join('')+
    '</linearGradient><pattern id="'+key+'-grain" patternUnits="userSpaceOnUse" width="27" height="29">'+tooth+'</pattern></defs>'+
    weatherPlate(weather,sky,'url(#'+key+'-sky)')+track(id,sky,level)+[pike,vane,bell][id]()+
    dust+group(box(0,0,360,145,'url(#'+key+'-grain)'),'',.17)+'</svg>'
}

// The engravings also print on the transparent, hinged figures behind
// the ticket windows. Dimensions are explicit for WebGL texture uploads.
export function traderPrint(id){
  return '<svg xmlns="http://www.w3.org/2000/svg" width="564" height="435" viewBox="0 0 188 145">'+
    [pike,vane,bell][id]()+'</svg>'
}
