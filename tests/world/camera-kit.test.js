import {readFile} from 'node:fs/promises'
import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {decodeKit,mount,reloadPose,alignVisor} from '../../src/ar/kit.js'
import {gloves} from '../../src/ar/hands.js'
import {release} from '../../src/world/stream.js'
import {viewRig} from '../../src/rendering/first-person.js'
import {blaster} from '../../models.js'

const source=await readFile(new URL('../../public/camera-kit.glb',import.meta.url))
const kit=await decodeKit(source.buffer.slice(source.byteOffset,source.byteOffset+source.length))
test('the shipped meshopt file has baked colour, usable normals and an open centre window',()=>{
 assert.ok(source.length<90000)
 let tris=0
 for(const mesh of [kit.Halo,kit.Cell]){
   const {color,uv,normal,position}=mesh.attributes
   assert.equal(color.count,position.count)
   assert.equal(uv.count,position.count)
   assert.ok(color.array.every(n=>n>=0&&n<=1))
   assert.ok(normal.array.every(Number.isFinite))
   assert.ok(Math.max(...color.array)>.6&&Math.min(...color.array)<.05)
   tris+=mesh.index.count/3
 }
 assert.ok(tris<3600)
 const aperture=new T.Mesh(kit.Halo,new T.MeshBasicMaterial({side:T.DoubleSide}))
 for(const v of [new T.Vector3(0,0,50),new T.Vector3(20,-13,50)]){
   const probe=new T.Raycaster(v,new T.Vector3(0,0,-1))
   assert.equal(probe.intersectObject(aperture).length,0)
 }
 assert.ok(new T.Raycaster(new T.Vector3(0,-43,50),new T.Vector3(0,0,-1)).intersectObject(aperture).length)
 aperture.material.dispose()
})
test('all seven live models centre the glass on the reticle across handedness, silhouettes, roll and zoom',()=>{
 const rig=viewRig()
 for(let base=0;base<7;base++){
   const gun={base,id:base,skin:0,tier:1}
   for(const scope of [false,true]){
     const model=blaster(gun,{scope,silencer:scope},false,{arena:true})
     model.scale.setScalar((base===5?.69:1.13)/model.userData.width)
     const visor=mount(model,gun,{scope},false,scope,kit)
     assert.equal(visor.loaded,true)
     for(const [w,h] of [[844,390],[1600,900],[1024,768]]){
       const fps=new T.PerspectiveCamera(52,w/h,.01,100)
       for(const sign of [1,-1]){
         const tip=rig(model,fps,w,h,w*.5,h*.5,{x:sign*.07,y:-.238,z:-1.12,roll:.21*sign})
         visor.animate(1,reloadPose(0,base))
         alignVisor(model,visor.socket,1,tip,fps,w,h)
         const screen=model.localToWorld(visor.socket.clone()).project(fps)
         assert.ok(Math.hypot(screen.x*w,screen.y*h)<.01)
         assert.ok(tip.exit.distanceTo(model.localToWorld(model.userData.tip.clone()))<1e-6)
       }
     }
     release(model)
   }
 }
})
test('cell and support hand reset through a reload, cancellation and reduced motion',()=>{
 const h=gloves(false),data=mount(
  Object.assign(new T.Group(),{userData:{center:new T.Vector3()}}),{base:0},{},false,false,kit)
 const wrist=h.getObjectByName('Support wrist')
 const fire=h.getObjectByName('Pulse control')
 const all=[]
 for(const value of [0,.2,.32,.5,.65,.82,1]){
   const curve=reloadPose(value,0)
   data.animate(0,curve)
   h.userData.pose(curve,value===.5?.8:0,false,data.cell)
   all.push([...wrist.position.toArray(),...data.cell.position.toArray(),fire.rotation.y])
 }
 assert.deepEqual(all[0],all.at(-1))
 assert.ok(all.every(row=>row.every(Number.isFinite)))
 assert.ok(Math.abs(all[3][1]-all[0][1])>100)
 assert.ok(all[3].at(-1)>all[0].at(-1))
 assert.deepEqual(reloadPose(.4,1,false),reloadPose(0,1))
 release(h);release(data.lens.parent)
})
