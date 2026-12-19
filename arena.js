import {cargo} from './src/ar/supplies.js'
import {playlists} from './src/ar/modes.js'
import {fieldMotion} from './src/field/motion.js'
import {insideShop} from './src/physics/urban.js'
import {chaseRay} from './src/physics/chase.js'
import {voicePanel} from './src/ar/voice.js'
import {lightMeter} from './src/ar/light.js'
import {initialize,cityTitle} from './src/missions/scenario.js'
import {nearbyTerminal,checkVisit,supplies,stations,patrolReward} from './src/shops/patrol.js'
import {graphics,frameMeter} from './graphics.js'
import {device} from './native.js'
import {pilotStats,aircraft} from './pilots.js'
import {mapOf,destination,districts,hiddenByBlock} from './districts.js'
import {move} from './movement.js'
import { battlefield,chasePose } from './view3d.js'
import { controls } from './controls.js'
import {cameraControls} from './tilt.js'
import { optics } from './sight.js'
import { asset } from './assets.js'
import {clip,enemies,assignKit,encodeMods,createGame,createPilot,droneBay,step,deploy,directWing,reload,stats,rechargeOf,ability,board,readyInput} from './rules.js'

// Render effects locally. The server owns the clock, damage, ammo, team scans,
// movement limits and points in online rounds.
export function arena({mode,info,auth,gun,mods,state,stream,gyroAllowed,tracker,roomCamera,location,district,look,getGun,loadout,cue,tone,setSpace,finish,pause,openShop,stamp}){
 const spatial=roomCamera?.spatial,live=!!(stream||spatial?.native)
 const root=document.getElementById('game')
 root.hidden=false
 const params=new URLSearchParams(window.location.search)
 const bench=params.has('benchmark')&&params.get('quality')
 const quality=graphics(bench?{...state,graphics:bench,adaptive:false}:state,device,navigator)
 const online=!!info.game,seat=info.seat??0
 let g=info.game||createGame(mode===6?'hunt':mode===2?'practice':mode===8?'patrol':'solo',[assignKit(createPilot(0,0,gun.id,state.drone,state.name,false,look),state.reserve,encodeMods(mods),encodeMods(loadout(getGun(state.reserve))))],district,{density:state.density,stage:state.stage,liveCamera:live})
 const mine=()=>g.players[seat]
 let p=online?{...mine()}:mine()
 let nextMotor=0
 let latency=info.latency||0,spring=0,velocity=0,lastImpulse=-1
 let W,H,raf,paused=false,leaving=false,stopped=false
 let last=performance.now(),sync=last,reported=g.t,count=info.countdown||0
 const body=fieldMotion()
 let acousticTime=-1
 let lastShot=-1000,latest=readyInput(),queued={},cursor=0,pending=[],message='',expires=0,ready=false
 const others=new Map()
 let def=stats(gun.id)
 const hint=(text,n=1400)=>{message=text;expires=g.t+n}
 let thirdView=state.thirdPerson&&!live,previousDistrict=g.district
 const canFly=!!g.district&&!g.titan&&(!online||g.type==='squad'&&info.owner)
 const ui=controls({root,online,gun,mods,state,pause,cue,game:g,canFly,live,
  doCommand(id,item){
   if(!p.hp||paused||g.trip)return
   if(id==='formation'&&g.ar&&ready&&p.flight>g.t&&!p.wing.returning){
     queued.command=p.wing.hold?'follow':'hold'
     return
   }
   if(id==='collect'&&g.ar&&ready&&Number.isInteger(item)){
     if(!spatial||spatial.pose()?.surface)queued.collect=item
     return
   }
   if(id==='interact')return interact()
   if(id==='center'&&sensor){sensor.center(p);cue('tap');return}
   if(id==='view'&&!live){
    thirdView=!thirdView
    cue('tap');hint(thirdView?'Third person':'First person',730);return
   }
   if(id==='skill'){
    if(p.skillReady>g.t)return hint('Ability charging',740)
    if(online)queued.skill=true
    else ability(g,p)
   }
   if(id==='flight'&&canFly){
    if(g.flightReady>g.t)return hint('Flight ready in '+Math.ceil((g.flightReady-g.t)/1000)+'s',990)
    if(online){if(g.length-g.t<14500)return hint('Flight unavailable near match end');queued.flight=true}
    else board(g,p)
   }
  },
  doReload(){
    if(!p.hp||paused||p.charge)return
    if(g.ar&&!p.packs&&g.ar.playlist!=='range')return hint('Look down for a magazine',1300)
    if(p.ammo===def.capacity)return hint('Ammo full',650)
    if(online)queued.reload=true
    else reload(g,p)
  },
  doDeploy(){
    if(!p.hp||paused)return
    if(p.flight>g.t){
      if(online)queued.deploy=true
      else directWing(g,p,'return')
      return hint('Drone returning',740)
    }
    if(p.ready>g.t)return hint('Drone ready in '+Math.ceil((p.ready-g.t)/1000)+'s',940)
    if(online)queued.deploy=true
    else deploy(g,p)
  }})
 const voice=online&&auth?voicePanel(root,info,auth):null
 const sensor=stream&&!spatial&&(mode===4||mode===5)?cameraControls(root,gyroAllowed,hint,g.ar?1:ui.gyroScale):null
 if(tracker)root.querySelector('#center').hidden=true
 if(tracker)root.querySelector('video').replaceWith(tracker.video)
 const scene=root.querySelector('.scenery'),video=root.querySelector('video')
 scene.style.backgroundImage='url("'+asset(location[0])+'")'
 if(spatial?.native){scene.hidden=true;video.hidden=true}
 else if(stream){
  if(roomCamera)roomCamera.attach(video)
  else if(!tracker)video.srcObject=stream
  video.play().then(()=>{scene.hidden=true}).catch(()=>{video.hidden=true})
 }else video.hidden=true
 const meter=spatial?.native?()=>spatial.light:stream&&lightMeter(video)
 const surface=stream?video:scene
 const fallback=root.querySelector('.no-gl')
 const diagnostics=document.createElement('span')
 diagnostics.className='performance'
 if(state.showFps)root.append(diagnostics)
 const lens=optics(root.querySelector('.overlay'),gun,mods,state.motion,quality,state.damageFx)
 const world=battlefield(root,gun,mods,online,live,g.district,getGun,quality,state)
 const meterFrames=state.showFps&&world?frameMeter():null
 if(meterFrames)document.addEventListener('visibilitychange',meterFrames.suspend)
 const loading=document.createElement('div')
 loading.className='world-wait';loading.hidden=true
 root.append(loading)
 let lastStatus=''
 fallback.style.filter=gun.tier?gun.povFilter:'grayscale(1)'
 function syncGear(){
   if(gun.id===p.gun)return
   gun=getGun(p.gun)
   mods=loadout(gun)
   def=stats(gun.id)
   ui.equip(gun,mods);world?.equip(gun,mods);lens.equip(gun,mods)
   fallback.style.filter=gun.tier?gun.povFilter:'grayscale(1)'
   cue('reload');hint(gun.name,770)
 }
 function visits(shop){
   const zone=mapOf(g)
   const progress=checkVisit(g,zone,p,shop)
   if(progress?.done&&!progress.visit.settled){
     progress.visit.settled=true
     const paid=stamp(zone.id,patrolReward)
     hint(paid?'District complete  •  +'+patrolReward+' coins':'District complete',3000)
     cue('win')
   }
   return progress
 }
 function interact(){
   if(online||paused||!ready||g.trip||!p.hp||g.titan)return
   const shop=nearbyTerminal(mapOf(g),p)
   if(!shop)return hint('Step closer to a shop terminal',1000)
   const progress=visits(shop)
   const wait=Math.max(0,(g.used?.[g.district+'-'+shop.id]||0)-g.t)
   openShop({shop,gun,drone:droneBay[p.drone].name,wait,
    progress:progress&&(progress.done?'District complete':progress.count+' / '+progress.total+' patrol stops'),
    service(){
      if(nearbyTerminal(mapOf(g),p)!==shop)return false
      if(!supplies(g,p,shop,id=>stats(id).capacity))return false
      hint(stations[shop.type].reward)
      return true
    },
    apply(next){
      if(!state.owned.includes(next.id)||next.base!==p.gun%7)return
      p.gun=next.id;p.mods=encodeMods(loadout(next))
      syncGear()
    }
   })
 }
 function fit(){
  W=root.clientWidth;H=root.clientHeight
  root.classList.toggle('economy',quality.economical)
  ui.resize(W,H);world?.fit(W,H);lens.resize(W,H)
 }
 fit()
 const watch=new ResizeObserver(fit)
 watch.observe(root)
 if(!online&&!g.titan)hint(mode===8?'Visit four terminals and a rooftop':mode===2?'Practice  •  Unlimited shields':mode===4?'Camera Rush  •  Turn to aim':(mapOf(g)?.area||location[1])+'  •  Survive the swarm',2450)
 if(!world&&g.district)hint('3D graphics unavailable  •  Simplified view',2700)

 function receive(msg){
   if(stopped||!msg.game)return
   latency=Math.round(latency*.8+msg.latency*.2)
   sync=performance.now();g=msg.game;count=msg.countdown||0;reported=g.t
   const server=mine()
   if(g.district!==previousDistrict||server.vehicle>=0||p.vehicle>=0||!p.hp||!server.hp||Math.hypot(server.x-p.x,server.z-p.z)>2.3){
     p={...server}
     if(p.vehicle<0||g.district!==previousDistrict)ui.clear()
     previousDistrict=g.district
   }else{
     const {x,z,yaw,pitch}=p
     p={...server,x,z,yaw,pitch}
   }
   pending.push(...g.events)
   if(pending.length>200)pending=pending.slice(-200)
   if(g.over)complete()
 }
 function packet(){
   if(leaving||!p.hp||!ready||g.suspended||roomCamera&&!roomCamera.locked()||tracker&&!tracker.locked())return {...readyInput(),yaw:p.yaw,pitch:p.pitch}
   const packet={...latest,stamp:reported,yaw:p.yaw,pitch:p.pitch,...queued}
   queued={}
   return packet
 }
 function collect(dt){
   const list=[]
   function add(data){
    const prior=others.get(data.key)
    if(prior&&online&&Math.hypot(data.x-prior.x,data.z-prior.z)<4){
     const a=1-Math.exp(-dt/47)
     for(const axis of ['x','y','z'])data[axis]=prior[axis]+a*(data[axis]-prior[axis])
    }
    list.push(data)
    if(online)others.set(data.key,data)
   }
   for(const o of g.drones)add({...o,key:'target'+(o.id%32),tier:o.kind==='boss'?4:o.kind==='armor'?2:0,ally:false})
   for(const r of g.players){
     if(!r.hp)continue
     const ally=r.team===p.team
     if(!tracker&&!r.ring&&!r.core&&r.id!==seat)add({...r,key:'pilot'+r.id,kind:'pilot',tier:r.drone,size:1.04,ally})
     if(r.flight>g.t&&r.wing?.hp)add({...r.wing,key:'wing'+r.id,ally,companion:true,name:ally?droneBay[r.drone].name:'Drone'})
   }
   return list
 }
 function feedback(e){
  if(e.n<=cursor)return
  cursor=e.n
  lens.event(e)
  const me=e.from===seat
  switch(e.type){
    case 'block':if(me||e.to===seat)tone(840,.24,1480,'triangle',.12);break
    case 'assist':if(me)tone(600,.12,860);break
    case 'pickup':if(me){hint(g.ar?'+ '+cargo[e.kind].label:e.kind==='ammo'?'Ammo restored':'Health restored',950);cue('scan');ui.buzz(22)}break
    case 'formation':if(me)hint(e.command==='hold'?'Drone holding position':'Drone following',830);break
    case 'return':if(me)hint('Drone returning',900);break
    case 'guard':if(me){cue('scan');hint('Guarded',700)}break
    case 'capture':hint(e.team===p.team?'Flag captured':'Rival captured flag');cue('scan');break
    case 'foot':ui.buzz(36);tone(88,.2,38,'triangle',.14);break
    case 'danger':tone(330,.49,210,'triangle',.19);break
    case 'quake':cue('boom');ui.buzz(82);break
    case 'phase':cue('scan');hint('Phase '+e.phase);break
    case 'land':cue('start');hint('Arrived  •  '+mapOf(g).area,1600);break
    case 'board':cue('scan');break
    case 'ability':
     if(e.team===p.team){cue('scan');ui.buzz(35);hint(pilotStats(g.players[e.from].look).skill,1140)}
     break
    case 'fire':
     if(me){lastShot=g.t;cue(mods.silencer?'quiet':'shot',gun.base);ui.buzz(14)}
     else if(e.team!==p.team)cue('flyby',Math.sin(Math.atan2(e.x-p.x,e.z-p.z)-p.yaw))
     break
    case 'reload':if(me)cue('reload');break
    case 'loaded':if(me)tone(670,.08,866);break
    case 'escape':cue('shock');ui.buzz(60);hint('Drone escaped  −1',820);break
    case 'wound':if(e.to===seat){cue('shock');ui.buzz(52);hint(mode===2?'Incoming fire':'Hit  −'+e.dmg,700)}break
    case 'hit':
     if(me)cue('hit')
     if(e.to===seat){cue('shock');ui.buzz(45)}
     break
    case 'burst':
     ui.report?.(g,p,e)
     cue('boom',e.kind==='boss')
     if(me&&e.streak){
       cue('combo',e.streak)
       if(e.streak>1&&live)hint('Combo ×'+e.streak,870)
       if(e.kind==='medic')hint('+1 shield',900)
     }
     if(me&&g.ar&&e.kind==='pilot')hint('Core offline  ·  +'+e.points,980)
     if(e.to===seat+50)hint('Drone down',1300)
     break
    case 'clear':cue('win');hint('Wave '+(e.wave-1)+' cleared'+(g.ar?'  •  Armor restored':'  •  +1 shield'),1700);break
    case 'boss':cue('shock');hint('Boss incoming',1340);break
    case 'recon':
     if(e.team===p.team){
       cue('scan');hint(me?'Recon earned  •  Team scan':'Team recon online',1450)
     }
     break
    case 'deploy':
     if(e.team===p.team){
       cue('scan');hint((me?droneBay[p.drone].name+' online':'Team drone online')+(g.ar?'':'  •  Enemies revealed'),1420)
     }
     break
    case 'zap':{
      const bearing=Math.atan2(e.x-p.x,e.z-p.z)-p.yaw
      cue('wing',Math.sin(bearing),g.players[e.from]?.drone,Math.hypot(e.x-p.x,e.y-p.y,e.z-p.z))
      break
    }
    case 'respawn':if(me){cue('start');hint('Shield active',1260)}break
  }
 }
 function complete(){
   if(stopped)return
   const final=mine()
   finish({victory:g.victory,shots:final.shots||0,hits:final.hits||0,wave:g.wave,kills:final.kills,score:final.score,peakCombo:final.best,cleared:g.wave-1,
    cameraResult:g.ar?{...g.ar,reward:final.reward}:null,
    mine:g.scores[final.team],theirs:final.ring||final.core||g.type==='free'?Math.max(0,...g.scores.filter((_,i)=>i!==final.team)):g.scores[1-final.team],rival:info.roster?.find(o=>o.id!==seat)?.rating??1000})
 }
 function tick(now){
  if(stopped)return
  raf=requestAnimationFrame(tick)
  if(paused||document.hidden||!quality.ready(now))return
  const stage=world?.status||'ready'
  if(stage!==lastStatus){
    lastStatus=stage
    root.dataset.stage=stage
    loading.hidden=stage==='ready'
    loading.textContent=stage==='loading'?'Loading '+(mapOf(g)?.area||'district')+'…':'Could not load the district. Pause to exit.'
    if(stage==='ready')quality.reset()
    meterFrames?.suspend()
  }
  if(stage!=='ready'&&!online){last=now;return}
  if(quality.observe(now)){
    root.classList.toggle('economy',quality.economical)
    world?.fit(W,H);lens.resize(W,H)
  }
  if(state.showFps&&quality.observed&&diagnostics.dataset.rate!==String(quality.observed)){
    diagnostics.dataset.rate=quality.observed
    diagnostics.textContent=quality.observed+' FPS'
  }
  const dt=clip(now-last,0,110);last=now
  const countdown=online&&count>0?Math.max(0,count-Math.max(0,now-sync)):0
  if(online&&!g.suspended)g.t=Math.min(g.length,reported+Math.min(320,Math.max(0,now-sync-count)))
  if(!ready&&!countdown){ready=true;if(online)cue('start')}
  const sway=sensor?.step(tracker?{yaw:0,pitch:0}:p,dt)
  if(tracker)tracker.heading(sensor?.heading)
  if(roomCamera)roomCamera.motion(!sensor?.stale)
  const tracked=spatial?.pose()
  const lost=live&&(roomCamera&&(!roomCamera.locked()||g.suspended||now-sync>1200)||
   !spatial?.native&&(video.paused||video.readyState<2||!stream.active||stream.getVideoTracks()[0]?.muted)||
   (tracker?!tracker.locked()||g.suspended||now-sync>1200:sensor?.stale))
  if(live)root.classList.toggle('lost-lock',!!lost)
  if(lost){
   meterFrames?.suspend()
   ui.clear();queued={};latest=readyInput()
   ui.update(g,p,[],spatial&&!tracked?spatial.status:roomCamera&&roomCamera.locked()?'Paused • Waiting for players or connection':tracker?(tracker.locked()?'Paused • Waiting for rival or connection':'Paused • Find the other player’s tag'):'Paused • Check camera and motion',null,null,latency)
   return
  }
  if(tracked)Object.assign(p,{x:tracked.x,y:tracked.y,z:tracked.z,yaw:tracked.yaw,pitch:tracked.pitch})
  const aim=ui.read(p,leaving||!ready||!p.hp?0:dt,g)
  const input=ready&&p.hp&&!leaving?aim.input:readyInput()
  if(tracked)aim.focal=H*.5*aim.mag/Math.tan(tracked.fov*Math.PI/360)
  aim.ground=!spatial||!!tracked?.surface
  if(world&&thirdView&&!aim.sniper&&!g.trip&&p.vehicle<0&&(input.fire||input.tap)){
    const city=mapOf(g),targets=enemies(g,p)
    for(const u of g.players)if(u.team!==p.team&&u.flight>g.t&&u.wing?.hp)targets.push(u.wing)
    Object.assign(input,chaseRay(chasePose(p,city,true),p,aim,W,H,city,targets,def.radius,!!(city||g.length)))
  }
  if(online){
    latest={...input}
    if(tracked)latest.offset=tracked.offset
    if(g.ar&&g.titan)latest.guard=aim.sniper
    for(const flag of ['tap','jump','crouch','ride','swap'])if(latest[flag]){queued[flag]=true;delete latest[flag]}
    if(tracker){
     const ray=tracker.ray()
     latest.rayX=ray.x;latest.rayY=ray.y
    }
    if(!tracker&&!roomCamera&&ready&&p.hp&&p.vehicle<0&&!g.trip){
     move(p,input,dt,mapOf(g),g.t,g)
     const actual=mine()
     const forecast={...actual,yaw:p.yaw}
     move(forecast,input,clip(now-sync,0,105),mapOf(g),g.t,g)
     const w=1-Math.exp(-dt/100)
     p.x+=(forecast.x-p.x)*w;p.z+=(forecast.z-p.z)*w
    }
  }else{
    p.input=input
    step(g,dt)
    if(g.over)return complete()
  }
  syncGear()
  const all=collect(dt)
  if(p.flight>g.t&&g.t>=nextMotor){
    cue('motor',Math.sin(Math.atan2(p.wing.x-p.x,p.wing.z-p.z)-p.yaw))
    nextMotor=g.t+245
  }
  const city=mapOf(g)
  const units=city?all.filter(u=>!hiddenByBlock(city,p,u)):all
  if(g.trip||p.vehicle>=0){aim.sniper=false;aim.ads=0;aim.mag=1;aim.laser=false}
  const third=!!world&&(p.vehicle>=0||thirdView&&!aim.sniper)
  const eye=tracked||(g.ar?p:roomCamera?{x:0,y:0,z:0,yaw:p.yaw,pitch:p.pitch}:tracker?tracker.eye():chasePose(p,city,third))
  const view=p.vehicle>=0?'drive':third?'third':aim.sniper?'scope':'first'
  if(root.dataset.view!==view)root.dataset.view=view
  const events=online?pending:g.events
  if(events.some(e=>e.n>cursor&&e.type==='fire'&&e.from===seat))lastShot=g.t
  const shot=lastShot!==lastImpulse&&lastShot>=0
  if(shot){
    lastImpulse=lastShot
    velocity+=[75,54,85,125,112,68,102][gun.base]
  }
  // Closed-form critically damped recoil. The view ray never kicks.
  const time=dt*.001,rate=gun.base===3?24:35,a=velocity+rate*spring,decay=Math.exp(-rate*time)
  spring=(spring+a*time)*decay;velocity=(velocity-rate*a*time)*decay
  const recoil=state.motion?clip(spring,0,1.3):0
  const dip=p.switchAt>g.t?Math.sin(Math.PI*(p.switchAt-g.t)/380):p.charge?Math.sin(Math.PI*clip((p.charge-g.t)/rechargeOf(p),0,1)):0
  const active=!live&&ready&&p.hp>0&&p.vehicle<0&&!g.trip
  const gait=body.update(time,p,input,aim.ads,shot,state.motion,active)
  aim.gap=gait.gap
  if(now>=acousticTime){
    acousticTime=now+300
    setSpace(!live&&city?.urban?(insideShop(city,p.x,p.z,p.y)?'room':'street'):'open')
  }
  if(gait.land>.13)cue('landing')
  else if(gait.foot)cue('step',gait.foot*(state.weather==='rain'||state.weather==='downpour'?2:1))
  const tip=world?.draw({p,g,events,elapsed:online?g.t-reported:25,eye,third,input,units,ground:aim.ground,zoom:aim.mag,recoil,dip,x:aim.x,y:aim.y,gait,ads:aim.ads,sway,light:meter?.(now),t:g.t,motion:state.motion})||{x:W*.63,y:H*.66}
  if(!world){
    fallback.hidden=aim.sniper
    fallback.style.transform='translate('+((aim.x-W*.5)*.13)+'px,'+((dip*.2+recoil*.04)*H)+'px)'
  }
  if(spatial?.native)spatial.zoom(aim.mag)
  else if(stream){
    if(surface.style.getPropertyValue('--zoom')!==String(aim.mag))surface.style.setProperty('--zoom',aim.mag)
  }else if(!world||!districts[g.district]?.urban){
    const ox=-Math.sin(p.yaw)*4.8-p.x*.14,oy=p.pitch*8.2
    surface.style.transform='translate('+ox+'%,'+oy+'%) scale('+aim.mag*1.18+')'
  }
  lens.setup(p,aim,tip,g.t,eye)
  for(const e of events)feedback(e)
  if(online)pending=[]
  if(!g.trip)lens.paint(g,units,!!world)
  const intro=g.ar?playlists[g.ar.playlist].name:roomCamera?'Turn or swipe to aim at rings':'Ready'
  const text=countdown?intro+'  •  '+Math.ceil(countdown/1000):
    !p.hp?(p.revive?'Respawn in '+Math.max(1,Math.ceil((p.revive-g.t)/1000)):'Core offline • Waiting for team'):
    online&&now-sync>1800?'Reconnecting…':g.t<expires?message:''
  const shop=!online&&!g.titan&&!g.trip&&nearbyTerminal(city,p)
  ui.update(g,p,all,text,shop,g.type==='patrol'?visits():null,latency,aim.ground&&ready&&p.hp>0&&!leaving)
  if(meterFrames&&stage==='ready'&&!leaving)meterFrames.sample(now)
  if(world?.metrics){
   const pulse=g.bolts.findLast(b=>b.from===p.id&&b.type==='pulse')
   const sample={x:aim.x,y:aim.y,origin:tip,zoom:aim.mag,scope:aim.sniper,laser:aim.laser,pulse:pulse&&lens.project(pulse)}
   root.dispatchEvent(new CustomEvent('benchmark',{detail:{...world.metrics(),camera:g.ar?{mode:g.ar.playlist,surface:aim.ground,cores:g.players.filter(t=>t.core&&!t.left).length,
     packs:p.packs,armor:p.armor,wing:p.flight>g.t?{hold:!!p.wing.hold,hp:p.wing.hp,ammo:p.wing.ammo,returning:p.wing.returning}:null,damage:lens.damage,items:g.supplies.map(a=>a.ready)}:undefined,aim:sample,time:g.t,frame:now,simms:performance.now()-now,shots:p.shots||0,units:g.drones.length,phase:g.drones[0]?.phase||0,hp:p.hp,x:p.x,z:p.z,y:p.y,yaw:p.yaw,pitch:p.pitch,base:p.base,gait:p.gait,vehicle:p.vehicle,ammo:p.ammo,gun:p.gun,district:g.district,weather:state.weather,stage:g.flow?.stage,cars:g.flow?.cars.length,shop:shop?.type,traffic:g.flow?.cars.map(v=>[v.x,v.z,v.waiting])}}))
  }
 }
 raf=requestAnimationFrame(tick)
 return {
  receive,packet,complete,zone:()=>mapOf(g),boss:g.titan,climate(){if(!online)initialize(g,mapOf(g),state)},
  pause(){meterFrames?.suspend();voice?.stop();ui.clear();queued={};leaving=online;paused=!online},
  resume(){body.reset();quality.reset();sensor?.resume();last=performance.now();paused=false;leaving=false;ui.clear()},
  destroy(){
   if(meterFrames){
     document.removeEventListener('visibilitychange',meterFrames.suspend)
     const canvas=root.querySelector('.scene3d')
     if(canvas)meterFrames.finish(canvas,quality)
   }
   setSpace('open')
   stopped=true;cancelAnimationFrame(raf);root.className='';watch.disconnect();world?.destroy()
   voice?.destroy();sensor?.destroy();ui.destroy();video.srcObject=null;root.innerHTML='';root.hidden=true
  },
 }
}
