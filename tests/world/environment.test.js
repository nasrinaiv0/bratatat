import test from 'node:test'
import assert from 'node:assert/strict'
import {sunAt,phaseAt,saturation} from '../../src/rendering/solar.js'
import {crown,scaleOf} from '../../src/rendering/spray.js'
import {sampleSwell} from '../../src/rendering/hydro.js'
import impact from '../../src/rendering/impact.json' with {type:'json'}

for(const city of ['davao','bgc']){
 test(city+' sky has a normalized east-to-west sun and a continuous day boundary',()=>{
   const world={city}
   for(let i=0;i<96;i++){
     const {x,y,z}=sunAt(world,i/4)
     assert.ok(Math.abs(Math.hypot(x,y,z)-1)<1e-6)
   }
   assert.ok(sunAt(world,7).x>.8)
   assert.ok(sunAt(world,17).x<-.8)
   assert.ok(sunAt(world,12).y>.95)
   assert.ok(sunAt(world,0).y<-.95)
   const a=phaseAt(world,479999),b=phaseAt(world,0)
   assert.ok(Math.abs(a.dir.y-b.dir.y)<.0001)
   assert.equal(a.from,b.from)
 })
}
test('street wetness accumulates faster than it evaporates, independent of tick rate',()=>{
 const wet=saturation(0,1,2)
 assert.ok(wet>0&&wet<1)
 assert.ok(1-saturation(1,0,2)<wet)
 assert.ok(Math.abs(wet-saturation(saturation(0,1,1),1,1))<1e-7)
})
test('wind-driven surface moves, responds to storms and has stable phase',()=>{
 const at=(t,wind)=>sampleSwell(13.2,6.9,t,wind)
 assert.ok(Number.isFinite(at(10,.6)))
 assert.notEqual(at(10,.6),at(11,.6))
 assert.notEqual(at(10,.6),at(10,1))
 assert.ok(Math.abs(at(10,.6)-at(10.001,.6))<.03)
})
test('simulated water has measured samples and a bounded impact envelope',()=>{
 assert.equal(impact.solver,'FLIP')
 assert.ok(impact.samples.length>=18&&impact.samples.every((v,i)=>v[0]===i+1&&v[1]>8))
 for(let j=0;j<=100;j++)assert.ok(crown(j/100).every(n=>n>=0&&n<=1))
 assert.equal(crown(1)[0],0)
 assert.equal(scaleOf(1,10,0),0)
 const small=scaleOf(.2,3,.01)
 assert.ok(small>0&&small<scaleOf(.2,5,.01))
 assert.ok(small<scaleOf(3,3,.8))
 assert.ok(scaleOf(100,100,.8)<=4.5)
})

import * as T from 'three'
import {weather} from '../../src/rendering/weather.js'
test('switches through an interrupted downpour and day cycle without light or rain jumps',()=>{
 const scene=new T.Scene(),root=new T.Group()
 scene.add(root,new T.HemisphereLight(),new T.DirectionalLight())
 const climate=weather(scene,root,{shadowMap:{}},{current:{detail:0},economical:true},'day',{city:'bgc'})
 const tick=(t,name)=>climate.update(new T.Vector3(),t,name)
 tick(0,'day')
 tick(100,'downpour')
 for(let t=200;t<=1300;t+=100)tick(t,'downpour')
 const rain=climate.u.rainfall.value
 assert.ok(rain>0&&rain<1)
 const before=climate.u.sun.value.clone()
 tick(1400,'cycle')
 assert.equal(climate.u.rainfall.value,rain)
 assert.ok(climate.u.sun.value.distanceTo(before)<1e-5)
 for(let t=1500;t<=4500;t+=100)tick(t,'cycle')
 assert.equal(climate.u.rainfall.value,0)
 assert.ok(climate.u.wet.value>0)
 tick(4600,'rain')
 assert.equal(climate.u.rainfall.value,0)
 climate.destroy()
})
