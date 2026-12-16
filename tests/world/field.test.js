import test from 'node:test'
import assert from 'node:assert/strict'
import {battlefieldSmoke} from '../../src/field/smoke.js'
import {fieldMotion} from '../../src/field/motion.js'
import {Spring,angleDelta} from '../../src/field/springs.js'
import {bearing,relative} from '../../src/field/compass.js'
import {IR_SPECS,generateIR} from '../../src/field/acoustics.js'
import {Rng} from '../../src/field/rng.js'
import {createGradeLut} from '../../src/field/grade.js'
import {fieldFinish} from '../../src/field/film.js'
import * as T from 'three'

test('compass wraps across north and maintains the shorter turn',()=>{
 assert.equal(bearing(-Math.PI/2),270)
 assert.equal(bearing(4*Math.PI),0)
 assert.equal(relative(1,359),2)
 assert.equal(relative(355,4),-9)
 assert.ok(Math.abs(angleDelta(Math.PI-.02,-Math.PI+.02)-.04)<1e-8)
})

test('sight transition is monotone and frame-rate independent at 30, 60, 90 and 120 Hz',()=>{
 const samples=[30,60,90,120].map(fps=>{
   const s=new Spring(6.6,1)
   s.target=1
   let sample
   for(let i=1;i<=fps;i++){
     const old=s.value
     assert.ok(s.step(1/fps)>=old&&s.value<=1)
     if(i===fps/10)sample=s.value
   }
   assert.equal(s.value,1)
   s.target=0
   assert.ok(s.step(.1)<.1)
   return sample
 })
 assert.ok(Math.min(...samples)>.9)
 assert.ok(Math.max(...samples)-Math.min(...samples)<1e-6)
})

test('travel controls foot contacts and landing independently of visual motion',()=>{
 for(const fps of [30,60,120]){
   const rig=fieldMotion(),p={stride:0,pitch:0,yaw:0,grounded:true,vy:0,gait:'sprint'}
   const frame=(moving=true,ads=0,shot=false,animate=true)=>
     rig.update(1/fps,p,{side:0},ads,shot,animate,moving)
   const contacts=[]
   for(let i=0;i<=fps;i++){
     p.stride=i/fps*Math.PI*2.1
     const pose=frame()
     if(pose.foot)contacts.push(pose.foot)
   }
   assert.deepEqual(contacts,[1,-1])
   assert.ok(frame().gap>10)
   p.grounded=false;p.vy=-6;frame()
   p.grounded=true;p.vy=0
   assert.equal(frame().land,.75)
   assert.equal(frame().land,0)
   p.stride=Math.PI*3.1
   const off=frame(true,0,true,false)
   assert.equal(off.foot,1)
   assert.deepEqual([off.x,off.y,off.z,off.roll,off.gap],[0,0,0,0,5.5])
   frame(false)
   p.stride+=15
   assert.equal(frame().foot,0)
   rig.reset()
   assert.equal(frame().gap,5.5)
   assert.ok(frame(true,0,true).gap>5.5)
   for(let i=0;i<fps*2;i++)frame()
   assert.ok(Math.abs(frame().gap-5.5)<1e-5)
 }
})

test('aiming attenuates turn sway while keeping simulated pose intact',()=>{
 const aim=fieldMotion(),hip=fieldMotion()
 const p={pitch:0,yaw:0,grounded:true,stride:0}
 for(let i=0;i<15;i++){
   p.yaw+=.05
   const old={...p}
   const go=(rig,ads)=>rig.update(1/60,p,{side:0},ads,false,true,true)
   const x=go(hip,0).x
   const aimed=go(aim,1).x
   if(i===0)assert.equal(aimed,0)
   else assert.ok(Math.abs(aimed)<Math.abs(x)*.15)
   assert.deepEqual(p,old)
 }
})

test('each acoustic space has a deterministic decorrelated stereo response bounded at 0.42',()=>{
 const ctx={
   sampleRate:24000,
   createBuffer(numberOfChannels,length){
     const data=Array.from({length:numberOfChannels},()=>new Float32Array(length))
     return {numberOfChannels,length,getChannelData:c=>data[c]}
   }
 }
 for(const spec of Object.values(IR_SPECS)){
   const build=()=>generateIR(ctx,new Rng(4382),spec)
   const ir=build(),l=ir.getChannelData(0),r=ir.getChannelData(1)
   assert.equal(ir.length,Math.floor(spec.seconds*ctx.sampleRate))
   assert.deepEqual(build().getChannelData(0),l)
   assert.notDeepEqual(l,r)
   let peak=0
   for(const channel of [l,r])for(const value of channel)peak=Math.max(peak,Math.abs(value))
   assert.ok(Math.abs(peak-.42)<1e-6)
 }
})

test('mobile grade is bounded, opaque and monotonic on the grey ramp',()=>{
 const {size,texture}=createGradeLut()
 const {data}=texture.image
 assert.equal(size,17)
 assert.equal(data.byteLength,17**3*4)
 for(let c=0;c<3;c++){
   let previous=-1
   for(let i=0;i<size;i++){
     const j=4*i*(size*size+size+1)
     assert.equal(data[j+3],255)
     assert.ok(data[j+c]>=previous)
     previous=data[j+c]
   }
   assert.ok(data[c]<32&&previous>225)
 }
 texture.dispose()
})

test('field finish preserves painted kits and changes default materials once at assembly',()=>{
 const geo=new T.BufferGeometry()
 const color=new T.Float32BufferAttribute([.1,.4,.8],3)
 geo.setAttribute('color',color)
 const mesh=new T.Mesh(geo,new T.MeshStandardMaterial({vertexColors:true}))
 const original=color.array.slice()
 fieldFinish(mesh,{skin:1,tier:1})
 assert.deepEqual(color.array,original)
 fieldFinish(mesh,{skin:0,tier:0})
 assert.notDeepEqual(color.array,original)
 assert.ok(mesh.material.metalness>.5)
 geo.dispose();mesh.material.dispose()
})

test('impact smoke is pooled, deduplicated and released when a match ends',t=>{
 // Keep the real Three.js geometry. Replace browser image loading in Node.
 if(!globalThis.window){
   globalThis.window={}
   t.after(()=>{delete globalThis.window})
 }
 const mist=new T.Texture(),scene=new T.Scene()
 let released=false
 mist.addEventListener('dispose',()=>{released=true})
 t.mock.method(T.TextureLoader.prototype,'load',()=>mist)
 const fx=battlefieldSmoke(scene)
 const quality={economical:false,current:{particles:1}}
 const game={t:0,district:'palma'}
 const events=[{type:'burst',n:1,x:0,y:2,z:1,kind:'wing'}]
 const step=(motion=true)=>fx.update(game,events,null,quality,motion)
 step()
 assert.equal(fx.count,6)
 assert.equal(scene.children.length,1)
 const batch=scene.children[0],layers=batch.geometry.getAttribute('layer')
 const angle=layers.getX(0)
 step()
 assert.equal(fx.count,6)
 events.push({...events[0],n:2})
 step()
 assert.equal(fx.count,12)
 assert.equal(layers.getX(0),angle)
 for(let n=3;n<200;n++)events.push({...events[0],n})
 step()
 assert.equal(batch.geometry.instanceCount,36)
 assert.equal(scene.children.length,1)
 step(false)
 assert.equal(batch.visible,false)
 quality.economical=true
 step()
 assert.equal(batch.visible,false)
 quality.economical=false
 game.t=2401
 step()
 assert.equal(fx.count,0)
 fx.dispose()
 assert.equal(scene.children.length,0)
 assert.equal(released,true)
})
