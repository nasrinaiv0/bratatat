import {absorb} from './src/physics/combat.js'
import {fracture} from './src/missions/scenario.js'
import {mapOf,blocked,spawnAt} from './districts.js'
const alive=o=>o.hp>0
export function titanSpawn(g){
 const zone=mapOf(g),angle=zone?.yaw||0,x=zone?.x||0,z=zone?.z||0
 const players=g.players
 for(const p of players){
   p.team=0
   const side=(p.id-(players.length-1)*.5)*1.6
   const a=angle
   const near=spawnAt(zone,p.id,0,true)||{x:0,z:-6,yaw:0,pitch:0}
   Object.assign(p,near)
   const px=x+side*Math.cos(a)-Math.sin(a)*9,pz=z-side*Math.sin(a)-Math.cos(a)*9
   if(!blocked(zone,px,pz,.75)){p.x=px;p.z=pz;p.yaw=a}
   p.shield=2050
 }
 const scale=1+.76*(players.length-1)
 const max=Math.round(3080*scale)
 const boss={id:9999,kind:'titan',size:2.61,max,hp:max,
  x:x+Math.sin(angle)*9.4,z:z+Math.cos(angle)*9.4,x0:x,z0:z,
  y:1.29,phase:1,yaw:angle+Math.PI,action:'intro',next:2450,actionStart:0,attack:0,warning:'',stepAt:0,stepCount:0,exposed:0,adds:1800}
 g.drones.push(boss)
}
export function stomp(g,boss,event){
 const alive=g.players.filter(p=>p.hp>0)
 for(const p of alive){
   if(Math.hypot(boss.x-p.x,boss.z-p.z)>23||p.shield>g.t||p.lift>.36)continue
   if(g.ar&&p.input.guard){
     p.shield=g.t+850;event(g,'guard',{from:p.id});continue
   }
   const dmg=g.length?26:1
   absorb(p,dmg,g.t);p.shield=g.t+650
   event(g,'wound',{to:p.id,dmg,from:boss.id})
   if(!p.hp){if(!g.length)g.over=true;else p.revive=g.t+4600}
 }
 fracture(g,mapOf(g),boss,14.7,event)
 event(g,'quake',{x:boss.x,z:boss.z,y:-1.58})
}
// Colossus telegraphs each attack, then leaves its core vulnerable. The active
// raid size, remaining health, and phase set the pace of reinforcements.
export function titanStep(g,dt,pulse,event){
 const boss=g.drones[0]
 if(!boss||boss.kind!=='titan'||!boss.hp)return
 const target=g.players.filter(alive).sort((a,b)=>Math.hypot(a.x-boss.x,a.z-boss.z)-Math.hypot(b.x-boss.x,b.z-boss.z))[0]
 if(!target)return
 const phase=boss.hp<=boss.max*.32?3:boss.hp<=boss.max*.68?2:1
 if(phase!==boss.phase){
   boss.phase=phase
   event(g,'phase',{phase})
 }
 const vulnerable=target.hp<target.max*.38
 const angle=Math.atan2(target.x-boss.x,target.z-boss.z)
 const d=Math.hypot(target.x-boss.x,target.z-boss.z)
 boss.yaw=angle
 const active=boss.action==='stalk'
 if(active){
  const amount=g.ar?.floor?0:(d>10?1:d<7?-.78:.06)
  const dx=dt*(.00192+phase*.0005)*amount
  const x=boss.x+Math.sin(angle)*dx,z=boss.z+Math.cos(angle)*dx
  if(!blocked(mapOf(g),x,z,.96)){boss.x=x;boss.z=z}
  if(g.t>=boss.stepAt){
    boss.stepAt=g.t+785-phase*58;boss.stepCount++
    event(g,'foot',{from:boss.id,x:boss.x,y:0,z:boss.z})
  }
 }
 if(g.t>=boss.adds&&g.drones.length<3+phase){
  const id=g.count++ +100
  const off=(id%2===0?1:-1)*2.9
  const x=boss.x+Math.cos(angle)*off,z=boss.z-Math.sin(angle)*off
  g.drones.push({id,kind:id%4===0?'medic':'scout',x,z,x0:x,z0:z,y:2.1,a:angle,born:g.t,hp:38,max:38,size:.78,life:7000,strike:id%4?g.t+3700:0})
  boss.adds=g.t+(vulnerable?5200:4200)-phase*500
 }
 if(g.t<boss.next)return
 function act(name,length){
  boss.action=name;boss.actionStart=g.t;boss.next=g.t+length
 }
 if(active){
   boss.attack++
   boss.warning=g.ar?(boss.attack%2===0?'Hold AIM to guard':'Incoming pulse'):
    boss.attack%2===0?'Jump the shockwave':'Dodge the volley'
   act(boss.attack%2===0?'slam':'charge',vulnerable?1800:1560-phase*125)
   event(g,'danger',{from:boss.id})
 }else if(boss.action==='charge'||boss.action==='slam'){
   if(boss.action==='slam')stomp(g,boss,event)
   else{
     for(const p of g.players.filter(alive)){
       const a=Math.atan2(p.x-boss.x,p.z-boss.z)
       const pitch=Math.atan2(p.y-boss.y,Math.hypot(p.x-boss.x,p.z-boss.z))
       for(let i=1-phase;i<phase;i++)pulse(g,boss,boss.id,a+i*.153,pitch,.011+phase*.002,g.length?18:1,.23,'enemy',1)
     }
   }
   boss.warning='Core exposed'
   boss.exposed=g.t+1800
   act('exposed',1800)
 }else{
   boss.warning='';act('stalk',(vulnerable?4040:3150)-phase*440)
 }
}
