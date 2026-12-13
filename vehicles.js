import {hitsVehicle} from './src/traffic/flow.js'
import {insideShop} from './src/physics/urban.js'
import {blocked,mapOf,inTransit} from './districts.js'
import {posture} from './movement.js'

export const motors=[
 {name:'Pulse GT',type:'Car',speed:24,turn:1.89,width:.98},
 {name:'Comet',type:'Bike',speed:27,turn:2.57,width:.5},
 {name:'Harana',type:'Jeepney',speed:19,turn:1.6,width:1},
 {name:'Tamaraw',type:'ATV',speed:21,turn:2.24,width:.81}
]
export function park(g){
 const city=mapOf(g)
 g.vehicles=[]
 for(const p of g.players){
  p.vehicle=-1
  if(!city)continue
  const side=p.id<2?-1:1
  const angle=p.yaw
  const x=p.x+Math.cos(angle)*side*(city.urban?4.48:3.56)+Math.sin(angle)*1.8
  const z=p.z-Math.sin(angle)*side*3.56+Math.cos(angle)*1.8
  if(!blocked(city,x,z,.95)&&!hitsVehicle(g.flow,x,z,1.7))g.vehicles.push({id:p.id,type:p.look.vehicle,x,z,yaw:angle,driver:-1,speed:0})
 }
}
export function nearest(g,p){
 return g.vehicles.filter(v=>v.driver<0&&Math.hypot(v.x-p.x,v.z-p.z)<5).sort((a,b)=>Math.hypot(a.x-p.x,a.z-p.z)-Math.hypot(b.x-p.x,b.z-p.z))[0]
}
export function stopDriving(g,p){
 const v=g.vehicles.find(v=>v.driver===p.id)
 if(!v)return
 v.driver=-1;v.speed=0;p.vehicle=-1
 for(const side of [-2,2]){
  const x=v.x+side*Math.cos(v.yaw),z=v.z-side*Math.sin(v.yaw),city=mapOf(g)
  if(!blocked(city,x,z)&&Math.abs(x-city.x)<=city.limit&&Math.abs(z-city.z)<=city.limit){
   p.x=x;p.z=z;break
  }
 }
 p.y=0;p.pitch=0
}
export function ride(g,p){
 if(!g.district||p.hp<=0||inTransit(g)||g.over||!p.grounded)return
 if(p.vehicle>=0){stopDriving(g,p);return}
 if(p.y>.5||insideShop(mapOf(g),p.x,p.z))return
 let v=nearest(g,p)
 if(!v){
  // Summon the selected vehicle where the pilot is standing. Only an
  // unoccupied vehicle can be moved, so a teammate cannot be ejected.
  v=g.vehicles.find(v=>v.id===p.id)
  if(v&&v.driver>=0||blocked(mapOf(g),p.x,p.z,motors[p.look.vehicle].width))return
  if(!v){v={id:p.id,type:p.look.vehicle};g.vehicles.push(v)}
  Object.assign(v,{x:p.x,z:p.z,yaw:p.yaw})
 }
 Object.assign(p,posture(),{x:v.x,z:v.z,y:.65,yaw:v.yaw,pitch:0,vehicle:v.id})
 v.driver=p.id;v.speed=0
}
export function drive(p,v,input,city,dt,g){
 if(!v)return
 const m=motors[v.type],seconds=dt/1000
 const desired=input.fwd*m.speed*(input.fwd<0?.53:1)
 const boost=desired*v.speed<0?7:input.fwd?2.25:4.65
 v.speed+=(desired-v.speed)*(1-Math.exp(-seconds*boost))
 if(Math.abs(v.speed)<.02)v.speed=0
 v.yaw+=input.side*seconds*m.turn*(v.speed<0?-1:1)*(.45+.55*Math.min(1,Math.abs(v.speed)/7))
 v.yaw=Math.atan2(Math.sin(v.yaw),Math.cos(v.yaw))
 p.yaw=v.yaw
 p.pitch=0
 const x=v.x+v.speed*seconds*Math.sin(v.yaw)
 const z=v.z+v.speed*seconds*Math.cos(v.yaw)
 const front=m.width*1.14*Math.sign(v.speed)
 const nx=x+Math.sin(v.yaw)*front,nz=z+Math.cos(v.yaw)*front
 if(blocked(city,x,z,m.width)||blocked(city,nx,nz,m.width)||hitsVehicle(g?.flow,nx,nz,m.width)||insideShop(city,nx,nz)||g?.vehicles.some(other=>other!==v&&Math.hypot(other.x-nx,other.z-nz)<1.9)||Math.abs(x-city.x)>city.limit||Math.abs(z-city.z)>city.limit)v.speed*=.08
 else{v.x=p.x=x;v.z=p.z=z}
 p.y=.61;p.gait='ride'
}

