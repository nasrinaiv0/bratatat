import assert from 'node:assert/strict'
import test from 'node:test'
import * as T from 'three'
import {chaseRay} from '../../src/physics/chase.js'
import {handle,memoryStore} from '../../rooms.js'
import {mapOf} from '../../districts.js'
import {blaster} from '../../models.js'
import {createGame,createPilot,fire,step} from '../../rules.js'
import {entry,focalPixels,screenRay,zoomFov} from '../../src/physics/reticle.js'
import {viewRig} from '../../src/rendering/first-person.js'
import {volumeGrid,wallFraction} from '../../src/physics/urban.js'

const near=(a,b,epsilon=1e-6)=>assert.ok(Math.abs(a-b)<epsilon,a+' vs '+b)
const project=(camera,p,w,h)=>{
 const v=p.clone().project(camera)
 return {x:w*(1+v.x)/2,y:h*(1-v.y)/2}
}
test('All seven model axes and visible lips meet the crosshair with both end profiles',()=>{
 const aim=viewRig()
 for(let base=0;base<7;base++)for(const silencer of [false,true]){
   const model=blaster({base,tier:1},{scope:true,silencer,laser:true},false)
   model.scale.setScalar((base===5?.97:1.46)/model.userData.width)
   for(const [w,h] of [[844,390],[1366,768],[960,720]])for(const [u,v] of [[.5,.5],[.25,.2],[.83,.79]]){
     const camera=new T.PerspectiveCamera(52,w/h,.01,100)
     const x=w*u,y=h*v
     for(const roll of [0,.34]){
       const tip=aim(model,camera,w,h,x,y,{x:.24,y:-.31,z:-.99,roll})
       const end=model.localToWorld(model.userData.tip.clone())
       near(end.distanceTo(tip.exit),0)
       const start=project(camera,end,w,h)
       const back=project(camera,model.localToWorld(model.userData.tip.clone().add(new T.Vector3(-124,0,0))),w,h)
       const dx=x-start.x,dy=y-start.y
       for(const o of [tip,back])near(((o.x-start.x)*dy-(o.y-start.y)*dx)/Math.hypot(dx,dy),0)
       assert.ok(Math.hypot(tip.x-x,tip.y-y)<=Math.hypot(dx,dy)+1e-6)
       assert.ok(Math.hypot(back.x-x,back.y-y)>Math.hypot(dx,dy))
     }
   }
   model.traverse(m=>{m.geometry?.dispose();m.material?.dispose()})
 }
})
test('Simulated pulses project to the selected CSS pixel at different zooms, pitches and viewport sizes',()=>{
 const g=createGame('patrol'),p=g.players[0]
 for(const [w,h] of [[844,390],[2400,1080],[960,720]])for(const zoom of [1,1.5,2,2.5,4,8]){
   const cam=new T.PerspectiveCamera(zoomFov(zoom),w/h,.041,870)
   for(const pitch of [-.97,0,.75,.97])for(const [u,v] of [[.5,.5],[.04,.06],[.97,.88],[.35,.67]]){
     const x=w*u,y=h*v
     Object.assign(p,{x:2,y:1.35,z:4,pitch,yaw:2.34,ammo:4,nextShot:0})
     Object.assign(p.input,screenRay(x,y,w,h,focalPixels(h,zoom),pitch))
     cam.position.set(p.x,p.y,-p.z);cam.rotation.set(p.pitch,-p.yaw,0,'YXZ');cam.updateMatrixWorld()
     assert.ok(fire(g,p))
     const shot=g.bolts.pop()
     for(const dt of [16,130,720]){
       const q=project(cam,new T.Vector3(shot.x+shot.vx*dt,shot.y+shot.vy*dt,-shot.z-shot.vz*dt),w,h)
       near(q.x,x);near(q.y,y)
     }
   }
 }
})
test('First contact is independent of the simulation step and selects the nearest surface',()=>{
 const a={x:0,y:0,z:0}
 near(entry(a,0,0,10,{...a,z:8},3),.5)
 near(entry(a,0,0,10,{...a,z:6},.3),.57)
 assert.equal(entry(a,0,0,1,{...a,z:-2},1),Infinity)
 const zone={grid:volumeGrid({walls:[[0,6,5,1,0,3],[0,2,5,.1,0,3]]})}
 near(wallFraction(zone,a,{...a,z:10}),.195)
 near(wallFraction(zone,{...a,z:2,y:5},{...a,z:2,y:0}),.744)
 for(const frame of [5,16,77]){
   const p=createPilot(0,0),q=createPilot(1,1)
   const g=createGame('duel',[p,q])
   Object.assign(p,{x:0,z:0,yaw:0,pitch:0})
   Object.assign(q,{x:.48,z:6})
   fire(g,p)
   for(let i=0;i<16&&!p.hits;i++)step(g,frame)
   const hit=g.events.find(e=>e.type==='hit')
   assert.ok(hit)
   near(hit.contact.x,0)
   near(hit.contact.z,6-Math.sqrt(1.22**2-.48**2))
   assert.equal(hit.shot,g.events.find(e=>e.type==='fire').shot)
 }
})
test('Ground impact records the surface instead of the previous tick',()=>{
 const g=createGame('patrol',undefined,'prism',{density:0})
 const p=g.players[0]
 p.pitch=-Math.PI/4
 fire(g,p)
 step(g,80)
 const miss=g.events.find(e=>e.type==='miss')
 near(miss.y,-1.7)
 near(miss.z,p.z+1.7)
})

