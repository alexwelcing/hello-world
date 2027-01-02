import test from 'node:test'
import assert from 'node:assert/strict'
import {Group,Vector3} from 'three'
import {wheatPlot} from '../src/plains/crop.js'

const field={width:3.4,depth:8,seed:273}
test('a drill follows the grade with the same roots and variation after streaming',()=>{
  const grade=(x,z)=>.3*x+.21*z
  let calls=0
  const a=wheatPlot({...field,ground:(x,z)=>{calls++;return grade(x,z)}})
  const b=wheatPlot({...field,ground:grade})
  const c=wheatPlot({...field,ground:grade,seed:274})
  const g=a.mesh.geometry,{crown}=g.attributes
  assert.equal(calls,g.instanceCount)
  for(const attr of ['crown','habit']){
    assert.deepEqual(g.attributes[attr].array,b.mesh.geometry.attributes[attr].array)
    assert.notDeepEqual(g.attributes[attr].array,c.mesh.geometry.attributes[attr].array)
  }
  for(let i=0;i<crown.count;i++){
    const p=new Vector3().fromBufferAttribute(crown,i)
    assert.ok(Math.abs(p.x)<field.width/2&&Math.abs(p.z)<field.depth/2)
    assert.ok(Math.abs(p.y-grade(p.x,p.z)+.015)<1e-6)
    assert.ok(g.boundingSphere.containsPoint(p.add(new Vector3(.32,1.24,.01))))
  }
  for(const plot of [a,b,c])plot.dispose()
})

test('one indexed draw with packed per-plant attributes, bounded even on large lots',()=>{
  for(const [width,depth,max] of [[1,2,400],[3.4,8,4250],[150,84,8000]]){
    const plot=wheatPlot({width,depth})
    const g=plot.mesh.geometry,{joint,crown,habit,position}=g.attributes
    assert.ok(g.isInstancedBufferGeometry)
    assert.ok(g.index.count*g.instanceCount/3<=max)
    assert.equal(g.instanceCount,crown.count)
    assert.equal(crown.count,habit.count)
    assert.equal(crown.array.byteLength+habit.array.byteLength,16*g.instanceCount)
    assert.ok(habit.normalized)
    assert.equal(joint.count,position.count)
    assert.ok(g.index.array.every(i=>i<joint.count))
    const organs=new Set()
    for(let i=0;i<joint.count;i++)organs.add(joint.getW(i)*10+joint.getY(i))
    assert.deepEqual(organs,new Set([0,1,2,3,10,11,13]))
    plot.dispose()
  }
  assert.throws(()=>wheatPlot({depth:0}),RangeError)
})

test('growth, drought and harvest share buffers, with local state per bed',()=>{
  const uniforms={breezeTime:{value:1}}
  const a=wheatPlot({...field,uniforms}),b=wheatPlot({...field,uniforms})
  const {mesh}=a,{geometry,material}=mesh
  assert.equal(mesh.visible,false)
  assert.equal(material.uniforms.breezeTime,uniforms.breezeTime)
  for(const [growth,stress,cut] of [[.09,0,false],[.32,.4,false],[.71,.6,false],[1,1,false],[0,0,true]]){
    a.update({growth,stress,cut})
    assert.equal(mesh.geometry,geometry)
    assert.equal(mesh.visible,true)
    assert.deepEqual(material.uniforms.crop.value.toArray(),[growth,stress,Number(cut)])
    assert.deepEqual(b.mesh.material.uniforms.crop.value.toArray(),[0,0,0])
  }
  a.update({growth:-.3,stress:2})
  assert.deepEqual(material.uniforms.crop.value.toArray(),[0,1,0])
  assert.equal(mesh.visible,false)
  const parent=new Group(),released=[]
  parent.add(mesh)
  for(const part of [geometry,material])part.addEventListener('dispose',()=>released.push(part))
  a.dispose()
  assert.equal(parent.children.length,0)
  assert.deepEqual(released,[geometry,material])
  b.dispose()
})

// Run CROP_GL=1 node --test tests/crop.mjs for an isolated WebGL readback.
// Side elevation avoids mistaking a plant farther up a field for a taller one.
if(process.env.CROP_GL==='1')test('a single lit stand changes silhouette and pigment through the season',async()=>{
  const {build}=await import('esbuild'),{chromium}=await import('playwright-core')
  const contents=`
    import * as T from 'three'
    import {wheatPlot} from './src/plains/crop.js'
    const r=new T.WebGLRenderer({alpha:true})
    const w=390,h=130
    r.setSize(w,h)
    const scene=new T.Scene(),camera=new T.OrthographicCamera(-2.1,2.1,1.34,-.06,.01,20)
    camera.position.z=6
    const depth=new T.DepthTexture(16,16)
    depth.compareFunction=T.LessEqualCompare
    const target=new T.WebGLRenderTarget(16,16,{depthTexture:depth})
    r.setRenderTarget(target)
    r.clear()
    r.setRenderTarget(null)
    const uniforms={
      occluder:{value:depth},solar:{value:new T.Matrix4()},
      breezeTime:{value:.32},base:{value:new T.Vector2()},climate:{value:new T.Vector2(1,1)},
      ecology:{value:new T.Vector4(0,0,0,.5)},sunlight:{value:new T.Vector4(.95,0,0,0)},
      sun:{value:new T.Vector3(.8,.6,0)},beamPaint:{value:new T.Vector3(1.2,1.14,.91)},
      skyPaint:{value:new T.Vector3(.68,.67,.74)}
    }
    const plot=wheatPlot({width:3.4,depth:8,uniforms})
    scene.add(plot.mesh)
    const gl=r.getContext(),pixels=new Uint8Array(w*h*4)
    export function sample([growth,stress=0,cut=false]){
      plot.update({growth,stress,cut})
      r.render(scene,camera)
      gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,pixels)
      let area=0,top=0,red=0,green=0
      for(let i=0;i<pixels.length;i+=4)if(pixels[i+3]){
        area++
        top=Math.floor(i/4/w)
        red+=pixels[i]
        green+=pixels[i+1]
      }
      if(gl.getError())throw Error('WebGL error')
      return {top,area,red,green,draws:r.info.render.calls}
    }
  `
  const mod=await build({stdin:{contents,resolveDir:process.cwd()},bundle:true,format:'iife',globalName:'stand',write:false})
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM||'/usr/bin/chromium',args:['--enable-unsafe-swiftshader']})
  try{
    const page=await browser.newPage()
    await page.addScriptTag({content:mod.outputFiles[0].text})
    const states=[[.11],[.31],[.69],[1],[1,1],[1,0,true],[1]]
    const frames=await page.evaluate(states=>states.map(stand.sample),states)
    const [sprout,tiller,heading,ripe,dry,cut,replay]=frames
    console.table(frames.map(({area,top,red,green},i)=>({growth:states[i],area,top,redGreen:(red/green).toFixed(2)})))
    assert.ok(frames.every(f=>f.draws===1&&f.area>0))
    assert.ok(sprout.top<tiller.top&&tiller.top<heading.top&&heading.top<ripe.top)
    assert.ok(dry.top<ripe.top&&dry.top>cut.top&&cut.top<tiller.top)
    assert.ok(Math.max(cut.area,sprout.area)<tiller.area&&tiller.area<heading.area&&dry.area<ripe.area)
    assert.ok(sprout.green>sprout.red&&ripe.red>ripe.green&&cut.red>cut.green)
    assert.deepEqual(replay,ripe)
  }finally{await browser.close()}
})
