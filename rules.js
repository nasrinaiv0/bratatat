import {entry,at} from './src/physics/reticle.js'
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
export const droneBay=[
 {name:'Pip',color:'#9cd9ff',cost:0},
 {name:'Ripple',color:'#39d9fe',cost:200},
 {name:'Echo',color:'#c694ff',cost:450},
 {name:'Sol',color:'#ffbf3a',cost:750},
 {name:'Vega',color:'#ff538d',cost:1100},
]
export const maxGun=300
export const dronePower=tier=>8+asId(tier,4)
export const scanLength=5000, fadeLength=850, flyLength=9500, cooldown=26000
export const limit=16, durations={duel:60000,squad:90000,raid:180000,free:120000,teams:120000}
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
 return {...posture(),id,team,look,skillUntil:0,skillReady:0,gun:asId(gun,maxGun),drone:asId(drone,4),name,bot,x,z:-9*side,y:0,yaw:Math.atan2(-x,9*side),pitch:0,hp:healthOf(look),max:healthOf(look),score:0,kills:0,streak:0,best:0,lastHit:-9000,shield:0,revive:0,ammo:stats(asId(gun,maxGun)).capacity,nextShot:0,charge:0,flight:0,ready:0,nextZap:0,input:readyInput(),mods:0}
}
export function createGame(type='solo',players=[createPilot(0,0)],district='',options={}){
 const solo=!durations[type]
 for(const p of players)if(p.reserve===undefined)assignKit(p,undefined,p.mods)
 if(solo)Object.assign(players[0],{x:0,z:-6,yaw:0,hp:5,max:5})
 const game={type,titan:type==='hunt'||type==='raid',district:districtId(district),flightReady:0,t:0,length:durations[type]||0,players,drones:[],bolts:[],serial:0,scan:[0,0],scores:[0,0],seq:0,events:[],wave:1,spawned:0,goal:6,nextSpawn:150,count:0,over:false}
 if(game.district)for(const p of players)Object.assign(p,spawnAt(mapOf(game),p.id,p.team,solo))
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
 if(!living(p)||p.ready>g.t||g.over||inTransit(g))return false
 p.flight=g.t+flyLength;p.ready=g.t+linkOf(p.look);p.nextZap=g.t+380
 const max=g.length&&!g.titan?64:54+p.drone*5
 p.wing={id:p.id+50,x:p.x+2*Math.cos(p.yaw)+2*Math.sin(p.yaw),y:1.1,z:p.z-2*Math.sin(p.yaw)+2*Math.cos(p.yaw),size:.55,hp:max,max,kind:'wing',tier:p.drone,team:p.team}
 g.scan[p.team]=g.t+scanLength;event(g,'deploy',{from:p.id,team:p.team})
 return true
}
export function reload(g,p){
 if(inTransit(g)||!living(p)||p.charge||p.ammo===stats(p.gun).capacity)return
 p.charge=g.t+rechargeOf(p)
 event(g,'reload',{from:p.id})
}
function hit(g,p,obj,dmg,auto,contact,shot){
 const online=!!g.length&&!g.titan
 if(!living(obj)||obj.shield>g.t)return
 if(obj.kind==='titan'){
  if(obj.action==='intro')return
  if(obj.exposed>g.t)dmg=Math.round(dmg*1.65)
 }
 obj.hp=Math.max(0,obj.hp-dmg)
 p.hits=(p.hits||0)+(auto?0:1)
 const effect={from:p.id,to:obj.id,contact,shot,x:obj.x,z:obj.z,y:obj.y,dmg,auto,team:p.team}
 if(obj.hp>0){event(g,'hit',effect);return}
 if(obj.kind==='wing'){
   g.players[obj.id-50].flight=0
   event(g,'burst',{...effect,points:0,kind:'wing'})
   return
 }
 p.kills++
 p.streak=g.t-p.lastHit<1900?Math.min(5,p.streak+1):1
 p.lastHit=g.t;p.best=Math.max(p.best,p.streak)
 const points=obj.kind==='titan'?3500:online?100:100*(obj.kind==='boss'?10:1)*p.streak
 p.score+=points;g.scores[p.team]+=points
 if(!online&&obj.kind==='medic')p.hp=Math.min(p.max,p.hp+(g.length?35:1))
 if(obj.kind==='titan'){g.over=true;g.victory=true}
 if(online){stopDriving(g,obj);obj.revive=g.t+2300;obj.flight=0;obj.charge=0;obj.input=readyInput()}
 event(g,'burst',{...effect,points,streak:p.streak,kind:obj.kind||'pilot'})
}
export function enemies(g,p){
 return g.length&&!g.titan?g.players.filter(o=>o.team!==p.team&&o.hp>0):g.drones.filter(living)
}
// Fictional energy pulses. Use a swept segment so even a fast pulse cannot
// jump over a target between two simulation ticks.
function pulse(g,source,from,yaw,pitch,speed,damage,radius,type,team){
 const horiz=speed*Math.cos(pitch)
 const vx=Math.sin(yaw)*horiz,vz=Math.cos(yaw)*horiz,vy=speed*Math.sin(pitch)
 const shot={id:++g.serial,born:g.t,from,team,type,x:source.x,z:source.z,y:source.y,vx,vy,vz,damage,radius}
 g.bolts.push(shot)
 event(g,type==='wing'?'zap':'fire',{shot:shot.id,from,x:source.x,y:source.y,z:source.z,yaw,pitch,team})
}
export function fire(g,p){
 if(g.over||inTransit(g)||!living(p)||!p.ammo||p.charge||p.nextShot>g.t)return false
 const def=stats(p.gun)
 p.nextShot=g.t+def.interval;p.ammo--;p.shots=(p.shots||0)+1
 const yaw=p.yaw+p.input.off,pitch=p.pitch+p.input.up
 pulse(g,p,p.id,yaw,pitch,speedOf(p.gun),def.damage,def.radius,'pulse',p.team)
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
 const targets=g.length&&!g.titan?[...pilots,...wings]:g.drones
 const keep=[]
 for(const shot of g.bolts){
   const incoming=shot.type==='enemy'
   const candidates=incoming?pilots:targets
   let struck=null,nearest=Infinity
   const dx=shot.vx*dt,dy=shot.vy*dt,dz=shot.vz*dt
   for(const obj of candidates){
    if(!incoming&&obj.team===shot.team||obj.hp<=0||obj.shield>g.t)continue
    if(obj.kind)dodge(obj,g,shot)
    const r=(obj.size||(incoming?.68:1.04))+shot.radius
    const progress=entry(shot,dx,dy,dz,obj,r)
    if(progress>=nearest)continue
    // A large contact volume may protrude through cover even while the
    // renderer has hidden its owner. Never score on that invisible volume.
    if(g.district&&hiddenByBlock(mapOf(g),shot,obj))continue
    struck=obj;nearest=progress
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
    if(incoming){
     if(g.type!=='practice'&&struck.shield<=g.t){
      struck.hp=Math.max(0,struck.hp-shot.damage)
      struck.shield=g.t+710
      if(!struck.hp){if(!g.length)g.over=true;else struck.revive=g.t+4600}
     }
     event(g,'wound',{from:shot.from,to:struck.id,dmg:shot.damage})
    }else hit(g,g.players[shot.from],struck,shot.damage,shot.type==='wing',at(shot,dx,dy,dz,nearest),shot.id)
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
 const side=-2.55+(wing.dx||0)*k
 const front=4.25+(wing.dz||0)*k
 const smooth=1-Math.exp(-dt/(wing.evade?49:150))
 wing.x+=(p.x+cos*side+sin*front-wing.x)*smooth
 wing.z+=(p.z-sin*side+cos*front-wing.z)*smooth
 wing.y+=(1.14+.18*Math.sin(g.t/325)+Math.sin(p.pitch)*3.8-wing.y)*smooth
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
 const a=angle(p,rival)
 p.yaw=wrap(a+.096*Math.sin(g.t*.003+p.id))
 p.pitch=Math.atan2(rival.y-p.y,distance(p,rival))
 p.input.jump=(g.t+p.id*570)%6480<25
 p.input.side=.48*Math.sin(g.t*.0015+p.id*22)
 p.input.fwd=distance(p,rival)>11?.5:distance(p,rival)<5?-.42:0
 p.input.fire=(g.t+p.id*541)%2480<950
 p.input.run=!p.input.fire
 if(g.t>4600+p.id*1100&&p.skillReady<=g.t)ability(g,p)
 if(g.t>6500+p.id*2700&&p.ready<=g.t)deploy(g,p)
}
function updatePilot(g,p,dt){
 const online=!!g.length
 if(!living(p)){
  if(online&&p.revive&&g.t>=p.revive){
   const original=largeSquad(g)?assemblyPoint(g,p,g.players):spawnAt(mapOf(g),p.id,p.team)||createPilot(p.id,p.team,p.gun,p.drone)
   if(!original){p.revive=g.t+250;return}
   Object.assign(p,posture(),{y:0,x:original.x,z:original.z,yaw:original.yaw,pitch:0,hp:p.max,ammo:stats(p.gun).capacity,revive:0,shield:g.t+1400})
   event(g,'respawn',{from:p.id})
  }
  return
 }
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
 move(p,input,dt,mapOf(g),g.t,g)
 }
 if(p.charge&&g.t>=p.charge){
  p.ammo=stats(p.gun).capacity;p.charge=0;event(g,'loaded',{from:p.id})
 }
 if(p.vehicle<0&&(input.fire||input.tap)){fire(g,p);input.tap=false}
 if(g.t<p.flight)follow(p,g,dt)
 if(g.t<p.flight&&g.t>=p.nextZap){
  const target=enemies(g,p).filter(o=>!hiddenByBlock(mapOf(g),p.wing,o)).sort((a,b)=>distance(p,a)-distance(p,b))[0]
  if(target&&distance(p,target)<32){
   const w=p.wing,d=distance(w,target)
   const grade=g.length&&!g.titan?2:p.drone
   pulse(g,w,p.id,angle(w,target),Math.atan2(target.y-w.y,d),.056,dronePower(grade),.23,'wing',p.team)
   p.nextZap=g.t+860+grade*46
  }
 }
}
function advance(g,dt){
 g.t+=dt
 if(g.trip){
  if(inTransit(g))return
  land(g)
 }
 if(g.flow){changeStage(g,mapOf(g),stageFor(g));stepTraffic(g,mapOf(g))}
 const pilot=g.players[0]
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
    const dist=distance(o,pilot)
    pulse(g,o,o.id,angle(o,pilot),Math.atan2(-o.y,dist),.007+Math.min(.003,g.wave*.0003),g.titan&&g.length?12:1,.14,'enemy',1)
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
 if(!g.length||g.titan){
  g.drones=g.drones.filter(living)
  if(g.type==='solo'&&!g.over&&g.spawned===g.goal&&!g.drones.length){
   g.wave++;g.goal=Math.min(24,g.wave+5);g.spawned=0;g.nextSpawn=g.t+1900
   pilot.hp=Math.min(5,pilot.hp+1)
   event(g,'clear',{wave:g.wave})
  }
 }
 if(g.length&&g.t>=g.length)g.over=true
 while(g.events.length&&g.events[0].t<g.t-1400)g.events.shift()
}
export function step(g,dt){
 while(dt>0&&!g.over){
  const slice=Math.min(25,dt);advance(g,slice);dt-=slice
 }
}
