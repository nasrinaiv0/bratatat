import {floorY,quantize} from './anchors.js'
import {wingRounds} from './wing.js'

// The server and HUD query the same deck plane and the same collection disc.
// All pads are shared. The player can look down from their starting station.
export const cargo={
 ammo:{label:'Magazine',tone:0xffc661,icon:'mag',delay:14000},
 health:{label:'Med kit',tone:0x88fda4,icon:'plus',delay:25000},
 armor:{label:'Armor plate',tone:0x79d4ff,icon:'shield',delay:23000},
 cell:{label:'Shield cell',tone:0x64fae9,icon:'bolt',delay:25000},
 battery:{label:'Drone battery',tone:0xfaec85,icon:'battery',delay:19000},
 crate:{label:'Supply crate',tone:0xff9b58,icon:'box',delay:35000},
 skill:{label:'Skill charge',tone:0xc6a6ff,icon:'star',delay:28000}
}
export const padRadius=.43
export function placeSupplies(players){
 const result=[]
 // Two staggered rows keep all seven items reachable from a stationary pose.
 const pads=[['ammo',0,1.94],['health',-1.06,1.94],['armor',1.06,1.94],
   ['battery',-1.59,3.12],['cell',-.53,3.12],['skill',.53,3.12],['crate',1.59,3.12]]
 for(const p of players){
   const c=Math.cos(p.yaw),s=Math.sin(p.yaw)
   for(const [kind,side,front] of pads){
     if(result.some(o=>o.kind===kind&&Math.hypot(o.x-p.x,o.z-p.z)<3.9&&
       (o.x-p.x)*s+(o.z-p.z)*c>.8))continue
     // Prefer the two rows. Fan out when adjacent stations face one another.
     // No two collection discs can claim the same point.
     for(let k=0;k<72;k++){
       const a=Math.ceil(k/2)*.19*(k%2?-1:1),d=1.45+(Math.floor(k/14)%4)*.83
       const u=k?Math.sin(a)*d:side,v=k?Math.cos(a)*d:front
       const x=quantize(p.x+u*c+v*s),z=quantize(p.z-u*s+v*c)
       if(result.some(o=>Math.hypot(o.x-x,o.z-z)<.93)||
          players.some(o=>Math.hypot(o.x-x,o.z-z)<1))continue
       result.push({id:result.length,kind,x,z,y:floorY,ready:0})
       break
     }
   }
 }
 return result
}
export function groundPoint(p){
 if(!Number.isFinite(p.pitch)||!Number.isFinite(p.yaw)||p.pitch>-.12||p.pitch<-1.55)return
 const d=(p.y-floorY)/Math.tan(-p.pitch)
 if(!(d>0&&d<=5.5))return
 return {x:p.x+d*Math.sin(p.yaw),z:p.z+d*Math.cos(p.yaw)}
}
export function supplyAt(g,p){
 if(!p.hp||p.left||g.suspended||g.over||!g.supplies)return
 const v=groundPoint(p)
 if(!v)return
 return g.supplies.find(o=>o.ready<=g.t&&Math.hypot(o.x-v.x,o.z-v.z)<=padRadius)
}
export function needsSupply(g,p,item){
 switch(item.kind){
  case 'ammo':return p.packs<4||p.ammo<p.capacity&&!p.charge
  case 'health':return p.hp<p.max
  case 'armor':return p.armor<p.maxArmor
  case 'cell':return p.shield<g.t+1500
  case 'battery':return p.flight>g.t||p.ready>g.t
  case 'skill':return p.skillReady>g.t
  case 'crate':return p.packs<4||p.hp<p.max||p.armor<p.maxArmor||p.droneRank<3
  default:return false
 }
}
export function collectSupply(g,p,id,emit){
 if(!Number.isInteger(id)||g.t<(p.nextCollect||0))return false
 const item=supplyAt(g,p)
 if(!item||item.id!==id||!needsSupply(g,p,item))return false
 const {kind}=item
 if(kind==='health'||kind==='crate')p.hp=Math.min(p.max,p.hp+45)
 if(kind==='armor'||kind==='crate')p.armor=Math.min(p.maxArmor,p.armor+60)
 if(kind==='cell')p.shield=g.t+4200
 if(kind==='skill')p.skillReady=g.t
 if(kind==='battery'){
   if(p.flight>g.t&&p.wing?.hp){
     p.flight=g.t+p.endurance;p.wing.ammo=wingRounds(p.drone,p.droneRank)
     p.wing.battery=100;p.wing.returning=false;p.wing.round=0
     delete p.wing.returnAt;delete p.wing.recall
   }else p.ready=g.t
 }
 if(kind==='ammo'||kind==='crate'){
   if(p.packs<4)p.packs=Math.min(4,p.packs+(kind==='crate'?2:1))
   else if(!p.charge)p.ammo=p.capacity
   if(!p.ammo&&!p.charge&&p.packs){p.ammo=p.capacity;p.packs--}
 }
 if(kind==='crate')p.droneRank=Math.min(3,p.droneRank+1)
 item.ready=g.t+cargo[kind].delay
 p.nextCollect=g.t+550
 emit(g,'pickup',{from:p.id,kind,item:id})
 return true
}
