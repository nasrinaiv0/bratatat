import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {createGame,createPilot,deploy,dronePower,step} from '../../rules.js'
import {salvoSize,wingRounds,hardpoint} from '../../src/ar/wing.js'
import {pulseLayer} from '../../src/rendering/pulses.js'
import {release} from '../../src/world/stream.js'

const pair=role=>createGame('camera',[createPilot(0,0,0,role),createPilot(1,1,0,3)],'',{playlist:'support'})
test('escorts can intercept virtual drones but cannot acquire or hit a camera pilot',()=>{
 for(const role of [0,1,5]){
   const g=pair(role),[p,v]=g.players
   assert.ok(deploy(g,p))
   step(g,1050)
   assert.equal(g.events.filter(e=>e.type==='zap').length,0)
   assert.equal(p.wing.ammo,wingRounds(role,1))
   assert.ok(deploy(g,v))
   const shots=[]
   for(let time=0;time<535;time+=25){
     step(g,25)
     for(const e of g.events.filter(e=>e.type==='zap'&&e.t===g.t)){
       const a=hardpoint(p.wing,e.port)
       for(const key of ['x','y','z'])assert.equal(a[key],e[key])
       assert.equal(e.port,shots.length%2?-1:1)
       shots.push(e.shot)
     }
   }
   const contacts=g.events.filter(e=>e.auto&&e.to===v.wing.id)
   assert.equal(shots.length,salvoSize(role))
   assert.equal(new Set(shots).size,shots.length)
   assert.equal(p.wing.ammo,wingRounds(role,1)-shots.length)
   assert.equal(contacts.length,shots.length)
   assert.equal(contacts.reduce((n,o)=>n+o.dmg,0),dronePower(role)+2)
   assert.equal(v.wing.hp,150-dronePower(role)-2)
   assert.equal(v.hp,100)
   assert.equal(v.armor,100)
   assert.equal(p.hits||0,0)
   v.flight=0
   step(g,1750)
   assert.ok(!g.events.some(e=>e.type==='zap'))
 }
})

test('one confirmed packet can launch and land a shot, repeated snapshots do not duplicate its sparks',()=>{
 const scene=new T.Scene(),effects=pulseLayer(scene)
 const g=pair(0),[p]=g.players
 const a={n:1,t:1000,type:'zap',from:0,team:0,shot:44,x:1,y:.6,z:2}
 const b={n:2,t:1050,type:'hit',shot:44,auto:true,contact:{x:-.5,y:1.1,z:4},to:51}
 const events=[a,b]
 g.t=1070
 effects.update(g,p,events,true,1)
 const mesh=scene.children[0]
 assert.equal(scene.children.length,1)
 assert.ok(mesh.geometry.isInstancedBufferGeometry)
 assert.ok(effects.drone>=1&&effects.contacts===1)
 const first=effects.count
 assert.ok(first>6&&first<20)
 assert.ok(mesh.geometry.attributes.head.array.every(Number.isFinite))
 effects.update(g,p,events,true,1)
 assert.equal(effects.count,first)
 g.t+=70
 effects.update(g,p,events,true,1)
 assert.equal(effects.contacts,1)
 effects.update(g,p,events,false,1)
 assert.equal(effects.count,0)
 g.t+=700
 effects.update(g,p,events,true,1)
 assert.equal(effects.count,0)
 assert.ok(!mesh.visible)
 release(scene)
})

test('live pulses clip to their actual flight, including reduced motion and late joins',()=>{
 const g=pair(5),[p]=g.players,scene=new T.Scene(),fx=pulseLayer(scene)
 g.t=2100
 g.bolts=[{type:'wing',born:2030,from:p.id,team:p.team,x:0,y:.42,z:1,vx:.01,vy:.002,vz:.035}]
 fx.update(g,p,[],true,.5,20)
 assert.equal(fx.count,1)
 const {tail,head}=scene.children[0].geometry.attributes
 assert.ok(Math.abs(head.getX(0)+.05)<.0001)
 assert.ok(Math.abs(tail.getX(0)+.44)<.0001)
 fx.update(g,p,[],false,1,25)
 assert.equal(fx.count,1)
 assert.equal(head.getX(0),tail.getX(0))
 g.bolts=[]
 fx.update(g,p,[{n:77,type:'burst',t:2075,shot:512,contact:{x:0,y:.4,z:3}}],true,.3)
 assert.ok(fx.contacts===1&&fx.drone===0)
 const events=Array.from({length:154},(_,i)=>({n:100+i,type:'burst',t:2100,shot:1000+i,contact:{x:1,y:1,z:2}}))
 fx.update(g,p,events,true,1.5)
 assert.equal(fx.count,384)
 assert.ok(head.array.every(Number.isFinite))
 release(scene)
})
