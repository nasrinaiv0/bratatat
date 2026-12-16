import {playlists,seatTeam} from './modes.js'
import {seatPose,station} from './anchors.js'
import {placeSupplies} from './supplies.js'
import {titanSpawn} from '../../colossus.js'

export function setupBattle(g,options){
 const {playlist,anchors}=options
 const mode=playlists[playlist],n=g.players.length
 g.ar={playlist,floor:!!anchors,coop:!!mode.coop,teams:!!mode.teams}
 g.length=mode.seconds*1000
 g.titan=playlist==='titan'
 if(g.titan){
   titanSpawn(g)
   const boss=g.drones[0]
   // The native floor reference and the portable virtual stage use the same
   // axes. Keep the Titan on the shared stage, not attached to any camera.
   boss.z=anchors?0:6.5
   boss.x0=boss.x;boss.z0=boss.z
 }
 g.scores=Array(mode.coop?1:mode.teams?2:n).fill(0)
 g.scan=g.scores.map(()=>0)
 g.players.forEach((p,i)=>{
   const pad=anchors?.[i]??station(mode,i,n)
   Object.assign(p,seatPose(pad),{team:seatTeam(mode,i),core:true,size:.58,
     packs:2,droneRank:playlist==='support'?1:0,shield:g.titan?2050:0})
 })
 g.supplies=placeSupplies(g.players)
 if(playlist==='survival'){
   g.ar.lives=2*n+1
   g.ar.waves=5
   g.goal=n+3;g.nextSpawn=250
 }
 if(playlist==='range')g.nextSpawn=200
}

export function cameraDown(g,p){
 p.charge=0;p.flight=0
 p.input={fire:false,tap:false,side:0,fwd:0,off:0,up:0}
 if(g.ar.playlist==='survival'){
   if(g.ar.lives<=0){p.revive=0;return}
   g.ar.lives--
 }
 p.revive=g.t+(g.ar.coop?3400:2300)
}

// Co-op targets orbit the shared stage, independently of client motion.
// Training has no incoming fire or persistent progression.
export function stageEnemies(g,dt,emit,pulse){
 const practice=g.ar.playlist==='range'
 if(!practice&&g.ar.playlist!=='survival')return
 const alive=g.players.filter(p=>p.hp>0&&!p.left)
 const limit=Math.min(9,g.players.length+3)
 if(g.t>=g.nextSpawn&&g.drones.length<limit&&(practice||g.spawned<g.goal)){
   const id=100+g.count++
   const boss=!practice&&g.wave===g.ar.waves&&g.spawned===g.goal-1
   const kind=boss?'boss':!practice&&g.wave>=3&&id%3===2?'armor':id%3===1?'swift':'scout'
   const max=practice?40:boss?240+90*g.players.length:35+g.wave*6+(kind==='armor'?55:0)
   const size=boss?1.15:.55
   const x0=g.ar.floor?Math.sin(id)*.7:((id-100)%5-2)*1.35
   const z0=g.ar.floor?Math.cos(id)*.7:2.65+Math.sin(id*3)*2.1
   const life=practice?9500:boss?16000:12500-680*g.wave
   g.drones.push({id,kind,born:g.t,x:x0,z:z0,y:0,x0,z0,hp:max,max,size,life,
     strike:practice?0:g.t+2850,team:-1})
   g.spawned++
   g.nextSpawn=g.t+(practice?1300:Math.max(550,1450-140*g.wave))
   if(boss)emit(g,'boss',{})
 }
 for(const o of g.drones){
   if(!o.hp)continue
   const age=(g.t-o.born)/o.life
   o.x=o.x0+Math.sin(age*8+o.id)*(.25+(g.ar.floor?.15:.8))
   o.z=o.z0+Math.cos(age*6)*.34
   o.y=.25+.61*Math.sin(age*7+o.id*2)
   if(o.strike&&o.strike<=g.t&&alive.length){
     const target=alive[o.id%alive.length]
     const dx=target.x-o.x,dz=target.z-o.z
     pulse(g,o,o.id,Math.atan2(dx,dz),Math.atan2(target.y-o.y,Math.hypot(dx,dz)),
       .006+.001*g.wave,10+g.wave*4,.12,'enemy',-1)
     o.strike=g.t+(o.kind==='boss'?1450:3600)
   }
   if(age>=1){
    if(practice)o.hp=0
    else {
      // Escaped attackers remain an objective. Reset their patrol, never
      // credit an unattended or disconnected room with a clear.
      o.born=g.t;o.strike=g.t+1200
    }
   }
 }
}

export function finishBattleTick(g,emit){
 if(!g.ar.coop)return
 g.drones=g.drones.filter(o=>o.hp>0)
 if(g.ar.playlist!=='survival')return
 if(!g.players.some(p=>!p.left&&(p.hp>0||p.revive>g.t))){
  g.over=true;g.victory=false
 }else if(!g.drones.length&&g.spawned>=g.goal){
  emit(g,'clear',{wave:g.wave+1})
  if(g.wave===g.ar.waves){g.over=true;g.victory=true;return}
  g.wave++;g.goal+=2;g.spawned=0;g.nextSpawn=g.t+2000
  for(const p of g.players)if(p.hp)p.armor=Math.min(p.maxArmor,p.armor+20)
 }
}

// Distribute a terminal, reproducible reward to every enrolled teammate.
// Never accept a client-supplied result, amount, unlock or weapon stat.
export function settleBattle(g){
 if(g.ar.settled)return
 g.ar.settled=true
 const range=g.ar.playlist==='range'
 for(const p of g.players){
   if(p.left)continue
   const mine=g.scores[p.team]
   const best=Math.max(0,...g.scores.filter((_,i)=>i!==p.team))
   const result=range?0:g.ar.coop?(g.victory?1:-1):Math.sign(mine-best)
   const xp=range?0:Math.min(250,p.kills*5)+(result>0?(g.titan?155:g.ar.coop?95:50):0)
   p.reward={result,xp,coins:xp*2,unlock:g.titan&&g.victory?'aurora':null}
 }
}
