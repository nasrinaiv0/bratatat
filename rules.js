import {setupBattle,stageEnemies,cameraDown,finishBattleTick,settleBattle} from './src/ar/battle.js'
import {salvoSize,hardpoint,wingRounds} from './src/ar/wing.js'
import {collectSupply} from './src/ar/supplies.js'
import {at} from './src/physics/reticle.js'
import {contact,absorb} from './src/physics/combat.js'
import {setupDeck,objectives} from './src/missions/objectives.js'
import {assemblyPoint,formTeams,largeSquad} from './src/missions/formation.js'
import {initialize,stageFor,changeStage} from './src/missions/scenario.js'
import {stepTraffic} from './src/traffic/flow.js'
import {titanSpawn,titanStep} from './colossus.js'
import {park,ride,drive,stopDriving} from './vehicles.js'
import {posture,move,jump,crouch} from './movement.js'
import {lookOf,pilotStats,healthOf,paceOf,focusOf,linkOf} from './pilots.js'
import {districtId,destination,mapOf,blocked,spawnAt,blockFraction,hiddenByBlock,travelTime,inTransit} from './districts.js'
// Shared simulation. Time is measured in milliseconds from the start of the round.
export const clip=(v,lo,hi)=>Math.max(lo,Math.min(hi,v))
export const asId=(v,max)=>Number.isInteger(v)&&v>=0&&v<=max?v:0
export const roles=['Combat','Scout','Guardian','Medic','Support','Titan']
export const droneBay=[
 {name:'Pip',color:'#9cd9ff',cost:0},
 {name:'Ripple',color:'#39d9fe',cost:200},
 {name:'Echo',color:'#c694ff',cost:450},
 {name:'Sol',color:'#ffbf3a',cost:750},
 {name:'Vega',color:'#ff538d',cost:1100},
 {name:'Atlas',color:'#ffd595',cost:2400},
]
export const maxGun=300
export const dronePower=tier=>[10,6,0,0,0,19][asId(tier,5)]
export const reconGoal=3
export const scanLength=5000, fadeLength=850, flyLength=9500, cooldown=26000
export const limit=16, durations={camera:90000,party:90000,capture:120000,domination:120000,duel:60000,squad:90000,raid:180000,free:120000,teams:120000}
export function tierOf(id){
 const base=id%7,finish=Math.floor(id/7)
 return finish===42?0:finish?(finish+base*2)%5:[2,4,3,1,4,3,1][base]
}
export function stats(id){
 const b=id%7
 const damage=[20,15,24,75,49,30,38][b],interval=[134,98,161,505,335,193,255][b]
 return {damage,interval,capacity:[24,32,26,10,12,16,18][b],radius:[.18,.15,.18,.25,.49,.19,.26][b],recharge:[1040,1080,1100,1320,1240,840,1260][b]}
}
export function assignKit(p,id,primary=0,spare=0){
 const id2=asId(id,maxGun)
 p.mods=asId(primary,7)
 p.reserve=Number.isInteger(id)&&id===id2&&id2%7!==p.gun%7?id2:p.gun%7===5?0:5
 p.reserveMods=p.reserve===id?asId(spare,7):0
 p.stowed=stats(p.reserve).capacity
 p.switchAt=0
 return p
}
export function swap(g,p){
 if(!p.hp||g.over||p.vehicle>=0||inTransit(g)||g.t<p.switchAt)return false
 if(!Number.isInteger(p.reserve))assignKit(p)
 const {gun,mods,ammo}=p
 p.gun=p.reserve;p.mods=p.reserveMods;p.ammo=p.stowed
 p.capacity=stats(p.gun).capacity
 p.reserve=gun;p.reserveMods=mods;p.stowed=ammo
 p.nextShot=Math.max(p.nextShot,g.t+295)
 p.switchAt=g.t+380;p.charge=0
 if(!p.ammo)reload(g,p)
 event(g,'swap',{from:p.id,gun:p.gun})
 return true
}
export const encodeMods=m=>(+!!m.silencer)+2*(+!!m.laser)+4*(+!!m.scope)
export const rechargeOf=p=>Math.round(stats(p.gun).recharge*focusOf(p.look))
export const speedOf=id=>id%7===3?.125:.076
export const distance=(a,b)=>Math.hypot(b.x-a.x,b.z-a.z)
export const angle=(a,b)=>Math.atan2(b.x-a.x,b.z-a.z)
export const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a))
const living=p=>p.hp>0
export const readyInput=()=>({side:0,fwd:0,fire:false,off:0,up:0})
export function createPilot(id,team,gun=0,drone=0,name='Player',bot=false,style){
 const look=lookOf(style)
 const side=team?-1:1
 const x=(id<2?-4:4)*side
 return {...posture(),id,team,look,skillUntil:0,skillReady:0,gun:asId(gun,maxGun),drone:asId(drone,5),name,bot,x,z:-9*side,y:0,yaw:Math.atan2(-x,9*side),pitch:0,hp:healthOf(look),max:healthOf(look),score:0,kills:0,recon:0,streak:0,best:0,lastHit:-9000,shield:0,revive:0,ammo:stats(asId(gun,maxGun)).capacity,nextShot:0,charge:0,flight:0,ready:0,nextZap:0,input:readyInput(),mods:0}
}
export function createGame(type='solo',players=[createPilot(0,0)],district='',options={}){
 const solo=!Object.hasOwn(durations,type)
 if(!solo)for(const p of players){
   p.hp=p.max=options.health??100
   p.armor=p.maxArmor=options.armor??100
   p.capacity=stats(p.gun).capacity
 }
 for(const p of players)if(p.reserve===undefined)assignKit(p,undefined,p.mods)
 if(solo)Object.assign(players[0],{x:0,z:-6,yaw:0,hp:5,max:5})
 const game={type,titan:type==='hunt'||type==='raid',district:districtId(district),flightReady:0,t:0,length:durations[type]||0,players,drones:[],bolts:[],serial:0,scan:[0,0],scores:[0,0],seq:0,events:[],wave:1,spawned:0,goal:6,nextSpawn:150,count:0,over:false}
 game.reconEnabled=!options.liveCamera&&type!=='camera'&&type!=='party'
 if(game.district){
   game.weatherSeed=Math.floor(Math.random()*2**32)
   for(const p of players)Object.assign(p,spawnAt(mapOf(game),p.id,p.team,solo))
 }
 if(game.titan)titanSpawn(game)
 if(type==='free'||type==='teams'){
  if(type==='free'){game.scan=players.map(()=>0);game.scores=players.map(()=>0)}
  const count=players.length
  players.forEach((p,i)=>{
    const a=type==='free'?i*Math.PI*2/count:p.team*Math.PI+((i/(Math.max(1,count-1)))-.5)*1.6
    p.x=-Math.sin(a)*12;p.z=-Math.cos(a)*12;p.yaw=a
    if(type==='free')p.team=i
  })
 }
 if(type==='camera'&&options.playlist&&options.playlist!=='classic')setupBattle(game,options)
 else if(type==='camera'){
  game.scan=players.map(()=>0);game.scores=players.map(()=>0)
  players.forEach((p,i)=>{
   Object.assign(p,{team:i,yaw:0,pitch:0,size:1,ring:true})
   placeRing(game,p)
  })
 }
 if(type==='party')for(const p of players)Object.assign(p,{x:0,y:0,z:12,yaw:Math.PI,tag:true})
 setupDeck(game)
 game.density=asId(options.density??2,3)
 initialize(game,mapOf(game),options)
 formTeams(game)
 park(game)
 return game
}
export function scanOpacity(until,now){
 return !until?0:clip(1-(now-until)/fadeLength,0,1)
}
function event(g,type,data){
 g.events.push({n:++g.seq,t:g.t,type,...data})
}
export function ability(g,p){
 if(g.over||!living(p)||inTransit(g)||p.skillReady>g.t)return false
 const hero=pilotStats(p.look)
 p.skillReady=g.t+hero.cooldown;p.skillUntil=g.t+hero.duration
 if(p.look.hero===0){
  p.ammo=stats(p.gun).capacity;p.charge=0
 }else if(p.look.hero===1)p.shield=Math.max(p.shield,p.skillUntil)
 else for(const target of g.players){
   if(target.team!==p.team||!living(target))continue
   if(p.look.hero===2&&distance(p,target)<=18)target.shield=Math.max(target.shield,p.skillUntil)
   if(p.look.hero===3)target.hp=Math.min(target.max,target.hp+(g.length?45:1))
 }
 event(g,'ability',{from:p.id,team:p.team})
 return true
}
export function board(g,p){
 if(g.titan||!g.district||g.type==='duel'||!living(p)||g.flightReady>g.t||g.over||inTransit(g)||g.length&&g.length-g.t<travelTime+7000)return false
 g.trip={from:g.district,to:destination(g.district),start:g.t,ends:g.t+travelTime,ride:p.look.ride}
 g.flightReady=g.trip.ends+24000
 g.bolts=[];g.scan=[0,0]
 if(g.type==='solo')g.spawned-=g.drones.length
 g.drones=[]
 for(const player of g.players){
  player.input=readyInput();player.flight=0;player.charge=0
 }
 event(g,'board',{from:p.id})
 return true
}
function land(g){
 g.district=g.trip.to;g.trip=null
 for(const p of g.players){
  const spawn=spawnAt(mapOf(g),p.id,p.team,!g.length)
  Object.assign(p,posture(),spawn,{y:0,input:readyInput(),ammo:stats(p.gun).capacity,shield:g.t+1050})
 }
 g.flow=null;g.vehicles=[];initialize(g,mapOf(g),g)
 formTeams(g)
 park(g)
 g.nextSpawn=g.t+470
 event(g,'land',{})
}
export function deploy(g,p){
 if(!living(p)||p.ready>g.t||p.flight>g.t||g.over||inTransit(g))return false
 const bonus=p.droneRank||0
 p.endurance=flyLength+bonus*1500
 p.flight=g.t+p.endurance
 p.ready=g.t+(g.ar?.playlist==='support'?p.endurance+2600:linkOf(p.look))
 p.nextZap=g.t+380
 const max=150
 const side=g.ar?-.81:2,front=g.ar?1.38:2
 p.wing={id:p.id+50,born:g.t,x:p.x+side*Math.cos(p.yaw)+front*Math.sin(p.yaw),
   y:g.ar?p.y-.36:1.1,z:p.z-side*Math.sin(p.yaw)+front*Math.cos(p.yaw),
   size:.55,battery:100,ammo:wingRounds(p.drone,bonus),hp:max,max,kind:'wing',tier:p.drone,
   team:p.team,heading:p.yaw,tilt:g.ar?-.25:0,bank:0}
 g.scan[p.team]=Math.max(g.scan[p.team],g.t+scanLength*(p.drone===1?1.8:1));event(g,'deploy',{from:p.id,team:p.team})
 return true
}
// Only the server can choose a fixed hover point. Commands carry a verb,
// never a peer id, target, position, speed, damage or new battery value.
export function directWing(g,p,command){
 const w=p.wing
 if(!living(p)||p.flight<=g.t||g.over||g.suspended||!w?.hp||w.returning||w.recall)return false
 if(command==='return'){
   w.recall=true
   p.flight=Math.min(p.flight,g.t+850)
   return true
 }
 if(!g.ar||w.commandAt>g.t)return false
 if(command==='hold'&&!w.hold)w.hold={x:w.x,y:w.y,z:w.z}
 else if(command==='follow'&&w.hold)delete w.hold
 else return false
 w.commandAt=g.t+250
 event(g,'formation',{from:p.id,command})
 return true
}

