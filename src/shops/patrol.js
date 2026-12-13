import {insideShop} from '../physics/urban.js'

// Match state records visits. Only a locally earned one-time reward survives
// a restart. Shared multiplayer matches never accept a terminal command.
export const patrolReward=175
export const stations=Object.freeze({
 supply:{title:'Pulse supply',service:'Recharge both weapons',reward:'Energy restored'},
 armor:{title:'Armor lab',service:'Restore shields',reward:'Shields restored'},
 cafe:{title:'Local roast',service:'Refresh ability',reward:'Ability ready'},
 mini:{title:'Daily mart',service:'Service drone',reward:'Drone ready'}
})
export function nearbyTerminal(zone,p){
 if(!p||!p.hp||p.vehicle>=0||p.y>1.2)return
 const shop=insideShop(zone,p.x,p.z,p.y)
 if(!shop||!stations[shop.type])return
 return Math.hypot(shop.terminal[0]-p.x,shop.terminal[1]-p.z)<=3.85?shop:null
}
export function supplies(g,p,shop,capacity){
 const kind=shop?.type
 if(!stations[kind]||g.length||g.trip||g.over||p.vehicle>=0)return false
 g.used??={}
 const key=g.district+'-'+shop.id
 if(g.t<(g.used[key]||0))return false
 switch(kind){
 case 'supply':p.ammo=capacity(p.gun);p.stowed=capacity(p.reserve);p.charge=0;break
 case 'armor':p.hp=p.max;break
 case 'mini':p.ready=Math.min(p.ready,g.t);p.flight=0;break
 case 'cafe':p.skillReady=g.t;break
 }
 g.used[key]=g.t+30000
 return true
}
export const stateOf=(g,zone)=>{
 const key=zone.id
 g.visits??={}
 return g.visits[key]??={shops:[],roof:false}
}
export function nextStop(zone,visit,p){
 const remaining=zone.urban.shops.filter(s=>stations[s.type]&&!visit.shops.includes(s.id))
 const d=([x,z])=>Math.hypot(p.x-x,p.z-z)
 if(remaining.length){
   let stop=remaining[0]
   for(const s of remaining)if(d(s.entry)<d(stop.entry))stop=s
   const inside=insideShop(zone,p.x,p.z,p.y)
   const point=inside?.id===stop.id||d(stop.entry)<2.7?stop.terminal:stop.entry
   return {name:stop.name,point,distance:d(point)}
 }
 if(visit.roof)return null
 let nearest
 for(const [x,z] of zone.urban.stairs){
  const distance=d([x,z])
  if(!nearest||distance<nearest.distance)nearest={name:'Rooftop stairs',point:[x,z],distance}
 }
 return nearest
}
export function checkVisit(g,zone,p,shop){
 if(g.type!=='patrol'||g.trip||!zone?.urban)return
 const visit=stateOf(g,zone)
 if(shop&&!visit.shops.includes(shop.id))visit.shops.push(shop.id)
 if(!visit.roof&&p.grounded&&p.base>=4.47&&p.vehicle<0&&
    zone.urban.shops.some(s=>s.roof&&Math.abs(p.x-s.at[0])<=8.96&&Math.abs(p.z-s.at[1])<=5.98))visit.roof=true
 const total=zone.urban.shops.filter(s=>stations[s.type]).length+1
 const count=visit.shops.length+Number(visit.roof)
 const target=nextStop(zone,visit,p)
 return {total,count,target,done:count===total,visit}
}
