import {haptic} from './native.js'
import {pilotStats,aircraft} from './pilots.js'
import {mapOf,destination,districts,travelTime} from './districts.js'
import {motors} from './vehicles.js'
import { createElement, Crosshair, ZoomIn, ScanLine, Drone, Pause, RotateCw, X, Target, CarFront, ArrowUp, ChevronsDown, Zap, Plane, View, Heart, Shield, Focus } from 'lucide'
import {clip,wrap,stats,rechargeOf,scanOpacity,limit} from './rules.js'
import {point} from './view3d.js'
import {asset} from './assets.js'
function icon(shape,n=22){
 const el=createElement(shape)
 el.setAttribute('width',n);el.setAttribute('height',n);el.setAttribute('stroke-width',2.4)
 return el.outerHTML
}
export function controls({root,online,gun,mods,state,pause,cue,doReload,doDeploy,doCommand,game,canFly,live}){
 const action=(name,label,shape,txt)=>`<button id="${name}" class="round-btn" title="${label}" aria-label="${label}">${icon(shape)}<small>${txt}</small></button>`
 root.innerHTML=`<video autoplay muted playsinline></video><div class="scenery"></div><div class="shade"></div>
 <img class="no-gl" src="${asset('fps')}" hidden alt=""><canvas class="overlay"></canvas>
 <div class="hud">
 <button class="square" aria-label="${online?'Leave':'Pause'}">${icon(online?X:Pause)}</button>
 <button id="center" class="square recenter" hidden aria-label="Recenter phone aim">${icon(Target,20)} <small>Recenter</small></button>
 <div class="travel-tools">
 ${live?'':action('view','Switch camera view',View,'View')}
 ${game.district?action('ride','Enter or exit vehicle',CarFront,'Ride'):''}
 ${canFly?action('flight','Fly between cities',Plane,'Fly'):''}
 </div>
 <div class="status"><strong id="wave"></strong><span class="points"></span></div>
 <button class="ammo" aria-label="Reload"><div><span></span> ${icon(RotateCw,18)}</div><div class="charge"><i></i></div></button>
 </div>
 <div class="radar-unit"><canvas class="map" width="328" height="328"></canvas><strong></strong></div>
 <div class="boss-bar" hidden><div><strong>COLOSSUS</strong><b></b></div><div class="boss-meter"><i></i></div><span></span></div>
 <div class="health">${icon(online?Shield:Heart,17)}<span></span><div><i></i></div></div>
 <div class="tip"></div><div class="flight-screen" hidden><div class="flight-details"><span></span><strong></strong><div><i></i></div></div></div>
 <div class="map-name"></div>
 <div class="stick move" role="group" aria-label="Move joystick"><i></i><span>MOVE</span></div>
 <div class="left-actions">${action('deploy','Deploy drone and scan',Drone,'Drone')}${action('skill','Character ability',Zap,'Skill')}</div>
 <div class="motion-tools">${action('jump','Jump',ArrowUp,'Jump')}${action('crouch','Crouch or slide',ChevronsDown,'Duck')}</div>
 <div class="stick aim" role="group" aria-label="Aim joystick"><i></i><span>AIM</span></div>
 <button id="shoot" aria-label="Fire">${icon(Crosshair,32)}</button>
 <div class="abilities">
 ${action('scope','Sniper scope',Focus,'Scope')}
 ${action('zoom','Zoom',ZoomIn,'1×')}
 ${action('laser','Laser',ScanLine,'Laser')}
 </div>`
 const $=s=>root.querySelector(s)
 const map=$('.map'),ctx=map.getContext('2d')
 let W,H,aimX,aimY,mouse=false,held=false,zoom=1,sniper=false,laser=mods.laser
 const keys=new Set(),left={x:0,y:0},right={x:0,y:0},press=new Set()
 const controller=new AbortController(),options={signal:controller.signal}
 const on=(node,type,fn)=>node.addEventListener(type,fn,options)
 const set=(el,v)=>{if(el.textContent!==String(v))el.textContent=v}
 const buzz=length=>{if(state.vibration)haptic(length)}
 let tap=false,oneShots={}
 const resize=(w,h)=>{W=w;H=h;aimX=w/2;aimY=h/2;mouse=false}
 const local=e=>point(e,root.getBoundingClientRect())
 function bindStick(name,vector){
  const el=$(name),thumb=el.querySelector('i')
  function reset(){
   el.classList.remove('active')
   vector.x=0;vector.y=0;vector.owner=null
   thumb.style.transform=''
  }
  vector.reset=reset
  function motion(e){
   if(vector.owner!==e.pointerId)return
   const rect=el.getBoundingClientRect(),p=point(e,rect),radius=el.clientWidth/2
   const dx=(p.x-radius)/radius,dy=(p.y-radius)/radius
   const mag=Math.hypot(dx,dy)||1,amount=clip((mag-.09)/.68,0,1)
   vector.x=dx/mag*amount;vector.y=dy/mag*amount
   thumb.style.transform='translate('+vector.x*radius*.6+'px,'+vector.y*radius*.6+'px)'
   if(vector===right)mouse=false
  }
  on(el,'pointerdown',e=>{
   if(vector.owner!=null)return
   e.preventDefault();el.setPointerCapture(e.pointerId)
   vector.owner=e.pointerId;el.classList.add('active');motion(e)
  })
  on(el,'pointermove',motion)
  for(const ev of ['pointerup','lostpointercapture','pointercancel'])on(el,ev,e=>{if(vector.owner===e.pointerId)reset()})
 }
 bindStick('.move',left);bindStick('.aim',right)
 const overlay=$('.overlay')
 function hover(e){
  if(e.pointerType!=='mouse'&&e.pointerId!==overlay.activeTouch)return
  const pos=local(e);aimX=pos.x;aimY=pos.y;mouse=true
 }
 on(overlay,'pointerdown',e=>{
  if(e.button===2)return
  overlay.setPointerCapture(e.pointerId)
  overlay.activeTouch=e.pointerId
  hover(e);held=true;tap=true
 })
 on(overlay,'pointermove',hover)
 for(const ev of ['pointerup','pointercancel','lostpointercapture'])on(overlay,ev,e=>{
  if(e.pointerId===overlay.activeTouch){held=false;overlay.activeTouch=null}
 })
 on($('#shoot'),'pointerdown',e=>{e.preventDefault();$('#shoot').setPointerCapture(e.pointerId);press.add(e.pointerId);tap=true;if(e.pointerType==='mouse')mouse=false})
 for(const ev of ['pointerup','pointercancel','lostpointercapture'])on($('#shoot'),ev,e=>press.delete(e.pointerId))
 function clear(){
   oneShots={};left.reset();right.reset();keys.clear();press.clear();held=false;tap=false;overlay.activeTouch=null
 }
 function refresh(){
  for(const [id,pressed] of [['scope',sniper],['zoom',zoom>1],['laser',laser]])$('#'+id).setAttribute('aria-pressed',pressed)
  set($('#zoom small'),(sniper?zoom*(mods.scope?2.5:2):zoom)+'×')
 }
 function cmd(id){
   if(id==='deploy')return doDeploy()
   if(id==='jump'||id==='crouch'||id==='ride'){
     if(id==='ride'&&!game.district)return
     oneShots[id]=true
     if(id==='ride'){sniper=false;zoom=1;refresh()}
     cue('tap');return
   }
   if(['view','flight','skill'].includes(id))return doCommand(id)
   if(id==='ammo')return doReload()
   if(id==='scope'){sniper=!sniper;mouse=false}
   if(id==='zoom')zoom=zoom===1?1.5:zoom===1.5?2:1
   if(id==='laser')laser=!laser
   refresh();cue('tap');buzz(12)
 }
 refresh()
 for(const id of ['deploy','scope','zoom','laser','ride','flight','view','skill','crouch','jump'])if($('#'+id))on($('#'+id),'click',()=>cmd(id))
 on($('.ammo'),'click',doReload)
 on($('.hud .square'),'click',pause)
 on(root,'contextmenu',e=>{e.preventDefault();if(e.target===overlay)cmd('scope')})
 on(window,'blur',clear)
 const actions={KeyR:'ammo',KeyQ:'deploy',KeyZ:'zoom',KeyL:'laser',KeyC:'scope',KeyE:'skill',KeyV:'view',KeyF:'jump',KeyB:'crouch',KeyT:'flight',KeyG:'ride'}
 on(window,'keydown',e=>{
  if(document.querySelector('dialog').open)return
  if(actions[e.code]&&!e.repeat)cmd(actions[e.code])
  if(e.code==='Space'){e.preventDefault();if(!e.repeat)tap=true}
  keys.add(e.code)
 },)
 on(window,'keyup',e=>keys.delete(e.code))
 let padPrevious=[]
 function read(p,dt){
   const key=k=>Number(keys.has(k))
   let sx=left.x+key('KeyD')-key('KeyA'),sz=-left.y+key('KeyW')-key('KeyS')
   let dx=right.x+key('ArrowRight')-key('ArrowLeft'),dy=right.y+key('ArrowDown')-key('ArrowUp')
   const pad=navigator.getGamepads?.()?.[0]
   let padFire=false
   if(pad?.connected){
    const axis=n=>Math.abs(pad.axes[n])>.15?pad.axes[n]:0
    sx+=axis(0);sz-=axis(1);dx+=axis(2);dy+=axis(3)
    padFire=pad.buttons[7]?.pressed
    for(const [idx,id] of [[0,'jump'],[1,'crouch'],[10,'ride'],[11,'skill'],[6,'scope'],[2,'ammo'],[3,'deploy'],[4,'zoom'],[5,'laser']]){
      if(pad.buttons[idx]?.pressed&&!padPrevious[idx])cmd(id)
    }
    padPrevious=pad.buttons.map(b=>b.pressed)
   }
   if(dx||dy)mouse=false
   const mag=sniper?zoom*(mods.scope?2.5:2):zoom
   if(mouse&&held&&aimX<.07*W)dx=-.74
   if(mouse&&held&&aimX>.93*W)dx=.74
   const sensitivity=(state.sensitivity||100)/100
   if(!mouse){aimX=W/2;aimY=H/2}
   p.yaw=wrap(p.yaw+Math.sign(dx)*clip(dx**2,0,1)*dt*.00291*sensitivity/mag)
   p.pitch=clip(p.pitch-Math.sign(dy)*clip(dy**2,0,1)*dt*.00175*sensitivity/mag,-.97,.97)
   const focal=H/(2*Math.tan(55*Math.PI/360))*mag
   const vx=(aimX-W/2)/focal,vy=(H/2-aimY)/focal,forward=Math.cos(p.pitch)-vy*Math.sin(p.pitch)
   const off=Math.atan2(vx,forward),up=Math.atan2(vy*Math.cos(p.pitch)+Math.sin(p.pitch),Math.hypot(vx,forward))-p.pitch
   const isFiring=!!(held||keys.has('Space')||press.size||padFire||state.edgeFire&&Math.hypot(right.x,right.y)>.95)
   const input={...oneShots,run:!!(key('ShiftLeft')||key('ShiftRight')||Math.hypot(left.x,left.y)>.96),side:clip(sx,-1,1),fwd:clip(sz,-1,1),fire:isFiring,tap,off,up}
   tap=false;oneShots={}
   return {input,x:aimX,y:aimY,laser,sniper,mag,focal}
 }
 function radar(g,p,units){
   const city=mapOf(g)
   ctx.clearRect(0,0,328,328)
   const until=g.scan[p.team],opacity=scanOpacity(until,g.t)
   ctx.save()
   ctx.translate(164,164)
   ctx.beginPath();ctx.arc(0,0,161,0,2*Math.PI);ctx.clip()
   ctx.fillStyle='#0b1126ca';ctx.fillRect(-164,-164,328,328)
   for(const radius of [55,105,157]){
    ctx.beginPath();ctx.arc(0,0,radius,0,2*Math.PI)
    ctx.strokeStyle=radius===157?'#d0e8ff73':'#b1c9ff42';ctx.lineWidth=radius===157?5:2;ctx.stroke()
   }
   ctx.fillStyle='#90fff320'
   ctx.beginPath();ctx.moveTo(0,0);ctx.arc(0,0,155,-2.28,-.86);ctx.fill()
   ctx.rotate(-p.yaw)
   if(city){
    ctx.save();ctx.scale(5,-5);ctx.translate(-p.x,-p.z)
    ctx.strokeStyle='#b5d3ff38'
    const routes=city.bridge?[[11,city.bridge]]:city.roads
    for(const [w,pts] of routes){
      if(!city.bridge&&Math.abs(pts[0]-p.x)+Math.abs(pts[1]-p.z)>140)continue
      ctx.beginPath()
      for(let j=0;j<pts.length;j+=2)ctx.lineTo(pts[j],pts[j+1])
      if(city.bridge){ctx.fillStyle='#beccfc4f';ctx.fill()}
      else{ctx.lineWidth=w;ctx.stroke()}
    }
    ctx.restore()
   }else{ctx.strokeStyle='#8dadf46b';ctx.lineWidth=2;ctx.strokeRect((-limit-p.x)*5,(p.z-limit)*5,limit*10,limit*10)}
   if(opacity&&state.motion){
    const r=((g.t%1300)/1300)
    ctx.beginPath();ctx.arc(0,0,156*r,0,Math.PI*2);ctx.strokeStyle='rgba(110,255,194,'+((1-r)*opacity)+')';ctx.lineWidth=5;ctx.stroke()
   }
   for(const u of units){
    if(!u.ally&&(!opacity||u.companion))continue
    const x=(u.x-p.x)*5,z=(p.z-u.z)*5
    const s=Math.min(1,139/(Math.hypot(x,z)||1))
    ctx.globalAlpha=u.ally?1:opacity
    ctx.fillStyle=u.ally?(u.companion?'#ceff65':'#56f6ff'):'#ff526e'
    ctx.strokeStyle='#141c39';ctx.lineWidth=4
    ctx.beginPath()
    if(u.companion)ctx.rect(x*s-8,z*s-8,16,16)
    else ctx.arc(x*s,z*s,13,0,Math.PI*2)
    ctx.fill();ctx.stroke()
   }
   ctx.restore()
   ctx.fillStyle='white';ctx.save();ctx.translate(164,164);ctx.beginPath();ctx.moveTo(0,-22);ctx.lineTo(15,14);ctx.lineTo(0,8);ctx.lineTo(-15,14);ctx.closePath();ctx.fill();ctx.restore()
   set($('.radar-unit strong'),g.t<until?'SCAN  '+Math.ceil((until-g.t)/1000)+'s':opacity?'FADING':'RADAR')
   $('.radar-unit').classList.toggle('scanning',opacity>0)
 }
 let lastRadar=-100
 const caption=$('.tip')
 function update(g,p,units,text){
  const def=stats(p.gun)
  const riding=p.vehicle>=0
  const skill=pilotStats(p.look)
  const city=mapOf(g)
  root.classList.toggle('riding',riding)
  root.classList.toggle('flying',!!g.trip)
  if(root.dataset.gait!==p.gait)root.dataset.gait=p.gait
  const trip=g.trip,flight=$('.flight-screen')
  flight.hidden=!trip
  if(trip){
    const progress=clip((g.t-trip.start)/travelTime,0,1)
    flight.style.setProperty('--cloud',Math.max(0,1-13*Math.abs(.5-progress)))
    set($('.flight-details span'),aircraft[trip.ride]+'  •  '+districts[trip.from].label+' to '+districts[trip.to].label)
    set($('.flight-details strong'),districts[trip.to].area)
    $('.flight-details i').style.width=progress*100+'%'
  }
  const car=riding&&g.vehicles.find(x=>x.id===p.vehicle)
  set($('.map-name'),car?motors[car.type].name+'  •  '+Math.round(Math.abs(car.speed)*3.6)+' km/h':city?city.label+'  •  '+city.area:'')
  if($('#ride'))set($('#ride small'),riding?'Exit':'Ride')
  if($('#flight'))set($('#flight small'),g.flightReady>g.t?Math.ceil((g.flightReady-g.t)/1000)+'s':'Fly')
  set($('#crouch small'),p.crouch?'Stand':p.gait==='sprint'?'Slide':'Duck')
  set($('#skill small'),p.skillReady>g.t?Math.ceil((p.skillReady-g.t)/1000)+'s':skill.short)
  $('#skill').setAttribute('aria-pressed',p.skillUntil>g.t)
  $('#crouch').setAttribute('aria-pressed',!!p.crouch)
  set($('.move span'),riding?'DRIVE':p.gait==='sprint'?'RUN':'MOVE')
  const boss=g.titan&&g.drones[0]
  $('.boss-bar').hidden=!boss
  root.classList.toggle('titan-intro',!!boss&&boss.action==='intro')
  if(boss){
   set($('.boss-bar b'),'PHASE '+boss.phase+' • '+Math.ceil(boss.hp/boss.max*100)+'%')
   $('.boss-meter i').style.width=(100*boss.hp/boss.max)+'%'
   set($('.boss-bar span'),boss.action==='intro'?'TITAN PROTOCOL':boss.warning)
   $('.boss-bar').classList.toggle('alarm',['slam','charge'].includes(boss.action))
  }
  set($('#wave'),online?Math.max(0,Math.ceil((g.length-g.t)/1000))+'s':g.titan?'Titan Hunt':g.type==='practice'?'Practice':'Wave '+g.wave)
  set($('.points'),online?g.scores[p.team]+'  /  '+(g.type==='free'?Math.max(0,...g.scores.filter((_,i)=>i!==p.team)):g.scores[1-p.team]):p.score.toLocaleString()+' PTS')
  set($('.health span'),g.type==='practice'?'∞':p.hp+' / '+p.max)
  $('.health i').style.width=100*p.hp/p.max+'%'
  set($('.ammo span'),p.charge?'Reload':' '+p.ammo+' / '+def.capacity)
  $('.ammo i').style.width=(p.charge?clip(1-(p.charge-g.t)/rechargeOf(p),0,1):p.ammo/def.capacity)*100+'%'
  $('.ammo').classList.toggle('low',p.ammo<=def.capacity*.22)
  const active=p.flight>g.t
  set($('#deploy small'),active?Math.ceil((p.flight-g.t)/1000)+'s':p.ready>g.t?Math.ceil((p.ready-g.t)/1000)+'s':'Drone')
  $('#deploy').setAttribute('aria-pressed',active)
  $('#deploy').classList.toggle('cooling',!active&&p.ready>g.t)
  set(caption,text)
  if(g.t-lastRadar>=56||g.t===0){radar(g,p,units);lastRadar=g.t}
 }
 return {read,resize,clear,update,buzz,destroy(){controller.abort()}}
}
