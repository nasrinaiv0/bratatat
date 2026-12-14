import test from 'node:test'
import assert from 'node:assert/strict'
import {districts} from '../../districts.js'
import {network,lanePoint,signalAt,signalPeriod} from '../../src/traffic/routes.js'
import {startTraffic,trafficStep,overlaps} from '../../src/traffic/flow.js'
import {obstructed} from '../../src/physics/urban.js'

test('Signal interlock, pedestrian windows and protected turns',()=>{
 for(let junction=0;junction<9;junction++){
   const colors=new Set()
   let walk=0,turn=0
   for(let t=0;t<signalPeriod;t+=50){
     const a=signalAt(junction,0,t),b=signalAt(junction,1,t)
     colors.add(a.main);walk+=a.walk;turn+=a.arrow
     assert.ok(!(a.arrow&&a.walk))
     if(a.main==='green'||a.arrow)assert.ok(b.main==='red'&&!b.arrow&&!b.walk)
     if(b.main==='green'||b.arrow)assert.ok(a.main==='red'&&!a.arrow&&!a.walk)
     if(a.walk)assert.equal(a.main,'green')
     assert.deepEqual(a,signalAt(junction,0,t+signalPeriod))
   }
   assert.equal(colors.size,3)
   assert.ok(walk>60&&turn>25)
   assert.equal(signalAt(junction,0,5000,'destroyed').main,'off')
 }
})
for(const zone of Object.values(districts).filter(z=>z.urban)){
 test(zone.area+' has closed, traversable lane loops and aligned junctions',()=>{
   const {tracks,nodes}=network(zone)
   assert.equal(nodes.length,9)
   assert.equal(startTraffic(zone,0).cars.length,0)
   for(const path of tracks){
     let prev=lanePoint(path,0)
     for(let s=.28;s<path.length+.26;s+=.28){
       const pt=lanePoint(path,s)
       assert.ok(Math.hypot(pt.x-prev.x,pt.z-prev.z)<=.28001)
       assert.ok(!obstructed(zone,pt.x,pt.z,.5),`lane ${path.id} @ ${pt.x}, ${pt.z} intersects a wall`)
       prev=pt
     }
     for(const mark of path.stops){
       assert.ok(mark.end>mark.s)
       const point=lanePoint(path,mark.s),node=nodes[mark.node]
       const across=mark.axis?Math.abs(point.x-node.x)-node.width:Math.abs(point.z-node.z)-node.depth
       assert.ok(Math.abs(across-4.95)<.001)
     }
   }
 })
 for(const density of [1,2,3])test(zone.area+' 180s traffic, density '+density,t=>{
   const g={flow:startTraffic(zone,density),players:[],vehicles:[],t:0}
   const cars=g.flow.cars,distances=cars.map(()=>0)
   let passed=0,wait=0,blink=0,braking=0
   for(;g.t<180000;g.t+=100){
     trafficStep(g,zone,100,(v,m,s)=>{
       assert.ok(m.bend<0?s.arrow:s.main==='green',`early crossing ${v.id} at ${g.t}`)
       passed++
     })
     for(let i=0;i<cars.length;i++){
       const v=cars[i]
       if(v.waiting==='signal')wait++
       if(v.turn)blink++
       if(v.brake)braking++
       distances[i]+=v.v*.1
       for(let j=i+1;j<cars.length;j++)assert.equal(overlaps(v,cars[j],0),false)
     }
   }
   assert.ok(distances.every(d=>d>95),'All cars leave their starting block')
   assert.ok(passed>50&&wait&&blink&&braking)
   t.diagnostic(`${cars.length} vehicles • ${passed} entries • ${Math.round(Math.min(...distances))} m shortest journey`)
 })
}
