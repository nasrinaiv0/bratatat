import fleet from './fleet.json' with {type:'json'}
import {network,lanePoint,nearestLine,signalAt} from './routes.js'
import {obstructed} from '../physics/urban.js'
export {fleet}

const clamp=(n,a,b)=>Math.min(b,Math.max(a,n))
const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z)
const forward=(a,b)=>((b.x-a.x)*Math.sin(a.yaw)+(b.z-a.z)*Math.cos(a.yaw))
const side=(a,b)=>Math.abs((b.x-a.x)*Math.cos(a.yaw)-(b.z-a.z)*Math.sin(a.yaw))
const dims=v=>fleet[v.model]
// A separating-axis test handles angled bodies in intersections, including buses.
export function overlaps(a,b,margin=.11){
 const A=dims(a),B=dims(b)
 const angle=a.yaw-b.yaw,c=Math.abs(Math.cos(angle)),s=Math.abs(Math.sin(angle))
 return forwardAbs(a,b)<(A.length+B.length*c+B.width*s)*.5+margin&&
   side(a,b)<(A.width+B.width*c+B.length*s)*.5+margin&&
   forwardAbs(b,a)<(B.length+A.length*c+A.width*s)*.5+margin&&
   side(b,a)<(B.width+A.width*c+A.length*s)*.5+margin
}
const forwardAbs=(a,b)=>Math.abs(forward(a,b))
export function hitsVehicle(flow,x,z,r=.4,skip=-1){
 if(!flow)return false
 for(const v of flow.cars){
  if(v.id===skip||Math.abs(x-v.x)>6||Math.abs(z-v.z)>6)continue
  const body=dims(v)
  if(side(v,{x,z})<body.width*.5+r&&forwardAbs(v,{x,z})<body.length*.5+r)return true
 }
 return false
}
function onRoad(cars,paths,route,model,index,seed){
 const path=paths[route]
 for(let i=0;i<35;i++){
  const m=path.stops[(index+i)%path.stops.length]
  const cursor=(m.s-(seed+7*(i%4))+path.length)%path.length
  const pos=lanePoint(path,cursor)
  if(cars.some(o=>dist(pos,o)<8.4))continue
  if(path.stops.some(h=>cursor>=h.s&&cursor<h.end+5.2))continue
  const {mark,distance}=nearestLine(path,cursor)
  const v={id:cars.length,model,route,s:cursor,v:3.1,roll:0,...pos,turn:distance<15?mark.bend:0}
  cars.push(v)
  return
 }
}
export function startTraffic(zone,density=1){
 if(!zone?.urban)return null
 const {tracks}=network(zone),cars=[]
 // Initial stop line positions deliberately include a waiting approach
 // and an open lane. No vehicle materializes within the junction.
 const layout=[
  [2,0,1,7],[3,5,1,11],[0,1,2,17],[6,4,0,8],[8,3,2,16],
  [1,2,1,16],[4,5,1,6],[11,6,2,17],[9,7,3,8],[5,2,3,14],
  [12,0,2,8],[10,4,2,13],[7,1,1,22],[3,0,4,14],[8,4,4,13],
  [9,3,6,8],[2,6,4,6],[13,5,3,13],[6,1,3,6],[0,4,5,14]
 ]
 for(const line of layout.slice(0,[0,7,12,20][clamp(Math.trunc(density)||0,0,3)]))onRoad(cars,tracks,...line)
 return {cars,stage:'normal',time:0}
}
function roadClear(g,zone,car,position){
 const spec=dims(car),r=spec.width*.47
 const sin=Math.sin(position.yaw),cos=Math.cos(position.yaw)
 for(const k of [-1,0,1]){
   const x=position.x+k*(spec.length*.45-r*.3)*sin,z=position.z+k*(spec.length*.45-r*.3)*cos
   if(obstructed(zone,x,z,r))return false
 }
 const blockedBy=g.players.some(p=>p.hp&&p.vehicle<0&&p.y<2&&side(position,p)<r+.46&&forwardAbs(position,p)<spec.length/2+.47)
 if(blockedBy)return false
 return !g.flow.cars.some(other=>other!==car&&dist(position,other)<9&&overlaps({...position,model:car.model},other))
}
export function trafficStep(g,zone,elapsed,notify){
 const flow=g.flow
 if(!flow?.cars.length)return
 const dt=elapsed/1000
 const {cars,stage}=flow,paths=network(zone).tracks
 const bodies=[...cars,...g.vehicles,...g.players]
 for(const v of cars){
   const spec=dims(v),length=spec.length*.5
   if(v.damaged||v.parked){v.v=0;v.brake=true;continue}
   const path=paths[v.route]
   let wanted=(stage==='evacuation'?10.7:8.1)+(v.id%4)*.64
   let halt=Infinity,reason=''
   const hold=(d,why)=>{if(d<halt){halt=Math.max(0,d);reason=why}}
   // A token stays with the vehicle until its rear has cleared the junction.
   if(v.pass&&v.s>v.pass.until){delete v.pass;v.turn=0}
   const {mark,distance}=nearestLine(path,v.s)
   const gap=distance-length
   if(!v.pass){
     v.turn=gap<14?mark.bend:0
     if(gap<26){
       const sig=signalAt(mark.node,mark.axis,g.t,stage)
       const green=mark.bend<0?sig.arrow:sig.main==='green'
       const occupied=cars.some(o=>o!==v&&o.pass?.node===mark.node)
       if(!green||occupied)hold(gap-.26,occupied?'yield':sig.main==='off'?'closed':'signal')
       if(stage==='combat'&&mark.node===4)hold(gap-1.1,'divert')
     }
   }
   if(v.turn)wanted=Math.min(wanted,5.6)
   // Follow the lane, accounting for stationary drivers and the other
   // player's parked vehicle. Only a conflict ahead requires braking.
   for(const other of bodies){
      if(other===v||other.hp===0||other.vehicle>=0||other.y>2)continue
      const d=forward(v,other)
      if(d<=0||d>23)continue
      const model=dims(other)
      const w=model?.width??(other.hp?.88:1.95)
      if(side(v,other)>spec.width*.5+w*.5+.16)continue
      const half=model?model.length*.5:other.hp?.54:2.16
      if(!model||Math.cos(v.yaw-other.yaw)>.56)
         hold(d-length-half-.92,'following')
   }
   const prev=v.v,goal=Math.min(wanted,Math.sqrt(2*4.2*halt))
   const speed=clamp(goal,Math.max(0,prev-5*dt),prev+2.43*dt)
   const delta=Math.min(speed*dt,halt)
   const next=v.s+delta
   const pos=lanePoint(path,next)
   if(delta>.0001&&roadClear(g,zone,v,pos)){
     const wrap=next>=path.length
     if(!v.pass&&gap<=delta+.00001){
       const until=mark.end+length+.45+(mark.s<v.s?path.length:0)
       v.pass={node:mark.node,until}
       notify?.(v,mark,signalAt(mark.node,mark.axis,g.t,stage))
     }
     v.v=speed
     v.s=next%path.length
     v.roll=(v.roll+delta/spec.axles[2])%(2*Math.PI)
     if(wrap&&v.pass)v.pass.until-=path.length
     Object.assign(v,pos)
   }else v.v=0
   v.brake=v.v<prev-.01||v.v<.2
   v.waiting=v.v<.2?(reason||'occupied'):''
 }
}
export function stepTraffic(g,zone){
 if(!g.flow)return
 // Fixed-rate traffic independent of display rate. Simulation is owned
 // by the match host, never by an individual player's graphics settings.
 while(g.flow.time+100<=g.t){
   g.flow.time+=100
   trafficStep(g,zone,100)
 }
}
