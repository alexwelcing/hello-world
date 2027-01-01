import {test} from 'node:test'
import assert from 'node:assert/strict'
import {daylight,dayLength} from '../src/plains/sky-light.js'
import {weather} from '../src/plains/ecology.js'

const fields=light=>[...light.sun,...light.sky,...light.beam,...light.ground,light.direct,light.warm,light.evening]

test('Solar time survives a restore, a reverse seek and a midnight crossing',()=>{
  const t=dayLength*187+2.25
  const here=weather(42,-30,846,t)
  const expected=daylight(t,here.rain,here.dust)
  const restored=daylight(2.25,here.rain,here.dust)
  assert.deepEqual(expected,restored)
  assert.deepEqual(daylight(t-dayLength*188,here.rain,here.dust),expected)
  // Shared paints must not mutate stored keys, even across callers.
  restored.ground[0]=restored.sky[2]=restored.sun[1]=0
  assert.deepEqual(daylight(t,here.rain,here.dust),expected)
})

test('Paints, rays and their slopes join continuously, even through the loop',()=>{
  const h=.001
  for(let i=0;i<=dayLength;i++){
    const left=fields(daylight(i-h)),now=fields(daylight(i)),right=fields(daylight(i+h))
    for(let k=0;k<now.length;k++){
      const slope=(right[k]-left[k])/(2*h)
      assert.ok(Math.abs(slope)<.041,'single-frame jump at '+i)
      assert.ok(Math.abs((right[k]+left[k]-2*now[k])/h)<.00001,'kink at '+i)
    }
  }
})

test('At a fixed site east and west shadows exchange sides, wet skies diffuse the key',()=>{
  const open=daylight(0),noon=daylight(318),west=daylight(646),blue=daylight(774)
  const rain=daylight(0,1),dust=daylight(0,0,1)
  assert.ok(open.sun[0]>.8&&west.sun[0]<-.8)
  assert.ok(noon.sun[1]>.85&&west.sun[1]<.3&&west.sun[1]<open.sun[1])
  assert.ok(blue.direct<.1&&blue.sky[2]>blue.sky[0]&&blue.sky[0]>.37)
  assert.ok(rain.direct<open.direct*.25&&rain.warm<open.warm*.3)
  assert.ok(rain.sky[2]>rain.sky[0]&&rain.beam[2]>rain.beam[0])
  assert.ok(dust.direct<open.direct&&dust.warm>open.warm)
  assert.deepEqual(daylight(0,5,-1),rain)
})

test('No ray degenerates or clips the ambient fill at the extremes of the weather field',()=>{
  for(let t=0;t<=dayLength;t+=.25)for(const r of [0,1])for(const d of [0,1]){
    const l=daylight(t,r,d)
    assert.ok(Math.abs(Math.hypot(...l.sun)-1)<1e-12)
    assert.ok(l.sun[1]>.125&&l.sun[1]<.9)
    assert.ok(l.sky.every(x=>x>.38&&x<.8))
    assert.ok(l.ground.every(x=>x>.04&&x<.16))
    assert.ok(l.beam.every(x=>x>.58&&x<1.4))
    for(const x of [l.evening,l.warm,l.direct,l.phase])assert.ok(x>=0&&x<=1)
  }
})