test('Chase camera and pilot converge on the same point on the visible surface',()=>{
 const p={yaw:0,pitch:0,x:0,y:0,z:0}
 const eye={...p,x:.78,y:.48,z:-3.52,pitch:-.066}
 const q={x:.78,y:.48-10*Math.tan(.066),z:6.48,size:1.04}
 const ray=chaseRay(eye,p,{x:422,y:195,focal:focalPixels(390,1)},844,390,null,[q],.18,true)
 const v={x:Math.sin(ray.off)*Math.cos(ray.up),y:Math.sin(ray.up),z:Math.cos(ray.off)*Math.cos(ray.up)}
 const t=entry(p,20*v.x,20*v.y,20*v.z,q,1.22)
 near(v.x*20*t,.78)
 near((v.y*20*t-eye.y)/(v.z*20*t-eye.z),Math.tan(eye.pitch))
})

test('Room input preserves a legal wide-screen corner ray at full pitch',async()=>{
 const store=memoryStore(),key='reticle-room-check-00001'
 const {room}=await handle(store,{op:'create',key,district:'prism'})
 await handle(store,{op:'start',room,key})
 const current=store.read(room)
 current.start=Date.now()-10
 store.write(current,current.v)
 const ray=screenRay(24,8,1024,420,focalPixels(420,1),.97)
 assert.ok(Math.abs(ray.off)>1.25)
 await handle(store,{op:'input',room,key,seq:1,...ray,yaw:0,pitch:.97,fire:true})
 const input=store.read(room).game.players[0].input
 near(input.off,ray.off)
 near(input.up,ray.up)
})

test('An invisible target overlapping a BGC crate cannot take a hit through it',()=>{
 const p=createPilot(0,0),q=createPilot(1,1)
 const g=createGame('duel',[p,q],'prism',{density:0,stage:'combat'})
 const crate=mapOf(g).cover.find(x=>x.kind==='crate')
 const crouched={x:crate.x,duck:1,crouch:true,y:-.63}
 Object.assign(p,crouched,{yaw:0,z:crate.z-4})
 Object.assign(q,crouched,{z:crate.z+1.33})
 fire(g,p);step(g,120)
 const impact=g.events.find(e=>e.type==='miss')
 near(impact.z,crate.z-crate.depth*.5)
 assert.equal(q.hp,q.max)
})
