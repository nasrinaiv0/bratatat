import {cargo,needsSupply,supplyAt} from './src/ar/supplies.js'
import {makeCompass,streetPlan} from './src/field/compass.js'
import {matchFeed} from './src/field/feed.js'
import {Spring} from './src/field/springs.js'
import { bindAction, bindMenuAction } from './src/input/action.js'
import {focalPixels,screenRay} from './src/physics/reticle.js'
import {shields} from './src/shops/terminal.js'
import {cityTitle} from './src/missions/scenario.js'
import {profile,layout,place,safeInsets} from './profiles.js'
import {haptic} from './native.js'
import {pilotStats,aircraft} from './pilots.js'
import {mapOf,destination,districts,travelTime,hiddenByBlock} from './districts.js'
import {motors} from './vehicles.js'
import { createElement, Store, Navigation2, Crosshair, ArrowLeftRight, Footprints, ZoomIn, ScanLine, Drone, Pause, RotateCw, X, Target, CarFront, ArrowUp, ChevronsDown, Zap, Plane, View, Heart, Shield, Focus } from 'lucide'
import {roles,reconGoal,clip,wrap,stats,rechargeOf,scanOpacity,limit} from './rules.js'
import {point} from './view3d.js'
import {asset} from './assets.js'
function icon(shape,n=22){
 const el=createElement(shape)
 el.setAttribute('width',n);el.setAttribute('height',n);el.setAttribute('stroke-width',2.4)
 return el.outerHTML
}
export function controls({root,online,gun,mods,state,pause,cue,doReload,doDeploy,doCommand,game,canFly,live}){
 const pref=profile(state)
 const tactical=pref.tactical&&!live
 root.classList.toggle('camera-play',live)
 root.classList.toggle('anchored',live&&!!game.ar)
 root.classList.toggle('tactical',tactical)
 const action=(name,label,shape,txt)=>`<button id="${name}" class="round-btn" title="${label}" aria-label="${label}">${icon(shape)}<small>${txt}</small></button>`
 root.innerHTML=`<video autoplay muted playsinline></video><div class="scenery"></div><div class="shade"></div>
 <img class="no-gl" src="${asset('fps')}" hidden alt=""><canvas class="overlay"></canvas>
 <div class="hud">
 <button id="pause" class="square" aria-label="${online?'Leave':'Pause'}">${icon(online?X:Pause)}</button>
 <button id="center" class="square recenter" hidden aria-label="Recenter phone aim">${icon(Target,20)} <small>Recenter</small></button>
 <div class="travel-tools">
 ${live?'':action('view','Switch camera view',View,'View')}
 ${game.district?action('ride','Enter or exit vehicle',CarFront,'Ride'):''}
 ${canFly?action('flight','Fly between cities',Plane,'Fly'):''}
 </div>
 ${online?'<span class="ping"></span>':''}
 <div class="status"><strong id="wave"></strong><span class="points"></span>
   ${tactical&&game.type!=='patrol'&&!game.titan?'<div class="heading" aria-hidden="true"></div>':''}
 </div>
 <button class="ammo" aria-label="Reload"><div><span></span> ${icon(RotateCw,18)}</div><div class="charge"><i></i></div>${game.ar?'<small class="packs"></small>':''}</button>
 </div>
 ${tactical?'<div class="event-feed" aria-hidden="true"></div>':''}
 <div class="radar-unit"><canvas class="map" width="328" height="328"></canvas><strong></strong>
   <div class="recon" role="meter" aria-label="Eliminations toward team scan" aria-valuemin="0" aria-valuemax="${reconGoal}">${'<i></i>'.repeat(reconGoal)}</div>
 </div>
 <div class="boss-bar" hidden><div><strong>COLOSSUS</strong><b></b></div><div class="boss-meter"><i></i></div><span></span></div>
 <div class="health ${online?'online':''}">${icon(online?Shield:Heart,17)}<span></span><div><i></i>${game.ar?'<i class="armor-meter"></i>':''}</div>${game.ar?'<small class="vital-warning"></small>':''}</div>
 ${game.ar?`<div class="floor-hint"></div>
 <button id="collect" aria-label="Collect supply" hidden>${icon(ScanLine,19)}<span></span></button>`:''}
 <button id="interact" hidden>${icon(Store,18)}<span></span></button>
 <div class="task-target" hidden>${icon(Navigation2,14)}<span></span></div>
 <div class="tip"></div><div class="flight-screen" hidden><div class="flight-details"><span></span><strong></strong><div><i></i></div></div></div>
 <div class="map-name"></div>
 ${action('sprint','Toggle sprint',Footprints,'Run')}
 <div class="stick move" role="group" aria-label="Move joystick"><i></i><span>MOVE</span></div>
 <div class="left-actions">${action('deploy','Deploy drone and scan',Drone,'Drone')}${action('skill','Character ability',Zap,'Skill')}</div>
 <div class="motion-tools">${action('jump','Jump',ArrowUp,'Jump')}${action('crouch','Crouch or slide',ChevronsDown,'Duck')}</div>
 <div class="stick aim" role="group" aria-label="Aim joystick"><i></i><span>AIM</span></div>
 ${live?'<button class="utilities" aria-expanded="false" aria-label="Drone menu">'+icon(Drone,18)+'<span></span></button>':''}
 <button id="shoot" aria-label="Fire">${icon(Crosshair,32)}${live?'<small>FIRE</small>':''}</button>
 ${pref.extraFire?`<button id="shoot2" aria-label="Secondary fire pad">${icon(Crosshair,32)}</button>`:''}
 <div class="abilities">
 ${action('swap','Switch weapon',ArrowLeftRight,'Swap')}
 ${action('scope',live?'Aim':'Sniper scope',Focus,live?'AIM':'Scope')}
 ${action('zoom','Zoom',ZoomIn,'1×')}
 ${action('laser','Laser',ScanLine,'Laser')}
 </div>`
 // Each arena owns its controls for the lifetime of this closure.
 const nodes=new Map()
 const $=s=>{
   if(!nodes.has(s))nodes.set(s,root.querySelector(s))
   return nodes.get(s)
 }
 const hide=(el,value)=>{if(el.hidden!==value)el.hidden=value}
 const pressed=(el,value)=>{
   if(el.getAttribute('aria-pressed')!==String(value))el.setAttribute('aria-pressed',value)
 }
 if(live){
   const drawer=document.createElement('div')
   drawer.className='tool-drawer'
   root.append(drawer)
   drawer.append($('#deploy'))
   if(game.ar){
     drawer.insertAdjacentHTML('beforeend',action('formation','Hold position',Navigation2,'Hold')+
       '<span class="drone-report" hidden></span>')
     $('#formation').hidden=true
   }
   drawer.append($('#skill'))
   if(game.type!=='party')drawer.append($('#swap'),$('#center'))
   else $('#swap').hidden=true
 }
 const map=$('.map'),ctx=map.getContext('2d')
 const sight=new Spring(6.6,1)
 let magnification=1,W,H,aimX,aimY,mouse=false,held=false,zoom=1,sniper=false,laser=mods.laser
 const keys=new Set(),left={x:0,y:0},right={x:0,y:0},press=new Map()
 const controller=new AbortController(),options={signal:controller.signal}
 const on=(node,type,fn)=>node.addEventListener(type,fn,options)
 const set=(el,v)=>{if(el.textContent!==String(v))el.textContent=v}
 const buzz=length=>{if(state.vibration)haptic(length)}
 let tap=false,oneShots={},positions={},sprinting=false,touch=null,swipeX=0,swipeY=0
 const zones={radar:'.radar-unit',health:'.health',aim:'.aim',move:'.move',ammo:'.ammo',status:'.status'}
 const resize=(w,h)=>{
   W=w;H=h;aimX=w/2;aimY=h/2;mouse=false
   positions=layout(pref,W,H,safeInsets(root))
   if(live){
     root.classList.toggle('southpaw',pref.left)
     const edge=Math.max(safeInsets(root).x,w*.04),size=positions.shoot.width
     for(const id of ['health','ammo','pause']){
       if(pref.positions[id])continue
       const pos=positions[id],pause=id==='pause'
       const left=(id!=='ammo')!==pref.left
       const inset=Math.max(edge+18,w*(pause?.097:.08))
       pos.x=left?inset:w-inset
       pos.y=pause?Math.max(pos.y,h*.07):h*.38
       pos.width=pause?Math.max(36,h*.083):Math.max(88,h*.26)
       pos.height=pause?pos.width:h*.4
     }
     for(const id of ['scope','shoot']){
       if(pref.positions[id])continue
       const pos=positions[id]
       const side=(id==='scope')!==pref.left
       pos.width=pos.height=id==='scope'?positions.scope.width*1.38:size
       const inset=Math.max(edge+pos.width*.62,w*.146)
       pos.x=side?inset:w-inset
       pos.y=Math.min(h*.742,h-pos.width*.6-safeInsets(root).bottom)
     }
   }
   if(feed){
     const box=positions.health,el=$('.event-feed')
     el.style.top=box.y+box.height*.5+5+'px'
     el.style.width=box.width+'px'
     el.style.left=box.x-box.width*.5+'px'
   }
   const status=positions.status
   if(status&&Math.abs(status.x-W*.5)<W*.21&&status.y<H*.22)
    root.style.setProperty('--below-status',Math.round(status.y+status.height*.5+6)+'px')
   for(const [key,box] of Object.entries(positions)){
     const el=$(zones[key]||'#'+key)
     if(el){el.classList.add('layout-unit');place(el,box)}
   }
 }
 const local=e=>point(e,root.getBoundingClientRect())
 function bindStick(name,vector){
  const el=$(name),thumb=el.querySelector('i')
  function reset(){
   el.classList.remove('active')
   vector.x=0;vector.y=0;vector.owner=null
   thumb.style.transform=''
   if(vector===left&&positions.move&&pref.floating)place(el,positions.move)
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
  vector.engage=(e,floating=false)=>{
    if(vector.owner!=null)return
    e.preventDefault()
    if(floating){
      const pos=local(e),box=positions.move
      place(el,{...box,x:clip(pos.x,box.width*.35,W-box.width*.35),y:clip(pos.y,box.height*.35,H-box.height*.35)})
    }
    el.setPointerCapture(e.pointerId)
    vector.owner=e.pointerId;el.classList.add('active');motion(e)
  }
  on(el,'pointerdown',e=>vector.engage(e))
  on(el,'pointermove',motion)
  for(const ev of ['pointerup','lostpointercapture','pointercancel'])on(el,ev,e=>{if(vector.owner===e.pointerId)reset()})
 }
 bindStick('.move',left);bindStick('.aim',right)
 const overlay=$('.overlay')
 function hover(e){
  if(live&&!touch)return
  if(touch?.id===e.pointerId){
    const pos=local(e)
    swipeX+=pos.x-touch.x;swipeY+=pos.y-touch.y
    touch.distance+=Math.hypot(pos.x-touch.x,pos.y-touch.y)
    Object.assign(touch,pos);mouse=false;return
  }
  if(e.pointerType!=='mouse'&&e.pointerId!==overlay.activeTouch)return
  const pos=local(e);aimX=pos.x;aimY=pos.y;mouse=true
 }
 on(overlay,'pointerdown',e=>{
  if(e.button===2)return
  if(live){
   if(game.type!=='party'&&!touch){overlay.setPointerCapture(e.pointerId);touch={...local(e),id:e.pointerId,distance:0,t:performance.now()}}
   return
  }
  if(e.pointerType!=='mouse'){
    const pos=local(e),onLeft=pref.left?pos.x>W*.63:pos.x<W*.37
    if(pref.floating&&onLeft&&pos.y>H*.28&&left.owner==null)return left.engage(e,true)
    if(pref.swipe){
      if(touch!=null)return
      overlay.setPointerCapture(e.pointerId)
      touch={...pos,id:e.pointerId,distance:0,t:performance.now()};mouse=false;return
    }
  }
  overlay.setPointerCapture(e.pointerId)
  overlay.activeTouch=e.pointerId
  hover(e);held=true;tap=true
 })
 on(overlay,'pointermove',hover)
 for(const ev of ['pointerup','pointercancel','lostpointercapture'])on(overlay,ev,e=>{
  if(e.pointerId===touch?.id){
    if(!live&&ev==='pointerup'&&touch.distance<7&&performance.now()-touch.t<260)tap=true
    touch=null
  }
  if(e.pointerId===overlay.activeTouch){held=false;overlay.activeTouch=null}
 })
 for(const btn of root.querySelectorAll('#shoot,#shoot2')){
   on(btn,'click',e=>{if(!e.detail&&!e.pointerType)tap=true})
   on(btn,'pointerdown',e=>{
     if(e.button!==0)return
     e.preventDefault()
     btn.setPointerCapture(e.pointerId)
     press.set(e.pointerId,{button:btn,...local(e)})
     btn.classList.add('held')
     tap=true;mouse=false
   })
   // One thumb can steer a burst while the other stays on MOVE.
   on(btn,'pointermove',e=>{
     const finger=press.get(e.pointerId)
     if(!finger||!pref.swipe||live||e.pointerType==='mouse')return
     const pos=local(e)
     if(!finger.drag&&Math.hypot(pos.x-finger.x,pos.y-finger.y)<4)return
     swipeX+=pos.x-finger.x;swipeY+=pos.y-finger.y
     Object.assign(finger,pos,{drag:true})
     mouse=false
   })
   for(const ev of ['pointerup','pointercancel','lostpointercapture'])on(btn,ev,e=>{
     if(!press.delete(e.pointerId))return
     if(!Array.from(press.values()).some(finger=>finger.button===btn))btn.classList.remove('held')
   })
 }
 function clear(){
   for(const {button} of press.values())button.classList.remove('held')
   touch=null;swipeX=swipeY=0;oneShots={};left.reset();right.reset();keys.clear();press.clear();held=false;tap=false;overlay.activeTouch=null
 }
 function refresh(){
  for(const [id,pressed] of [['scope',sniper],['zoom',zoom>1],['laser',laser]])$('#'+id).setAttribute('aria-pressed',pressed)
  set($('#zoom small'),(sniper?zoom*(mods.scope?2.5:2):zoom)+'×')
 }
 const utilities=$('.utilities')
 function menu(open){
   root.classList.toggle('tools-open',open)
   utilities?.setAttribute('aria-expanded',String(open))
 }
 const pressAction=(el,fn)=>bindAction(el,fn,controller.signal)
 if(live)bindMenuAction(utilities,()=>menu(!root.classList.contains('tools-open')),controller.signal)
 function cmd(id){
   if(live){
    menu(false)
    if(['jump','crouch','sprint','view','flight','ride'].includes(id)||game.type==='party'&&id==='swap')return
   }
   if(id==='deploy')return doDeploy()
   if(id==='sprint'){sprinting=!sprinting;$('#sprint').setAttribute('aria-pressed',sprinting);cue('tap');return}
   if(id==='swap'){sniper=false;refresh()}
   if(id==='jump'||id==='crouch'||id==='ride'||id==='swap'){
     if(id==='ride'&&!game.district)return
     oneShots[id]=true
     if(id==='ride'){sniper=false;zoom=1;refresh()}
     cue('tap');return
   }
   if(['view','flight','skill','interact','center','formation'].includes(id))return doCommand(id)
   if(id==='ammo')return doReload()
   if(id==='scope'){sniper=!sniper;mouse=false}
   if(id==='zoom')zoom=zoom===1?1.5:zoom===1.5?2:1
   if(id==='laser')laser=!laser
   refresh();cue('tap');buzz(12)
 }
 refresh()
 for(const id of ['deploy','formation','scope','zoom','laser','ride','flight','view','skill','crouch','jump','sprint','swap','center']){
   const button=$('#'+id)
   if(button)pressAction(button,()=>cmd(id))
 }
 bindMenuAction($('#interact'),()=>cmd('interact'),controller.signal)
 pressAction($('.ammo'),doReload)
 let currentItem
 if(game.ar)pressAction($('#collect'),()=>{
   if(currentItem!==undefined)doCommand('collect',currentItem)
 })
 bindMenuAction($('#pause'),pause,controller.signal)
 on(root,'contextmenu',e=>{e.preventDefault();if(e.target===overlay)cmd('scope')})
 on(window,'blur',clear)
 on(document,'visibilitychange',()=>{if(document.hidden)clear()})
 const actions={KeyX:'swap',KeyI:'interact',KeyR:'ammo',KeyQ:'deploy',KeyZ:'zoom',KeyL:'laser',KeyC:'scope',KeyE:'skill',KeyV:'view',KeyF:'jump',KeyB:'crouch',KeyT:'flight',KeyG:'ride'}
 on(window,'keydown',e=>{
  if(document.querySelector('dialog').open)return
  if(actions[e.code]&&!e.repeat)cmd(actions[e.code])
  if(e.code==='Space'){e.preventDefault();if(!e.repeat)tap=true}
  keys.add(e.code)
 },)
 on(window,'keyup',e=>keys.delete(e.code))
 let padPrevious=[]
 function read(p,dt,g=game){
   const key=k=>Number(keys.has(k))
   let sx=left.x+key('KeyD')-key('KeyA'),sz=-left.y+key('KeyW')-key('KeyS')
   let dx=right.x+key('ArrowRight')-key('ArrowLeft'),dy=right.y+key('ArrowDown')-key('ArrowUp')
   const pad=navigator.getGamepads?.()?.[0]
   let padFire=false
   if(pad?.connected){
    const axis=n=>Math.abs(pad.axes[n])>.15?pad.axes[n]:0
    sx+=axis(0);sz-=axis(1);dx+=axis(2);dy+=axis(3)
    padFire=pad.buttons[7]?.pressed
    for(const [idx,id] of [[0,'jump'],[1,'crouch'],[10,'ride'],[11,'skill'],[6,'scope'],[2,'ammo'],[3,'deploy'],[4,'zoom'],[5,'laser'],[12,'swap'],[13,'sprint'],[14,'interact'],[15,'view']]){
      if(pad.buttons[idx]?.pressed&&!padPrevious[idx])cmd(id)
    }
    padPrevious=pad.buttons.map(b=>b.pressed)
   }
   if(live){sx=sz=0;mouse=false}
   if(game.type==='party'||game.ar?.floor)dx=dy=swipeX=swipeY=0
   if(dx||dy)mouse=false
   sight.target=sniper?1:0
   const ads=state.motion?sight.step(dt*.001):sight.target
   const targetZoom=sniper?zoom*(mods.scope?2.5:2):zoom
   magnification=state.motion?magnification+(targetZoom-magnification)*(1-Math.exp(-dt/39)):targetZoom
   const mag=Math.abs(targetZoom-magnification)<.005?targetZoom:magnification
   if(mouse&&held&&aimX<.07*W)dx=-.74
   if(mouse&&held&&aimX>.93*W)dx=.74
   // Slow down over a visible robot without snapping the view.
   let centred=false,friction=1
   if(!live&&!mouse&&!online&&(pref.assist||pref.auto)&&p.vehicle<0){
     for(const u of g.drones){
       if(u.hp<1||u.action==='intro')continue
       const d=Math.hypot(u.x-p.x,u.z-p.z)
       const err=Math.hypot(wrap(Math.atan2(u.x-p.x,u.z-p.z)-p.yaw),Math.atan2(u.y-p.y,d)-p.pitch)
       const radius=Math.atan2(u.size,d)
       if(err>radius+.046||hiddenByBlock(mapOf(g),p,u))continue
       if(pref.assist)friction=.72
       if(err<radius*.79)centred=true
     }
   }
   const sensitivity=pref.model[gun.base]/100*(sniper?pref.ads/100:1)*friction/mag
   if(!mouse){aimX=W/2;aimY=H/2}
   if(dt>0){
     const scale=2.49/Math.max(H,210)
     p.yaw=wrap(p.yaw+(Math.sign(dx)*clip(dx**2,0,1)*dt*.00291+swipeX*scale)*pref.x*.01*sensitivity)
     const pitchLimit=game.ar?1.51:.97
     p.pitch=clip(p.pitch-(Math.sign(dy)*clip(dy**2,0,1)*dt*.00175+swipeY*scale*.74)*pref.y*.01*sensitivity,-pitchLimit,pitchLimit)
   }
   swipeX=swipeY=0
   const focal=focalPixels(H,mag)
   const {off,up}=screenRay(aimX,aimY,W,H,focal,p.pitch)
   const isFiring=!!(held||keys.has('Space')||press.size||padFire||!online&&pref.auto&&centred||!online&&state.edgeFire&&Math.hypot(right.x,right.y)>.95)
   const input={...oneShots,run:!!(sprinting||key('ShiftLeft')||key('ShiftRight')||Math.hypot(left.x,left.y)>.96),side:clip(sx,-1,1),fwd:clip(sz,-1,1),fire:isFiring,tap,off,up}
   tap=false;oneShots={}
   return {input,live,ads,x:aimX,y:aimY,laser,sniper,mag,focal}
 }
 let plan,planCity
 function radar(g,p,units,patrol){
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
   if(tactical){
     ctx.fillStyle='#fbd258'
     ctx.beginPath();ctx.moveTo(0,-159);ctx.lineTo(11,-132);ctx.lineTo(-11,-132);ctx.fill()
   }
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
    if(tactical&&city.urban){
      if(planCity!==city){plan=streetPlan(city);planCity=city}
      ctx.fillStyle='#596671'
      ctx.strokeStyle='#9dabb1'
      ctx.lineWidth=.23
      ctx.fill(plan);ctx.stroke(plan)
    }
    ctx.restore()
    if(!online&&!g.titan&&city.urban){
     for(const shop of city.urban.shops){
       const dx=(shop.entry[0]-p.x)*5,dz=(p.z-shop.entry[1])*5
       if(Math.hypot(dx,dz)>150)continue
       ctx.fillStyle=patrol?.visit.shops.includes(shop.id)?'#66778d':shop.accent
       ctx.fillRect(dx-7,dz-7,14,14)
     }
    }
    if(patrol?.target){
     const [x,z]=patrol.target.point
     const dx=(x-p.x)*5,dz=(p.z-z)*5,r=Math.min(1,141/(Math.hypot(dx,dz)||1))
     ctx.strokeStyle='#c1ff42';ctx.lineWidth=6
     ctx.beginPath();ctx.arc(dx*r,dz*r,13,0,Math.PI*2);ctx.stroke()
    }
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
 const recon=$('.recon'),heading=$('.heading')
 const compass=heading&&makeCompass(heading)
 const feed=tactical?matchFeed($('.event-feed')):null
 let lastRadar=-100,lastRecon=-1,lastTint,lastAmmo
 const caption=$('.tip')
 function cameraOverlay(g,p,canCollect){
   const {playlist,coop,teams,lives,waves}=g.ar
   const score=g.scores[p.team]
   set($('.points'),playlist==='survival'?'Wave '+g.wave+'/'+waves+'  ·  '+lives+' lives':
    coop?score+' PTS':score+'  /  '+(teams?g.scores[1-p.team]:Math.max(0,...g.scores.filter((_,i)=>i!==p.team))))
   $('.armor-meter').style.height=(p.armor/Math.max(p.maxArmor,1)*100)+'%'
   root.classList.toggle('critical',p.hp>0&&p.hp<=p.max*.25)
   root.classList.toggle('protected',p.shield>g.t)
   set($('.vital-warning'),p.shield>g.t?'SHIELD':p.hp>0&&p.hp<=p.max*.25?'LOW HP':'')
   set($('.packs'),playlist==='range'?'∞ MAGS':p.packs+' MAG'+(p.packs===1?'':'S'))
   const item=canCollect?supplyAt(g,p):null
   const useful=item&&needsSupply(g,p,item)
   currentItem=useful?item.id:undefined
   hide($('#collect'),!useful)
   if(useful){
     set($('#collect span'),'Collect '+cargo[item.kind].label.toLowerCase())
     $('#collect').style.setProperty('--pickup','#'+cargo[item.kind].tone.toString(16))
   }
   const need=playlist!=='range'&&!p.packs
   const tip=!p.hp||!g.t||g.suspended||g.over||useful?'':
     item?cargo[item.kind].label+' full':
     p.pitch<-.33?canCollect?'Center a supply to collect':'Find a level floor':
     need?'Look down for magazines':''
   set($('.floor-hint'),tip)
 }
 function update(g,p,units,text,shop,patrol,latency,canCollect=false){
  compass?.(g,p)
  feed?.update(g.t)
  if(!live&&lastRecon!==(p.recon||0)){
    lastRecon=p.recon||0
    recon.setAttribute('aria-valuenow',lastRecon)
    for(let i=0;i<reconGoal;i++)recon.children[i].classList.toggle('earned',i<lastRecon)
  }
  if(online)set($('.ping'),latency+' ms')
  if(live)set($('.utilities span'),p.flight>g.t?p.wing.battery+'%':p.ready>g.t?Math.ceil((p.ready-g.t)/1000)+'s':'Ready')
  const target=patrol?.target,task=$('.task-target')
  hide(task,!target||!!shop)
  if(target){
   const [x,z]=target.point
   set($('.task-target span'),target.name+'  •  '+Math.round(target.distance)+' m')
   $('.task-target svg').style.rotate=(Math.atan2(x-p.x,z-p.z)-p.yaw)+'rad'
  }
  hide($('#interact'),!shop)
  if(shop)set($('#interact span'),shop.name+'  ·  Open')
  if(lastTint!==(state.shieldTint||0)){
    lastTint=state.shieldTint||0
    root.style.setProperty('--shield-color',shields[lastTint]?.color||'#ff6678')
  }
  const def=stats(p.gun)
  const riding=p.vehicle>=0
  const skill=pilotStats(p.look)
  const city=mapOf(g)
  root.classList.toggle('riding',riding)
  root.classList.toggle('flying',!!g.trip)
  if(root.dataset.gait!==p.gait)root.dataset.gait=p.gait
  const trip=g.trip,flight=$('.flight-screen')
  hide(flight,!trip)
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
  pressed($('#skill'),p.skillUntil>g.t)
  pressed($('#crouch'),!!p.crouch)
  set($('.move span'),riding?'DRIVE':p.gait==='sprint'?'RUN':'MOVE')
  const boss=g.titan&&g.drones[0]
  hide($('.boss-bar'),!boss)
  root.classList.toggle('titan-intro',!!boss&&boss.action==='intro')
  if(boss){
   set($('.boss-bar b'),'PHASE '+boss.phase+' • '+Math.ceil(boss.hp/boss.max*100)+'%')
   $('.boss-meter i').style.width=(100*boss.hp/boss.max)+'%'
   set($('.boss-bar span'),boss.action==='intro'?cityTitle(city).toUpperCase():boss.warning)
   $('.boss-bar').classList.toggle('alarm',['slam','charge'].includes(boss.action))
  }
  set($('#wave'),patrol?'Patrol':online?Math.max(0,Math.ceil((g.length-g.t)/1000))+'s':g.titan?'Titan Hunt':g.type==='practice'?'Practice':'Wave '+g.wave)
  if(g.ar)cameraOverlay(g,p,canCollect)
  else set($('.points'),patrol?patrol.count+' / '+patrol.total:online?g.scores[p.team]+'  /  '+(p.ring||g.type==='free'?Math.max(0,...g.scores.filter((_,i)=>i!==p.team)):g.scores[1-p.team]):p.score.toLocaleString()+' PTS')
  set($('.health span'),g.type==='practice'?'∞':online?p.hp+' HP · '+p.armor+' AP':p.hp+' / '+p.max)
  $('.health i').style[live?'height':'width']=100*p.hp/p.max+'%'
  set($('.ammo span'),p.charge?'Reload':' '+p.ammo+' / '+def.capacity)
  if(live&&lastAmmo!==p.ammo){
    lastAmmo=p.ammo
    $('.charge').style.setProperty('--segment',100/Math.max(1,p.ammo)+'%')
  }
  $('.ammo i').style[live?'height':'width']=(p.charge?clip(1-(p.charge-g.t)/rechargeOf(p),0,1):p.ammo/def.capacity)*100+'%'
  $('.ammo').classList.toggle('low',p.ammo<=def.capacity*.22)
  const active=p.flight>g.t
  if(g.ar){
    const w=p.wing,role=roles[p.drone]
    const command=w?.hold?'Follow':'Hold'
    const deploy=$('#deploy'),formation=$('#formation'),report=$('.drone-report')
    const docking=w?.returning||w?.recall
    hide(formation,!active||!!docking)
    hide(report,!active)
    if(active){
      set($('#formation small'),command)
      const desc=w.hold?'Follow me':'Hold position'
      if(formation.title!==desc){formation.title=desc;formation.setAttribute('aria-label',desc)}
      const state=docking?'Returning':w.hold?'Holding':'Following'
      const supply=p.drone>=2&&p.drone<=4?'charges':'rounds'
      set(report,role+' L'+(1+p.droneRank)+'  ·  '+w.hp+' HP  ·  '+w.ammo+' '+supply+'  ·  '+state)
    }
    const caption=active?'Return drone':'Deploy drone and scan'
    if(deploy.title!==caption){deploy.title=caption;deploy.setAttribute('aria-label',caption)}
  }
  set($('#deploy small'),g.ar&&active?'Return':active?Math.ceil((p.flight-g.t)/1000)+'s':p.ready>g.t?Math.ceil((p.ready-g.t)/1000)+'s':'Drone')
  pressed($('#deploy'),active)
  $('#deploy').classList.toggle('cooling',!active&&p.ready>g.t)
  set(caption,text)
  if(!live&&(g.t-lastRadar>=56||g.t===0)){radar(g,p,units,patrol);lastRadar=g.t}
 }
 return {read,resize,clear,update,buzz,report:feed?.report,gyroScale:pref.gyro/100,
   equip(next,data){gun=next;mods=data;sniper=false;laser=mods.laser;zoom=1;refresh()},
   destroy(){controller.abort()}}
}