export function reload(g,p){
 if(inTransit(g)||!living(p)||p.charge||p.ammo===stats(p.gun).capacity)return
 if(g.ar&&p.packs<=0&&g.ar.playlist!=='range')return
 p.charge=g.t+rechargeOf(p)
 event(g,'reload',{from:p.id})
}
function hit(g,p,obj,dmg,auto,part,point,shot,bearing){
 if(part==='shield'){
   event(g,'block',{from:p.id,to:obj.id,contact:point,shot,x:obj.x,y:obj.y,z:obj.z})
   return
 }
 const online=!!g.length&&!g.titan&&!g.ar?.coop
 if(!living(obj)||obj.shield>g.t)return
 if(obj.kind==='titan'){
  if(obj.action==='intro')return
  if(obj.exposed>g.t)dmg=Math.round(dmg*1.65)
 }
 if(!auto)dmg=Math.round(dmg*(part==='head'?1.5:part==='limb'?.72:1))
 if(g.ar)dmg=Math.min(dmg,obj.hp+(obj.armor||0))
 const absorbed=absorb(obj,dmg,g.t)
 p.hits=(p.hits||0)+(auto?0:1)
 const effect={from:p.id,to:obj.id,contact:point,shot,bearing,x:obj.x,z:obj.z,y:obj.y,dmg,auto,part,absorbed,team:p.team}
 if(obj.hp>0){event(g,'hit',effect);return}
 if(obj.kind==='wing'){
   g.players[obj.id-50].flight=0
   const points=g.ar?.playlist==='support'?75:0
   if(points){p.score+=points;g.scores[p.team]+=points}
   event(g,'burst',{...effect,points,kind:'wing'})
   return
 }
 p.kills++
 // Award a team radar sweep every three direct eliminations in one life.
 // Companion finishes, destroyed companions and camera sessions do not count.
 if(!auto&&p.hp>0&&g.reconEnabled){
   p.recon=(p.recon||0)+1
   if(p.recon>=reconGoal){
     p.recon=0
     g.scan[p.team]=Math.max(g.scan[p.team],g.t+scanLength)
     event(g,'recon',{from:p.id,team:p.team})
   }
 }
 p.streak=g.t-p.lastHit<1900?Math.min(5,p.streak+1):1
 p.lastHit=g.t;p.best=Math.max(p.best,p.streak)
 const points=obj.kind==='titan'?3500:online?100:100*(obj.kind==='boss'?10:1)*p.streak
 p.score+=points;if(!g.hill&&!g.flags)g.scores[p.team]+=points
 if(!online&&obj.kind==='medic')p.hp=Math.min(p.max,p.hp+(g.length?35:1))
 if(obj.kind==='titan'){g.over=true;g.victory=true}
 if(obj.core)cameraDown(g,obj)
 else if(online){stopDriving(g,obj);obj.revive=g.t+2300;obj.flight=0;obj.charge=0;obj.input=readyInput()}
 event(g,'burst',{...effect,points,streak:p.streak,kind:obj.kind||'pilot'})
}
export function enemies(g,p){
 return g.length&&!g.titan&&!g.ar?.coop?g.players.filter(o=>o.team!==p.team&&o.hp>0):g.drones.filter(living)
}
// Fictional energy pulses. Use a swept segment so even a fast pulse cannot
// jump over a target between two simulation ticks.
function pulse(g,source,from,yaw,pitch,speed,damage,radius,type,team,port){
 const horiz=speed*Math.cos(pitch)
 const vx=Math.sin(yaw)*horiz,vz=Math.cos(yaw)*horiz,vy=speed*Math.sin(pitch)
 const shot={id:++g.serial,born:g.t,from,team,type,x:source.x,z:source.z,y:source.y,vx,vy,vz,damage,radius}
 g.bolts.push(shot)
 event(g,type==='wing'?'zap':'fire',{shot:shot.id,from,x:source.x,y:source.y,z:source.z,yaw,pitch,team,port})
}
export function fire(g,p){
 if(g.over||inTransit(g)||!living(p)||!p.ammo||p.charge||p.nextShot>g.t)return false
 const def=stats(p.gun)
 p.nextShot=g.t+def.interval;p.ammo--;p.shots=(p.shots||0)+1
 const yaw=p.yaw+p.input.off,pitch=p.pitch+p.input.up
 const party=g.type==='party'
 const source=g.type==='camera'&&!g.ar?{x:0,y:0,z:0}:party?{x:p.input.rayX,y:p.input.rayY,z:0}:p
 pulse(g,source,p.id,party?0:yaw,party?0:pitch,speedOf(p.gun),def.damage,def.radius,'pulse',p.team)
 if(p.input.catchup){
   g.bolts.at(-1).catchup=p.input.catchup
   p.input.catchup=0
 }
 if(!p.ammo)reload(g,p)
 return true
}
function dodge(o,g,shot){
 if(o.kind==='titan'||o.kind==='boss'||o.kind==='armor'||o.id===100||o.dodgeReady>g.t||shot.type!=='pulse')return
 const danger=(o.x-shot.x)*shot.vx+(o.z-shot.z)*shot.vz
 if(danger<=0)return
 const soon=danger/(shot.vx**2+shot.vz**2||1)
 if(soon<70||soon>240)return
 if(Math.hypot(o.x-shot.x-soon*shot.vx,o.z-shot.z-soon*shot.vz,o.y-shot.y-soon*shot.vy)>o.size+.65)return
 const wing=o.kind==='wing'
 // A finite evasion window, then a long period in which tracking is rewarded.
 o.dodgeReady=g.t+(wing?3600:o.kind==='swift'?1600:2700)
 if(!wing&&o.kind!=='swift'&&(g.wave+shot.id+o.id)%3!==0)return
 o.evade=g.t
 const side=(o.id+shot.id)%2?1:-1
 o.dx=side*shot.vz/.076
 o.dz=-side*shot.vx/.076
 event(g,'dodge',{to:o.id,x:o.x,y:o.y,z:o.z})
}
function impacts(g,dt){
 const pilots=g.players.filter(living)
 const wings=pilots.filter(p=>p.flight>g.t).map(p=>p.wing)
 const targets=g.length&&!g.titan&&!g.ar?.coop?[...pilots,...wings]:g.drones
 const keep=[]
 for(const shot of g.bolts){
   const incoming=shot.type==='enemy'
   const candidates=incoming?pilots:targets
   let struck=null,nearest=Infinity,part
   const travel=dt+(shot.catchup||0)
   if(shot.catchup)delete shot.catchup
   const dx=shot.vx*travel,dy=shot.vy*travel,dz=shot.vz*travel
   for(const obj of candidates){
    if(!incoming&&obj.team===shot.team||obj.hp<=0||incoming&&obj.shield>g.t)continue
    if(obj.kind&&!g.ar)dodge(obj,g,shot)
    const impact=contact(obj,shot,dx,dy,dz,g.t)
    if(impact.f>=nearest)continue
    // A large contact volume may protrude through cover even while the
    // renderer has hidden its owner. Never score on that invisible volume.
    if(g.district&&hiddenByBlock(mapOf(g),shot,obj))continue
    struck=obj;nearest=impact.f;part=impact.part
   }
   const next=at(shot,dx,dy,dz,1)
   // A target and a wall can enter the same tick. Stop at the nearer one.
   const wall=g.district?blockFraction(mapOf(g),shot,next):Infinity
   const floor=(g.district||g.length)&&next.y < -1.7 ? (dy<0?Math.max(0,(-1.7-shot.y)/dy):0):Infinity
   const stop=Math.min(wall,floor)
   if(stop<=1&&stop<=nearest){
    event(g,'miss',{...at(shot,dx,dy,dz,stop),from:shot.from,shot:shot.id})
    continue
   }
   if(struck){
    // Store the incoming virtual pulse's direction at impact. It remains
    // correct after the source moves or disappears from the next snapshot.
    const bearing=Math.atan2(-shot.vx,-shot.vz)
    if(incoming){
     if(g.type!=='practice'&&struck.shield<=g.t){
      absorb(struck,shot.damage,g.t)
      struck.shield=g.t+710
      if(!struck.hp){if(g.ar)cameraDown(g,struck);else if(!g.length)g.over=true;else struck.revive=g.t+4600}
     }
     event(g,'wound',{from:shot.from,to:struck.id,dmg:shot.damage,bearing,shot:shot.id,contact:at(shot,dx,dy,dz,nearest)})
    }else hit(g,g.players[shot.from],struck,shot.damage,shot.type==='wing',part,at(shot,dx,dy,dz,nearest),shot.id,bearing)
   }else{
    shot.x+=dx;shot.y+=dy;shot.z+=dz
    if(g.t-shot.born<(incoming?3800:1200)&&Math.abs(shot.x-(mapOf(g)?.x||0))<(g.district?75:36)&&Math.abs(shot.z-(mapOf(g)?.z||0))<(g.district?75:36)&&Math.abs(shot.y)<28){
      keep.push(shot)
    }else event(g,'miss',{x:shot.x,y:shot.y,z:shot.z,from:shot.from})
   }
 }
 g.bolts=keep
}
function evade(o,now){
 if(!o.evade)return 0
 const age=(now-o.evade)/770
 if(age>=1){o.evade=0;return 0}
 const ramp=age<.25?Math.sin(age*Math.PI*2):.5+.5*Math.cos((age-.25)*Math.PI/.75)
 return ramp*(o.kind==='wing'?1.45:2.15)
}
function follow(p,g,dt){
 const wing=p.wing,k=evade(wing,g.t)
 const cos=Math.cos(p.yaw),sin=Math.sin(p.yaw)
 wing.battery=Math.min(100,Math.ceil(100*(p.flight-g.t)/(p.endurance||flyLength)))
 const returning=wing.battery<=15||!wing.ammo||wing.recall===true
 if(g.ar&&!wing.ammo)p.flight=Math.min(p.flight,g.t+850)
 if(returning&&!wing.returning){
   wing.returnAt=g.t
   delete wing.hold
   if(g.ar)event(g,'return',{from:p.id})
 }
 wing.returning=returning
 const side=returning?0:g.type==='party'?(p.team?3:-3):-2.55+(wing.dx||0)*k
 const front=returning?0:4.25+(wing.dz||0)*k
 const smooth=1-Math.exp(-dt/(wing.evade?49:150))
 const offset=g.ar?.55:g.type==='party'?.9:1
 const x=wing.x+((wing.hold?.x??(p.x+(cos*side+sin*front)*offset))-wing.x)*smooth
 const z=wing.z+((wing.hold?.z??(p.z+(-sin*side+cos*front)*offset))-wing.z)*smooth
 const lateral=((x-wing.x)*cos-(z-wing.z)*sin)/Math.max(1,dt)
 wing.bank+=(clip(-82*lateral,-.29,.29)-wing.bank)*(1-Math.exp(-dt/95))
 const city=mapOf(g)
 if(!blocked(city,x,z,.4,wing.y)&&!hiddenByBlock(city,p,{x,z,y:wing.y})){
   wing.x=x;wing.z=z
 }else{
   wing.x+=(p.x-wing.x)*smooth;wing.z+=(p.z-wing.z)*smooth
 }
 const hover=g.ar?.51+.086*Math.sin(g.t/374)+Math.sin(p.pitch)*2.23:1.14+.18*Math.sin(g.t/325)+Math.sin(p.pitch)*3.8
 const height=wing.hold?.y??(p.y+(returning?(g.ar?-.48:.19):hover))
 wing.y+=((g.ar?Math.max(-.83,height):height)-wing.y)*smooth
}
function summon(g,p){
 const id=g.count++,wave=g.wave,practice=g.type==='practice'
 const boss=!practice&&wave%5===0&&g.spawned===g.goal-1
 const kind=boss?'boss':wave>=2&&g.spawned===2?'medic':wave>=3&&id%4===0?'armor':wave>=2&&id%3===0?'swift':'scout'
 const hp=boss?275+wave*22:kind==='armor'?85:kind==='swift'?32:wave>1?44:35
 const life=practice?8500:boss?10200:Math.max(2900,7200-wave*315)*(kind==='swift'?.75:1)
 let a=p.yaw+(id===0?0:Math.sin(id*2.414)*.48),r=boss?14:11+3*Math.sin(id*5.34)
 let x,z
 const city=mapOf(g),edge=city?.limit||20
 for(let n=0;n<24;n++){
   x=clip(p.x+r*Math.sin(a),(city?.x||0)-edge,(city?.x||0)+edge);z=clip(p.z+r*Math.cos(a),(city?.z||0)-edge,(city?.z||0)+edge)
   if(!hiddenByBlock(city,p,{x,z})&&distance(p,{x,z})>5)break
   a+=n%2?-.65*(n+1):.65*(n+1)
   if(n%5===4)r=Math.max(6,r*.8)
 }
 const attack=kind!=='medic'&&(practice||wave>1||id%2===1)
 const strike=attack?g.t+Math.max(1380,life*.47):0
 g.drones.push({id:id+100,kind,strike,born:g.t,x,z,y:0,x0:x,z0:z,a,hp,max:hp,size:boss?2.35:kind==='armor'?1.27:1.02,life})
 g.spawned++
 if(boss)event(g,'boss',{})
}
function autopilot(g,p){
 const list=enemies(g,p).sort((a,b)=>distance(p,a)-distance(p,b))
 const rival=list[0]
 if(!rival)return
 const flag=g.flags?.[1-p.team]
 const goal=g.hill||(flag?.owner===p.id?g.flags[p.team]:flag)
 const objective=goal&&distance(p,goal)>1.2
 const a=angle(p,objective?goal:rival)
 p.yaw=wrap(a+.096*Math.sin(g.t*.003+p.id))
 p.pitch=Math.atan2(rival.y-p.y,distance(p,rival))
 p.input.jump=(g.t+p.id*570)%6480<25
 p.input.side=.48*Math.sin(g.t*.0015+p.id*22)
 p.input.fwd=objective?.8:distance(p,rival)>11?.5:distance(p,rival)<5?-.42:0
 p.input.fire=(g.t+p.id*541)%2480<950
 p.input.run=!p.input.fire
 if(g.hill&&!objective)p.input.side=p.input.fwd=0
 if(g.t>4600+p.id*1100&&p.skillReady<=g.t)ability(g,p)
 if(g.t>6500+p.id*2700&&p.ready<=g.t)deploy(g,p)
}
// One virtual ring per occupied seat. Shared coordinates and motion are
// functions of match time alone, with no input from a person's appearance.
function placeRing(g,p){
 const phase=g.t*.001+p.id*2.4
 p.x=(p.id-(g.players.length-1)*.5)*3.25+.49*Math.sin(phase*1.33)
 p.y=.42+1.32*Math.sin(phase)
 p.z=12
}
function updatePilot(g,p,dt){
 if(p.left)return
 if(p.ring)placeRing(g,p)
 const online=!!g.length
 if(!living(p)){
  if(online&&p.revive&&g.t>=p.revive){
   const fixed=p.core||p.ring||g.type==='party'||g.type==='free'||g.titan
   const original=fixed?p:largeSquad(g)?assemblyPoint(g,p,g.players):spawnAt(mapOf(g),p.id,p.team)||createPilot(p.id,p.team,p.gun,p.drone)
   if(!original){p.revive=g.t+250;return}
   Object.assign(p,posture(),{y:0,x:original.x,z:original.z,yaw:original.yaw,pitch:0,hp:p.max,armor:p.maxArmor,ammo:stats(p.gun).capacity,revive:0,recon:0,shield:g.t+1400})
   if(p.core){
     p.y=p.home.y;p.packs=2;p.stowed=stats(p.reserve).capacity
   }
   event(g,'respawn',{from:p.id})
  }
  return
 }
 if(online&&p.armor<p.maxArmor&&g.t-p.damagedAt>6500&&g.t>=(p.repairAt||0)){p.armor++;p.repairAt=g.t+180}
 if(p.bot)autopilot(g,p)
 const input=p.input
 if(input.ride){ride(g,p);input.ride=false}
 if(p.vehicle>=0)drive(p,g.vehicles.find(v=>v.id===p.vehicle),input,mapOf(g),dt,g)
 else{
 if(input.swap)swap(g,p)
 input.swap=false
 if(input.jump)jump(p)
 if(input.crouch)crouch(p,g.t)
 input.jump=input.crouch=false
 if(!p.ring&&!p.core&&g.type!=='party')move(p,input,dt,mapOf(g),g.t,g)
 }
 if(g.ar&&Number.isInteger(input.collect)){
  collectSupply(g,p,input.collect,event)
  delete input.collect
 }
 if(p.charge&&g.t>=p.charge){
  if(g.ar&&g.ar.playlist!=='range')p.packs=Math.max(0,p.packs-1)
  p.ammo=stats(p.gun).capacity;p.charge=0;event(g,'loaded',{from:p.id})
 }
 if(p.vehicle<0&&(input.fire||input.tap)){fire(g,p);input.tap=false}
 if(g.t<p.flight){
  follow(p,g,dt)
  if(p.wing.returning)return
  const w=p.wing
  if(p.drone>=2&&p.drone<=4){
   if(g.t<p.nextZap)return
   const rank=p.droneRank||0
   const allies=g.players.filter(a=>!a.left&&a.team===p.team&&distance(w,a)<15+rank&&!hiddenByBlock(mapOf(g),w,a))
   const down=allies.find(a=>!a.hp&&a.revive>g.t+260)
   const helped=[]
   if(p.drone===3&&down){down.revive=g.t+250;helped.push(down.id)}
   else for(const a of allies.filter(living)){
     if(p.drone===2&&a.shield<g.t+300)a.shield=g.t+625+rank*105
     else if(p.drone===3&&a.hp<a.max)a.hp=Math.min(a.max,a.hp+(online?18+Math.max(0,rank-1)*4:1))
     else if(p.drone===4&&a.ammo<stats(a.gun).capacity){
       a.ammo=Math.min(stats(a.gun).capacity,a.ammo+5+rank*2)
       if(a.ammo===stats(a.gun).capacity)a.charge=0
     }else continue
     helped.push(a.id)
   }
   if(!helped.length){p.nextZap=g.t+160;return}
   p.nextZap=g.t+1500;w.ammo--
   event(g,'assist',{from:p.id,team:p.team,role:p.drone,helped})
   return
  }
  escortFire(g,p,w,dt)
 }
}
// Camera fire is limited at acquisition AND on swept contact. A virtual
// wing may intercept another wing or a game enemy, never a participant core.
function escortFire(g,p,w,dt){
 const intercept=p.ring||p.core&&!g.ar?.coop||g.type==='party'
 let target,range=32
 for(const enemy of enemies(g,p)){
   const o=intercept?(enemy.flight>g.t?enemy.wing:null):enemy
   if(!o?.hp||o.ring||o.tag||o.core||o.team===p.team)continue
   const d=distance(w,o)
   if(d>=range||hiddenByBlock(mapOf(g),w,o))continue
   target=o;range=d
 }
 const yaw=target?angle(w,target):p.yaw
 const pitch=target?Math.atan2(target.y-w.y,range):-.25
 const turn=dt*.012
 w.heading=wrap(w.heading+clip(wrap(yaw-w.heading),-turn,turn))
 w.tilt+=clip(pitch-w.tilt,-turn,turn)
 if(!target||g.t<p.nextZap||Math.abs(wrap(yaw-w.heading))>.04||Math.abs(pitch-w.tilt)>.04)return
 const grade=p.drone,rank=p.droneRank||0,count=salvoSize(grade)
 const i=w.round||0,port=w.port===1?-1:1
 const source=hardpoint(w,port)
 if(hiddenByBlock(mapOf(g),w,source)||hiddenByBlock(mapOf(g),source,target))return
 // Subdivide the existing power budget across independently simulated
 // projectiles. Losing sight of the target cannot award a delayed hit.
 const power=dronePower(grade)+rank*2
 const damage=Math.floor(power/count)+(i<power%count?1:0)
 const gap=grade===5?100:125,period=860+grade*46-rank*65
 w.port=port;w.round=(i+1)%count;w.ammo--
 pulse(g,source,p.id,angle(source,target),Math.atan2(target.y-source.y,distance(source,target)),
    grade===5?.047:grade===1?.063:.056,damage,grade===5?.26:.17,'wing',p.team,port)
 p.nextZap=g.t+(w.round?gap:period-(count-1)*gap)
}

