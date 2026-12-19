import test from 'node:test'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import * as T from 'three'
import {articulatedHands,decodeGlove} from '../../src/ar/loom.js'
import {mount,reloadPose} from '../../src/ar/kit.js'
import {release} from '../../src/world/stream.js'
import {viewRig} from '../../src/rendering/first-person.js'

const raw=await readFile(new URL('../../public/camera-glove.glb',import.meta.url))
const template=await decodeGlove(raw.buffer.slice(raw.byteOffset,raw.byteOffset+raw.length))
const pose=viewRig()
const cam=new T.PerspectiveCamera(52,2,.01,100)
test('Loom uses one weighted draw per hand with a complete skeleton on both tiers',()=>{
 assert.ok(raw.length<=220000)
 for(const detail of [false,true]){
   const skin=template.getObjectByName(detail?'LoomShell':'LoomLite')
   assert.equal(skin.skeleton.bones.length,17)
   const {index,attributes}=skin.geometry
   assert.ok(index.count/3<=(detail?14000:3800))
   assert.equal(!!attributes.uv,detail)
   const p=new T.Vector3(),weights=new T.Vector4(),box=new T.Box3()
   for(let j=0;j<attributes.position.count;j++){
     weights.fromBufferAttribute(attributes.skinWeight,j)
     assert.ok(Math.abs(weights.x+weights.y+weights.z+weights.w-1)<.005)
     box.expandByPoint(skin.getVertexPosition(j,p))
   }
   assert.ok(box.max.x>169&&box.max.x<172&&box.min.x<-365&&box.min.x>-367)
   for(const key of ['Thumb','Index','Middle','Ring','Little']){
     for(let i=0;i<3;i++)assert.equal(skin.skeleton.getBoneByName(key+i).parent.name,i?key+(i-1):'Wrist')
   }
 }
})

test('Loom follows each frame through reload, trigger compression and cancelled swaps without pose drift',()=>{
 for(const detail of [true,false]){
   const rig=articulatedHands(template,detail),[left,right]=rig.children
   const name=detail?'LoomShell':'LoomLite'
   const glove=left.getObjectByName(name),grip=right.getObjectByName(name)
   assert.notEqual(glove.skeleton,grip.skeleton)
   assert.equal(glove.geometry,grip.geometry)
   assert.notEqual(glove.geometry,template.getObjectByName(name).geometry)
   const index=right.getObjectByName('Index1'),middle=left.getObjectByName('Middle1')
   const elbow=left.getObjectByName('Sleeve')
   const model=new T.Group(),center=new T.Vector3(430,-144,0)
   model.userData={center,tip:new T.Vector3(320,48,0),rims:[[3,20]]}
   model.scale.setScalar(.00174)
   for(let base=0;base<7;base++){
     const fittings=mount(model,{base},{},detail,false)
     const fit=(phase,kick=0)=>{
       const cycle=reloadPose(phase,base,true)
       fittings.animate(0,cycle,null)
       pose(model,cam,800,400,400,200,{x:.26,y:-.25,z:-1.24,roll:cycle.spin*.57})
       rig.userData.fit(model,base,cycle,0,kick,fittings.cell)
       rig.updateMatrixWorld(true)
       const anchor=new T.Vector3(112,-203,51).sub(center).applyMatrix4(model.matrixWorld)
       assert.ok(right.getWorldPosition(new T.Vector3()).distanceTo(anchor)<1e-5)
       assert.ok(elbow.matrixWorld.elements.every(Number.isFinite))
       assert.ok(Math.abs(index.quaternion.length()-1)<1e-5)
     }
     fit(0)
     const first=index.quaternion.clone(),closed=middle.quaternion.clone()
     const home=left.position.clone()
     fit(0,1)
     assert.ok(index.quaternion.angleTo(first)>.22)
     fit(.21)
     assert.ok(left.position.distanceTo(home)>(base===5?20:80))
     const socket=fittings.cell.position.clone().add(center)
     assert.ok(left.position.distanceTo(socket)<75)
     fit(.5)
     assert.ok(middle.quaternion.angleTo(closed)>.72)
     assert.ok(index.quaternion.angleTo(first)>.66)
     const local=new T.Vector3()
     for(let i=0;i<glove.geometry.attributes.position.count;i+=31){
       glove.getVertexPosition(i,local)
       assert.ok(Number.isFinite(local.length())&&local.length()<400)
     }
     for(let j=0;j<90;j++)fit(j/90)
     fit(0)
     assert.ok(index.quaternion.angleTo(first)<1e-5)
     assert.ok(left.position.distanceTo(home)<1e-5)
   }
   let disposed=0
   for(const s of [glove,grip]){
     s.skeleton.computeBoneTexture()
     s.skeleton.boneTexture.addEventListener('dispose',()=>disposed++)
   }
   release(rig);release(model)
   assert.equal(disposed,2)
 }
})
