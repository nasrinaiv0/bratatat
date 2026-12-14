import {blocked,mapOf} from '../../districts.js'

// Alternate seats between teams, mirror the layout about the map centre and
// keep an open lane down the middle. Re-evaluate after travel or a respawn.
export function largeSquad(g){
 return g.type==='squad'&&g.players.length>4
}
export function assemblyPoint(g,p,others){
 const city=mapOf(g),x0=city?.x||0,z0=city?.z||0
 const yaw=(city?.yaw||0)+p.team*Math.PI
 const co=Math.cos(yaw),si=Math.sin(yaw)
 const slot=p.id>>1,depth=city?.urban?18:city?11:7
 const ideal=(slot%2?-1:1)*(1.62+2.21*((slot>>1)%2))
 const far=depth+Math.floor(slot/4)*3.19
 // Fallback offsets stay in the same half and respect solid walls. In
 // footprint maps an imported intersection can be quite irregular.
 for(let attempt=0;attempt<3;attempt++){
   const spacing=[2.08,1.65,1.22][attempt]
   for(let i=0;i<430;i++){
     const dx=i?Math.cos(i*2.4)*Math.sqrt(i)*1.16:0
     const dz=i?Math.sin(i*2.4)*Math.sqrt(i)*1.16:0
     const side=ideal+dx,d=far+dz
     if(d<3)continue
     const x=x0+side*co-d*si,z=z0-side*si-d*co
     if(city?blocked(city,x,z,.82):Math.hypot(x,z)>15.6)continue
     if(others.some(q=>q!==p&&q.hp>0&&Math.hypot(x-q.x,z-q.z)<spacing))continue
     if(g.vehicles?.some(v=>Math.hypot(x-v.x,z-v.z)<2.61))continue
     return {x,z,yaw:Math.atan2(x0-x,z0-z),pitch:0}
   }
 }
 return null
}
export function formTeams(g){
 if(!largeSquad(g))return
 const settled=[]
 for(const p of g.players){
   const place=assemblyPoint(g,p,settled)
   if(!place)throw Error('No clear formation for '+g.district)
   Object.assign(p,place)
   settled.push(p)
 }
}