function advance(g,dt){
 g.t+=dt
 if(g.trip){
  if(inTransit(g))return
  land(g)
 }
 if(g.flow){changeStage(g,mapOf(g),stageFor(g));stepTraffic(g,mapOf(g))}
 const pilot=g.players[0]
 if(g.ar)stageEnemies(g,dt,event,pulse)
 if(!g.length||g.titan){
  if(g.titan)titanStep(g,dt,pulse,event)
  const practice=g.type==='practice'
  if(!g.titan&&g.type!=='patrol'&&g.t>=g.nextSpawn&&(practice||g.spawned<g.goal)){
   summon(g,pilot);g.nextSpawn=g.t+(practice?1500:Math.max(690,1860-g.wave*120))
  }
  for(const o of g.drones){
   if(o.kind==='titan')continue
   const age=(g.t-o.born)/o.life
   const sweep=Math.sin(age*(o.kind==='swift'?12:6))*(o.kind==='boss'?4:1.75)
   const savedX=o.x,savedZ=o.z
   const k=evade(o,g.t)
   o.x=o.x0+sweep*Math.cos(o.a)+k*(o.dx||0);o.z=o.z0-sweep*Math.sin(o.a)+k*(o.dz||0)
   if(blocked(mapOf(g),o.x,o.z,.65)){o.x=savedX;o.z=savedZ}
   o.y=Math.sin(age*4+o.id*2)*1.14+(o.id===100?0:1.1)
   if(o.strike&&g.t>=o.strike){
    const victim=g.ar?g.players.find(living)||pilot:pilot
    const dist=distance(o,victim)
    pulse(g,o,o.id,angle(o,victim),Math.atan2(victim.y-o.y,dist),.007+Math.min(.003,g.wave*.0003),g.titan&&g.length?12:1,.14,'enemy',1)
    o.strike=o.kind==='boss'&&age<.78?g.t+1870:0
   }
   if(age>=1&&o.hp>0){
    o.hp=0
    if(!g.titan&&!practice&&o.kind!=='medic'&&pilot.shield<=g.t){
     pilot.hp=Math.max(0,pilot.hp-(o.kind==='boss'?3:1))
     event(g,'escape',{to:pilot.id})
     if(!pilot.hp)g.over=true
    }
   }
  }
 }
 for(const p of g.players)updatePilot(g,p,dt)
 impacts(g,dt)
 if(g.ar)finishBattleTick(g,event)
 objectives(g,event)
 if(!g.length||g.titan){
  g.drones=g.drones.filter(living)
  if(g.type==='solo'&&!g.over&&g.spawned===g.goal&&!g.drones.length){
   g.wave++;g.goal=Math.min(24,g.wave+5);g.spawned=0;g.nextSpawn=g.t+1900
   pilot.hp=Math.min(5,pilot.hp+1)
   event(g,'clear',{wave:g.wave})
  }
 }
 if(g.length&&g.t>=g.length)g.over=true
 if(g.over&&g.ar)settleBattle(g)
 while(g.events.length&&g.events[0].t<g.t-1400)g.events.shift()
}
export function step(g,dt){
 while(dt>0&&!g.over){
  const slice=Math.min(25,dt);advance(g,slice);dt-=slice
 }
}
