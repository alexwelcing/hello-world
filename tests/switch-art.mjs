import assert from 'node:assert/strict'
import {test} from 'node:test'
import {switchArt} from '../src/switch-art.js'

// Compare rendered marks, not labels or the namespace chosen for gradients.
const impressions=svg=>svg.replace(/aria-label="[^"]+"/,'').replace(/mercy-\d-\d-\d+/g,'plate')
for(const [id,key,limit,name] of [
  [0,'pantry',18,'Ada Pike'],[1,'pump',6,'Orris Vane'],[2,'signal',4,'Moth Bell']
]){
  test(name+' keeps a distinct print for every weather and '+key+' combination',()=>{
    const plates=new Set()
    for(let sky=0;sky<4;sky++)for(let n=0;n<=limit;n++){
      const svg=switchArt(id,sky,{[key]:n})
      const rest={pantry:18,pump:6,signal:4,[key]:n}
      assert.equal(svg,switchArt(id,sky,rest))
      assert.match(svg,/^<svg class="switchArt" viewBox="0 0 360 145"/)
      assert.ok(svg.includes('aria-label="'+name))
      assert.doesNotMatch(svg,/NaN|undefined|Infinity|<filter|<image|href=/)
      for(const [,target] of svg.matchAll(/url\(#([\w-]+)\)/g)){
        assert.ok(svg.includes('id="'+target+'"'))
      }
      plates.add(impressions(svg))
    }
    assert.equal(plates.size,4*(limit+1))
  })
}
test('The freight signal is clear only at full strength',()=>{
  for(let signal=0;signal<=4;signal++){
    assert.equal(switchArt(2,2,{signal}).includes('#70d494'),signal===4)
  }
})
