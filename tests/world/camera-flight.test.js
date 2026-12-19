import test from 'node:test'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import * as T from 'three'
import {decodeFlight,flightLayer} from '../../src/ar/flight.js'
import {motor,hardpoint} from '../../src/ar/wing.js'
import {release} from '../../src/world/stream.js'

const raw=await readFile(new URL('../../public/camera-drone.glb',import.meta.url))
const template=await decodeFlight(raw.buffer.slice(raw.byteOffset,raw.byteOffset+raw.length))
test('the Blender Wisp rig has a low-detail body and two levels of detachable fan blades',()=>{
 assert.ok(raw.length<115000)
 const {Wisp,WispLite,Rotor,RotorLite}=template
 assert.ok(Wisp.index.count/3<=5700)
 assert.ok(WispLite.index.count/3<=1150)
 assert.ok(Rotor.index.count/3<=500)
 assert.ok(RotorLite.index.count/3<=170)
 for(const geo of [Wisp,WispLite,Rotor,RotorLite]){
  geo.computeBoundingBox()
  assert.ok(geo.attributes.color.normalized&&geo.attributes.normal.array.every(Number.isFinite))
  assert.ok(geo.boundingBox.max.x<=78&&geo.boundingBox.min.x>=-78)
 }
 assert.ok(Rotor.boundingBox.max.x<18)
})
test('ten Wisp companions share two opaque draws and one shutter pass, rotate opposite blades, switch detail and cull stale units',()=>{
 const scene=new T.Scene(),camera=new T.PerspectiveCamera(61,2,.04,160)
 const layer=flightLayer(scene,template)
 const pilots=Array.from({length:10},(_,id)=>({id,x:id-4.5,y:1,z:6,size:.55,ally:id%2===0,tier:id%6,kind:'wing'}))
 layer.update(pilots,camera,50,true,true)
 const [near,far,rotors,farFans,blur]=scene.children[0].children
 assert.equal(layer.count,10)
 assert.ok(near.isInstancedMesh&&near.visible&&!far.visible&&rotors.visible)
 assert.equal(rotors.count,20)
 assert.equal(blur.count,20)
 const a=new T.Color(),b=new T.Color()
 near.getColorAt(0,a);near.getColorAt(1,b)
 assert.ok(!a.equals(b))
 const angles=()=>{
   const frame=new T.Matrix4(),blade=new T.Matrix4(),q=new T.Quaternion()
   near.getMatrixAt(0,frame)
   return [0,1].map(i=>{
     rotors.getMatrixAt(i,blade)
     const local=blade.premultiply(frame.clone().invert())
     q.setFromRotationMatrix(local)
     return new T.Euler().setFromQuaternion(q,'YXZ').y
   })
 }
 const before=angles()
 layer.update(pilots,camera,60,true,true)
 const after=angles()
 assert.ok(Math.abs(after[0]-before[0]+.57)<1e-5)
 assert.ok(Math.abs(after[1]-before[1]-.57)<1e-5)
 layer.update(pilots,camera,75,true,false)
 assert.ok(!near.visible&&far.visible&&far.count===10)
 assert.ok(!rotors.visible&&!blur.visible&&farFans.count===20)
 layer.update([...pilots,{...pilots[0],z:75}],camera,80,true,true)
 assert.equal(near.count,10)
 assert.equal(far.count,1)
 layer.update(pilots,camera,100,false,true)
 assert.ok(!blur.visible)
 const still=rotors.instanceMatrix.array.slice()
 layer.update(pilots,camera,200,false,true)
 assert.deepEqual(rotors.instanceMatrix.array,still)
 camera.rotation.y=Math.PI
 layer.update(pilots,camera,210,true,true)
 assert.ok(!near.visible&&!far.visible&&!rotors.visible)
 layer.update([],camera,220,true,true)
 assert.equal(layer.count,0)
 release(scene)
})
test('fan phases spool smoothly, coast to rest, and are independent of render cadence',()=>{
 const wing={born:1000,returnAt:3500}
 assert.deepEqual(motor(wing,1000),{phase:0,power:0})
 assert.equal(motor(wing,1155).power,.5)
 assert.equal(motor(wing,1310).power,1)
 assert.equal(motor(wing,3880).power,.5)
 assert.equal(motor(wing,4260).power,0)
 let last=0
 for(let i=1000;i<=4800;i+=11){
  const {phase,power}=motor(wing,i)
  assert.ok(phase>=last-1e-9&&power>=0&&power<=1)
  last=phase
 }
 assert.ok(Math.abs(motor(wing,4260).phase-last)<1e-9)
})
test('the two server launch points coincide with the rendered ports through turn and bank',()=>{
 const scene=new T.Scene(),camera=new T.PerspectiveCamera(63,2,.04,160)
 const layer=flightLayer(scene,template)
 const wing={id:12,x:1.2,y:.72,z:3.7,size:.55,kind:'wing',team:0,tier:5}
 const pose=new T.Matrix4()
 for(let a=-3.1;a<3.14;a+=.15){
   Object.assign(wing,{heading:a,tilt:.8*Math.sin(a),bank:.29*Math.cos(3*a)})
   layer.update([wing],camera,2700,true,true)
   scene.children[0].children[0].getMatrixAt(0,pose)
   for(const side of [-1,1]){
     const p=hardpoint(wing,side)
     const v=new T.Vector3(side*19,-15,29).applyMatrix4(pose)
     assert.ok(v.distanceTo(new T.Vector3(p.x,p.y,-p.z))<1e-6)
   }
 }
 release(scene)
})
