import test from 'node:test'
import assert from 'node:assert/strict'
import {MeshBasicMaterial,Group,Vector3,Vector4} from 'three'
import {supportPose,helping} from '../src/den/support.js'
import {freightPack} from '../src/den/freight-pack.js'
import {worktable,receiptMark} from '../src/households/station.js'
import {receiptLine} from '../src/households/interface.js'
import {yardOutcome} from '../src/roam/yard-controls.js'

const flat=()=>0
test('Only the receiving station bears the stamped boards and they change when the lot is eaten',()=>{
  const s=new Int32Array(1382)
  s[848]=1;s[864]=1;s[896]=2
  s[1370]=17;s[1371]=2;s[1373]=1;s[1380]=1;s[1381]=-1
  assert.equal(receiptLine(s),'')
  s[1378]=1
  assert.equal(receiptLine(s),'Amos stored the fruit')
  assert.equal(receiptMark(s,0),0)
  const mat=new MeshBasicMaterial(),geometry=[]
  const standby=worktable(1,2,0,flat,mat)
  for(const state of [2,4,5,6,7,3]){
    s[1371]=state
    if(state===4){
      s[1381]=0
      assert.equal(receiptLine(s),'Alma ate the fruit')
    }
    const table=worktable(1,2,0,flat,mat,receiptMark(s,1))
    assert.equal(table.material,mat)
    assert.ok(table.geometry.attributes.position.array.every(Number.isFinite))
    const added=table.userData.amount[0]-standby.userData.amount[0]
    assert.ok(added>0&&added<1400)
    geometry.push(added)
    table.geometry.dispose()
  }
  assert.ok(geometry[0]>geometry[1]&&geometry[1]>geometry[2])
  s[1370]=0
  assert.equal(receiptMark(s,1),0)
  assert.equal(receiptLine(s),'')
  standby.geometry.dispose();mat.dispose()
})

test('Direction, place, age, object identity and witness gate the helping pose',()=>{
  const s=new Int32Array(1382),copy=new Float32Array(448)
  s[1348]=1;s[1349]=2;s[1350]=5;s[1351]=17;s[1352]=2;s[1354]=1;s[1355]=1
  s[269]=1
  const actor=x=>({pos:[x,0,0],look:[x,1,2],yaw:0})
  const story={cast:[actor(.8),actor(0)]}
  const body={id:17,radius:.23,center:new Vector3(1,.5,.2)}
  const run=()=>supportPose(s,story,s,[body],copy)
  const orig=s.slice()
  assert.equal(run(),copy)
  assert.deepEqual(s,orig)
  assert.ok(story.cast[1].reach>.9)
  assert.deepEqual(story.cast[0].look,[.8,1,2])
  s[1353]=1;s[1350]=10
  assert.equal(run(),copy)
  assert.deepEqual(story.cast[0].look,[0,.9,0])
  assert.equal(helping(s),'Brin returns Pip’s favor')
  body.id=18
  assert.equal(run(),s)
  s[1355]=0
  assert.equal(helping(s),'')
  s[1355]=1;s[1350]=45
  assert.equal(helping(s),'')
  assert.equal(run(),s)
  s[978]=4;s[986]=3
  assert.match(yardOutcome(s),/Farm 4/)
  s[986]=4
  assert.match(yardOutcome(s),/crew/)
})

test('Freight uses one pair of bags across both courier rigs and follows the body transform',()=>{
  const material=new MeshBasicMaterial(),pack=freightPack(material)
  const courier=size=>({root:new Group(),measurements:{size},mesh:{material:{uniforms:{
    qr:{value:[new Vector4(0,0,0,1)]},qd:{value:[new Vector4(1,0,-1,0)]}
  }}}})
  const a=courier(.93),b=courier(1)
  pack.fit(a)
  const bag=a.root.children[0]
  assert.ok(bag.geometry.attributes.position.array.every(Number.isFinite))
  assert.deepEqual(bag.position.toArray(),[2,0,-2])
  assert.equal(bag.scale.x,.93)
  pack.fit(b)
  assert.equal(a.root.children.length,0)
  assert.equal(b.root.children[0],bag)
  pack.hide()
  assert.equal(b.root.children.length,0)
  bag.geometry.dispose();material.dispose()
})

test('Sharing a waybill takes a free paw, while a crate catch preserves its physical sockets',()=>{
  const s=new Int32Array(1382),scratch=new Float32Array(448)
  s[1348]=7;s[1349]=1;s[1350]=5;s[1352]=5;s[1355]=1
  s[608]=1;s[605]=1
  const actor=x=>({pos:[x,0,0],look:[x,1,2],yaw:0})
  const story={cast:[actor(0),actor(.75)]}
  const run=()=>supportPose(s,story,s,[],scratch)
  s[269]=2
  assert.equal(run(),s,'already holding another load')
  s[269]=0
  assert.equal(run(),scratch)
  assert.ok(story.cast[0].reach>.9)
  s[608]=0
  assert.equal(run(),s,'a dropped load cannot still be supported')
  s[1352]=4;s[986]=1
  story.yardPose=new Float32Array(448)
  const socket=story.cast[0].grasp=[.41,.67,0]
  assert.equal(run(),scratch)
  assert.equal(story.cast[0].grasp,socket)
  s[1014]=1
  assert.equal(run(),s,'native hit reactions take precedence')
})
