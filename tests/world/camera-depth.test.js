import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {depthReader,depthMask} from '../../src/ar/depth.js'
import {stabilize} from '../../src/ar/motion.js'
import {wrapAngle} from '../../src/ar/anchors.js'
import {arenaProps} from '../../src/ar/props.js'
import {createGame,createPilot} from '../../rules.js'
import {release} from '../../src/world/stream.js'

test('a near warning requires two fresh centre readings and expires with its local grid',()=>{
 const r=depthReader(),grid=Array(24*14).fill(0)
 for(const invalid of [null,[],[12],Array(24*14),...[-1,1,2,251,NaN,60.1].map(n=>grid.with(0,n))]){
  assert.equal(r.read(invalid,10),false)
 }
 assert.equal(r.grid(10),undefined)
 for(let i=0;i<4;i++)grid[6*24+10+i]=13
 assert.ok(r.read(grid,50))
 assert.ok(r.read(grid,150))
 assert.equal(r.blocked(155),false)
 grid.fill(12,6*24+10,6*24+14)
 assert.ok(r.read(grid,255))
 assert.equal(r.blocked(260),false)
 assert.equal(r.read(grid,255),false)
 assert.ok(r.read(grid,355))
 assert.ok(r.blocked(358))
 assert.ok(!r.blocked(685))
 assert.equal(r.grid(685),undefined)
 assert.ok(r.read(grid,686))
 assert.ok(!r.blocked(690))
 assert.ok(r.read(grid,786))
 assert.ok(r.blocked(786))
 const previous=r.grid(788)
 r.clear()
 assert.ok(!r.blocked(790)&&previous.every(n=>!n))
})

test('depth never writes colour and only uploads new data, including after a pause',()=>{
 const scene=new T.Scene(),cam=new T.PerspectiveCamera(60,2,.05,80)
 const render=depthMask(scene),mask=scene.children[0],{uniforms}=mask.material
 const grid=new Uint8Array(24*14).fill(24)
 const tex=uniforms.ranges.value
 assert.ok(!mask.visible&&!mask.material.colorWrite&&mask.material.depthWrite)
 render(grid,cam,1)
 const version=tex.version
 assert.ok(mask.visible&&tex.image.data.every(n=>n===24))
 render(grid,cam,2.25)
 assert.equal(uniforms.zoom.value,2.25)
 assert.equal(uniforms.near.value,.05)
 assert.equal(tex.version,version)
 render(undefined,cam,1)
 assert.ok(!mask.visible&&tex.image.data.every(n=>!n))
 render(grid,cam,1)
 assert.ok(mask.visible&&tex.version>version)
 render.dispose()
 assert.equal(scene.children.length,0)
})

test('native motion dampens fine jitter through the yaw seam and follows quick turns immediately',()=>{
 const filter=stabilize()
 const pose={x:0,y:0,z:1,pitch:-.28,yaw:Math.PI-.0005,roll:.26}
 const first=filter(pose,100)
 const second=filter({...pose,yaw:-Math.PI+.0005,x:.004},116)
 assert.ok(second.x>0&&second.x<.004)
 const change=wrapAngle(second.yaw-first.yaw)
 assert.ok(change>0&&change<.001)
 const third=filter({...pose,x:.075,pitch:.1,yaw:-1,roll:-.3},132)
 for(const [k,v] of Object.entries({x:.075,pitch:.1,yaw:-1,roll:-.3})){
   assert.ok(Math.abs(third[k]-v)<1e-6)
 }
 assert.equal(filter({...pose,x:.069},320).x,.069)
 filter.reset()
 assert.equal(filter({...pose,x:.07},321).x,.07)
})

test('floor pickups share bounded instance buffers and vanish without a floor hit',()=>{
 for(const [playlist,count] of [['duel',2],['teams',10]]){
   const players=Array.from({length:count},(_,id)=>createPilot(id,id%2))
   const g=createGame('camera',players,'',{playlist})
   const scene=new T.Scene(),cam=new T.PerspectiveCamera(60,2,.04,870)
   const props=arenaProps(scene)
   const meshes=scene.children[0].children
   const allocations=meshes.map(m=>m.instanceMatrix)
   for(const p of players){
     p.pitch=-.65
     cam.position.set(p.x,p.y,-p.z);cam.rotation.set(p.pitch,-p.yaw,0,'YXZ')
     assert.ok(!props.update(g,p,cam,[],false,false))
     assert.ok(props.update(g,p,cam,[],true,false))
     assert.ok(props.count>=7)
     assert.ok(meshes.length<=5)
     assert.ok(meshes.every((o,i)=>o.isInstancedMesh&&o.count<=o.instanceMatrix.count&&o.instanceMatrix===allocations[i]))
     cam.rotation.y+=Math.PI
     if(playlist==='duel')assert.ok(!props.update(g,p,cam,[],true,false))
     p.pitch=0
     assert.ok(!props.update(g,p,cam,[],true,false))
   }
   release(scene)
 }
})
