import {chargeDisplay} from './src/field/display.js'
import {fieldFinish,fieldTexture,filmPass} from './src/field/film.js'
import {battlefieldSmoke} from './src/field/smoke.js'
import {pulseLayer} from './src/rendering/pulses.js'
import {environment} from './src/rendering/environment.js'
import {viewRig} from './src/rendering/first-person.js'
import {verticalFov,zoomFov} from './src/physics/reticle.js'
import {depthMask} from './src/ar/depth.js'
import {arenaProps} from './src/ar/props.js'
import {alignVisor,kitTemplate,mount,prepareKit,reloadPose} from './src/ar/kit.js'
import {flightLayer,prepareFlight} from './src/ar/flight.js'
import {cameraFrame,frameBank} from './src/ar/frames.js'
import {articulatedHands,prepareGlove} from './src/ar/loom.js'
import {gloves} from './src/ar/hands.js'
import {surfaceDetail} from './alloy.js'
import {urbanModel} from './src/world/district.js'
import {release} from './src/world/stream.js'
import {rigLeads} from './armory.js'
import {airspace} from './airspace.js'
import {titanModel} from './titan-model.js'
import {avatar} from './avatar.js'
import {aircraftModel,motorModel} from './rides.js'
import {cityModel} from './city.js'
import {blocked,districts,travelTime} from './districts.js'
import * as T from 'three'
import {blaster,droneModel,gauntlet} from './models.js'
import {electric,chargeBlaster,plasma} from './electric.js'
import {clip,stats,rechargeOf} from './rules.js'
let device,antialias
function renderer(aa){
 if(device===null)return null
 if(device&&(aa==null||antialias===aa))return device
 if(device){
   device.dispose();device.forceContextLoss()
 }
 antialias=aa??false
 try{
  device=new T.WebGLRenderer({antialias,alpha:true,powerPreference:antialias?'high-performance':'default'})
  device.autoClear=false
  device.setClearColor(0,0)
  device.domElement.className='scene3d'
  device.domElement.setAttribute('aria-hidden','true')
  return device
 }catch{device=null;return null}
}
function stage(mono=false,compact=false){
 if(mono||compact){
   const scene=new T.Scene()
   scene.add(new T.HemisphereLight(0xffffff,0x929292,1.6))
   for(const [x,y,z,i] of [[1,4,3,2.2],[-1,-1,-2,1.9]]){
     const lamp=new T.DirectionalLight(0xffffff,i)
     lamp.position.set(x,y,z);scene.add(lamp)
   }
   return scene
 }
 const scene=new T.Scene()
 scene.add(new T.HemisphereLight(0xfffaff,0xaf8cff,1.5))
 for(const [c,i,x,y,z] of [[0xfffaff,2.25,-4,8,4],[0x78cfff,2.4,0,2,-5],[0xffb4fc,1.1,6,-3,3]]){
  const lamp=new T.DirectionalLight(c,i);lamp.position.set(x,y,z);scene.add(lamp)
 }
 return scene
}
function configureLighting(scene,gl,mono,span,studio){
 const key=scene.children.find(obj=>obj.isDirectionalLight)
 key.position.set(.44*span,.84*span,.62*span)
 key.intensity=3.62
 const fill=scene.children.find(obj=>obj.isHemisphereLight)
 fill.intensity=mono?1.28:1.12
 const rim=new T.DirectionalLight(mono?0xffffff:0xffcf9f,2.4)
 rim.position.set(-.73,.33,-.78)
 scene.add(rim)
 const cast=studio&&(navigator.deviceMemory||4)>2
 gl.shadowMap.enabled=cast
 if(cast){
   gl.shadowMap.type=T.PCFShadowMap
   key.castShadow=true
   key.shadow.mapSize.set(1024,1024)
   key.shadow.radius=2.4
   key.shadow.bias=-.00054
   key.shadow.normalBias=span*.0009
   const r=span*.56
   Object.assign(key.shadow.camera,{left:-r,right:r,top:r,bottom:-r,near:span*.1,far:span*2})
   key.shadow.camera.updateProjectionMatrix()
 }
}
function dispose(scene){
 const mats=new Set(),geos=new Set()
 scene.traverse(m=>{if(m.isInstancedMesh)m.dispose();if(m.material)mats.add(m.material);if(m.geometry)geos.add(m.geometry)})
 for(const geo of geos)geo.dispose()
 for(const mat of mats){mat.map?.dispose();mat.dispose()}
 scene.traverse(obj=>{if(obj.isLight&&obj.shadow)obj.shadow.dispose()})
}
export const portrait=()=>innerHeight>innerWidth
export const point=(e,rect)=>portrait()?{x:e.clientY-rect.top,y:rect.right-e.clientX}:{x:e.clientX-rect.left,y:e.clientY-rect.top}
// A terminal floats above a paused 3D scene. Its preview must never
// reparent the battlefield canvas or change the battlefield's shadow state.
export function previewSurface(){
 try{
  const gl=new T.WebGLRenderer({antialias:true,alpha:true})
  gl.autoClear=false;gl.setClearColor(0,0)
  gl.domElement.className='scene3d'
  gl.domElement.setAttribute('aria-hidden','true')
  return gl
 }catch{return null}
}
export function spin(element,gun,mods,motion=true,pilot=null,gl=renderer()){
 if(!gl)return ()=>{}
 const lobby=element.closest('.lobby')
 const air=lobby&&airspace({simple:(navigator.deviceMemory||4)<3})
 const sky=lobby&&new T.Scene()
 if(sky)sky.add(air.group)
 const scene=stage(!gun.tier&&!pilot),cam=new T.PerspectiveCamera(29,1,pilot?.05:64,pilot?45:6000)
 const body=pilot?new T.Group():blaster(gun,mods)
 const character=pilot&&avatar(pilot)
 if(character){
   body.add(character);character.position.y=-.46
   body.userData={width:1.65,height:2.18}
 }
 const studio=!!element.closest('.turntable')
 const spark=!pilot&&mods.electric&&chargeBlaster(body,gun)
 const pivot=new T.Group()
 scene.add(pivot);pivot.add(body)
 const light=new T.PointLight(gun.tier?0x72ffdb:0xffffff,36000,400)
 light.position.set(30,86,181);if(!pilot){
    scene.add(light)
    configureLighting(scene,gl,gun.tier===0,body.userData.width,studio)
 }else gl.shadowMap.enabled=false
 element.append(gl.domElement)
 element.classList.add('webgl')
 const leads=rigLeads(element,body,cam)
 let w=0,h=0,fullW,fullH,bottom,left,down=null,angle=-.16,dip=.12,velocity=0,raf,dirty=true,last=0,zoom=1
 const watch=new ResizeObserver(()=>{dirty=true})
 watch.observe(element)
 function paint(t){
  raf=requestAnimationFrame(paint)
  if(!dirty&&!motion&&!down&&Math.abs(velocity)<.001)return
  if(!dirty&&!down&&t-last<(Math.abs(velocity)>.002?14:33))return
  const resized=dirty
  if(dirty){
    w=element.clientWidth;h=element.clientHeight
    if(!w||!h)return
    fullW=lobby?document.body.clientWidth:w
    fullH=lobby?document.body.clientHeight:h
    bottom=lobby?fullH-element.offsetTop-h:0
    left=lobby?element.offsetLeft:0
    gl.setPixelRatio(Math.min(Math.max(devicePixelRatio,pilot?1:1.78),2.2,Math.sqrt((studio?3500000:2600000)/(fullW*fullH))))
    gl.setSize(fullW,fullH,false)
    gl.domElement.style.cssText=lobby?'left:-'+left+'px;top:-'+element.offsetTop+'px;width:'+fullW+'px;height:'+fullH+'px':''
    cam.aspect=w/h;cam.updateProjectionMatrix()
    dirty=false
  }
  const elapsed=Math.min(60,t-last)/16.7
  last=t
  if(!down){angle+=velocity*elapsed;velocity*=.91**elapsed}
  const idle=motion&&!down&&Math.abs(velocity)<.001
  const {width,height}=body.userData
  cam.position.set(0,0,Math.max(width/(cam.aspect*.924),height/(studio?.68:.77))/(2*Math.tan(29*Math.PI/360))/zoom)
  pivot.rotation.z=pilot?0:(studio?.045:.158)+(idle?Math.sin(t/2700)*.011:0)
  body.rotation.set(dip,angle+(idle?Math.sin(t/2100)*.074:0),0,'YXZ')
  pivot.position.y=pilot?.01:idle?Math.sin(t/1350)*5:0
  gl.clear()
  if(air){
    air.update(motion?t:0,fullW/fullH,gl.getPixelRatio())
    gl.setViewport(0,0,fullW,fullH)
    gl.render(sky,air.camera)
    gl.clearDepth()
    gl.setViewport(left,bottom,w,h)
  }
  if(character)character.userData.animate({},t,motion,'preview')
  if(spark)spark(t,0,motion)
  gl.render(scene,cam)
  leads?.(resized)
 }
 const controller=new AbortController(),opts={signal:controller.signal}
 element.addEventListener('pointerdown',e=>{
  if(e.button!==0)return
  element.setPointerCapture(e.pointerId)
  down={...point(e,element.getBoundingClientRect()),id:e.pointerId}
  velocity=0;dirty=true
 },opts)
 element.addEventListener('pointermove',e=>{
  if(!down||e.pointerId!==down.id)return
  const pos=point(e,element.getBoundingClientRect()),dx=pos.x-down.x
  const delta=dx*6.3/w
  dip=clip(dip+(pos.y-down.y)*3/h,-1.53,1.53)
  angle+=delta
  velocity=motion?clip(delta*.35,-.07,.07):0
  Object.assign(down,pos)
 },opts)
 const up=e=>{if(down?.id===e.pointerId){down=null;dirty=true}}
 for(const name of ['pointerup','pointercancel','lostpointercapture'])element.addEventListener(name,up,opts)
 element.addEventListener('dblclick',()=>{angle=-.16;dip=.12;velocity=0;dirty=true},opts)
 element.addEventListener('keydown',e=>{
  if(!['ArrowLeft','ArrowRight','ArrowDown','ArrowUp'].includes(e.key))return
  e.preventDefault();e.stopPropagation()
  if(e.key==='ArrowLeft')angle-=.35
  if(e.key==='ArrowRight')angle+=.35
  if(e.key==='ArrowUp')dip-=.25
  if(e.key==='ArrowDown')dip+=.25
  dirty=true
 },opts)
 paint(performance.now())
 return ()=>{cancelAnimationFrame(raf);watch.disconnect();controller.abort();if(sky)dispose(sky);dispose(scene);gl.domElement.style.cssText='';gl.domElement.remove()}
}

function deck(){
 const c=document.createElement('canvas');c.width=c.height=1024
 const ctx=c.getContext('2d')
 ctx.fillStyle='#262540';ctx.fillRect(0,0,1024,1024)
 for(let y=0;y<1024;y+=128)for(let x=0;x<1024;x+=128){
  const l=ctx.createLinearGradient(x,y,x+105,y+100)
  l.addColorStop(0,'#3c3962');l.addColorStop(1,'#242540')
  ctx.fillStyle=l;ctx.fillRect(x+1,y+1,126,126)
  ctx.fillStyle='#60598b';ctx.fillRect(x+10,y+1,90,1)
  ctx.fillStyle='#141329';ctx.fillRect(x+10,y+14,26,4)
  ctx.fillStyle='#53d9ff';ctx.fillRect(x+12,y+15,14,2)
 }
 ctx.lineWidth=5;ctx.strokeStyle='#8082ba';ctx.strokeRect(61,61,902,902)
 ctx.beginPath();ctx.arc(512,512,150,0,Math.PI*2);ctx.stroke()
 ctx.fillStyle='#b2ff58';ctx.font='italic 900 58px sans-serif';ctx.textAlign='center'
 ctx.fillText('VOLT',512,530)
 const texture=new T.CanvasTexture(c)
 texture.colorSpace=T.SRGBColorSpace;texture.anisotropy=4
 const mesh=new T.Mesh(new T.PlaneGeometry(36,36),new T.MeshBasicMaterial({map:texture}))
 mesh.rotation.x=-Math.PI/2;mesh.position.y=-2.9
 return mesh
}

export function chasePose(p,city,third){
 if(!third)return p
 const car=p.vehicle>=0
 let back=car?6.28:3.52
 const side=car?0:.78
 const {yaw,pitch}=p
 const cos=Math.cos(yaw),sin=Math.sin(yaw)
 let x,z
 do{
  x=p.x-sin*back+cos*side
  z=p.z-cos*back-sin*side
  if(!blocked(city,x,z,.21))break
  back-=.38
 }while(back>.35)
 return {yaw,pitch:car?-.225:pitch-.066,x,z,y:car?2.22:p.y+.48-back*Math.sin(pitch)}
}

export function battlefield(root,gun,mods,online,live,initial,getGun,quality,prefs){
 const gl=renderer(quality.current.aa)
 if(!gl)return null
 gl.shadowMap.enabled=false
 const scene=stage(),cam=new T.PerspectiveCamera(verticalFov,1,.041,870),fps=new T.PerspectiveCamera(52,1,.01,100)
 const palm=new T.Vector3()
 let hand,model,spark,arm,armPower,ratio,flash,display,fittings
 let closed=false
 const aurora=live&&prefs.aurora&&prefs.auroraActive
 const kits=new Map(),skyLight=environment()
 const field=prefs.fieldLook!==false
 let film,coat,smoke
 let still,detailLevel,casts,loom
 const castHand=()=>live&&quality.shadows&&quality.current.detail>=3&&(navigator.deviceMemory||4)>2
 const invalidate=()=>{still=undefined}
 const frames=live&&frameBank((base,detail)=>{
   if(!closed&&base===gun.base&&detail===!quality.economical)equip(gun,mods)
 })
 gl.domElement.addEventListener('webglcontextrestored',invalidate)
 function equip(next,data){
   invalidate()
   gun=next;mods=data
   const detail=detailLevel=!quality.economical
   casts=castHand()
   const source=live&&frames.get(gun.base,detail)
   if(live&&Number.isInteger(prefs.reserve))frames.get(prefs.reserve%7,detail)
   const key=[gun.id,+mods.scope,+mods.laser,+mods.silencer,+mods.electric,+detail,+casts,+!!source,+!!loom].join(':')
   if(kits.has(key)){
      ;({hand,model,spark,arm,armPower,ratio,flash,display,fittings}=kits.get(key))
      return
   }
   hand=stage(!gun.tier,!detail)
   const matte=field&&(!gun.skin||!gun.tier)
   if(matte&&detail&&quality.texture)coat??=fieldTexture()
   const finish=live||matte?{arena:live,coat:matte&&quality.texture?coat:null}:null
   model=source?cameraFrame(source,gun,mods,detail,aurora,finish?.coat):blaster(gun,mods,detail,finish)
   if(casts){
     configureLighting(hand,gl,!gun.tier,2,true)
     const key=hand.children.find(o=>o.isDirectionalLight)
     key.shadow.mapSize.setScalar(512)
     key.shadow.normalBias=.001
   }
   hand.add(model)
   spark=!live&&mods.electric&&chargeBlaster(model,gun)
   arm=live?(loom?articulatedHands(loom,detail,aurora):gloves(detail,aurora)):gauntlet(gun,plasma(gun),detail,finish?.coat)
   if(matte){
     if(!source)fieldFinish(model,gun)
     if(!live)fieldFinish(arm,gun)
   }
   display=matte&&detail&&!live&&!mods.scope&&gun.base!==3?
     chargeDisplay(model,stats(gun.id).capacity):null
   if(live){
     for(const part of model.children){
       if(aurora&&part.material.isMeshBasicMaterial){
         part.material.color.setHex(0x97ffef)
         part.material.vertexColors=false
       }else if(!source)part.material.color.multiplyScalar(gun.tier?.95:.85)
     }
     fittings=mount(model,gun,mods,detail,aurora)
   }
   if(detail){
     if(quality.texture)surfaceDetail(model)
     skyLight.bind(model)
     skyLight.bind(arm)
   }
   if(!arm.userData.tracked)arm.scale.setScalar(live?.00214:.0022)
   hand.add(arm)
   armPower=!live&&mods.electric&&electric(arm,[
     [[-233,47,22],[-80,41,21],1.18,1.1],
     [[-247,20,49],[-71,23,46],1.15,1],
     [[-131,61,1],[-32,35,20],.78,.74],
   ],plasma(gun))
   ratio=(live?(gun.base===5?.69:1.13):(gun.base===5?.97:1.46))/model.userData.width
   model.scale.setScalar(ratio)
   flash=new T.PointLight(0xffb567,0,3)
   hand.add(flash)
   kits.set(key,{hand,model,spark,arm,armPower,ratio,flash,display,fittings})
   if(kits.size>2){
      const first=kits.keys().next().value
      release(kits.get(first).hand);kits.delete(first)
   }
 }
 equip(gun,mods)
 if(live)prepareGlove().then(source=>{
   if(source&&!closed){loom=source;equip(gun,mods)}
 })
 if(live&&!fittings.loaded)prepareKit().then(source=>{
   if(!source||closed||fittings.loaded)return
   for(const kit of kits.values())release(kit.hand)
   kits.clear()
   equip(gun,mods)
 })
 const aimRig=viewRig(),objects=new Map(),sources=new Map()
 let props,occlusion,flight,floor=null
 const pulses=pulseLayer(scene)
 prepareFlight().then(source=>{
   if(!source||closed)return
   flight=flightLayer(scene,source)
   for(const obj of objects.values())scene.remove(obj)
   for(const source of sources.values())dispose(source)
   objects.clear();sources.clear();invalidate()
 })
 if(!live&&online&&!initial){floor=deck();scene.add(floor)}
 let terrain,level,craft,planeType,giant,far
 const humans=new Map(),vehicles=new Map()
 function changeCity(id){
   if(id===level||!id)return
   if(terrain){terrain.dispose?.();scene.remove(terrain.terrain);release(terrain.terrain)}
   level=id
   const city=districts[id]
   terrain=city.urban?urbanModel(city,scene,gl,quality,prefs,getGun):cityModel(city,scene,quality,gl,prefs)
 }
 changeCity(initial)
 function character(p,t,motion){
   let slot=humans.get(p.id)
   if(slot&&slot.gun!==p.gun){
     scene.remove(slot.rig);release(slot.rig);humans.delete(p.id);slot=null
   }
   if(!slot){
    const rig=avatar(p.look)
    const gear=blaster(getGun(p.gun),{silencer:p.mods&1,laser:p.mods&2,scope:p.mods&4},false)
    gear.scale.setScalar(1.39/gear.userData.width)
    rig.add(gear);gear.rotation.y=-1.30;gear.position.set(-.12,.25,.68)
    scene.add(rig);slot={rig,gear,gun:p.gun};humans.set(p.id,slot)
   }
   const {rig,gear}=slot,v=p.vehicle>=0
   rig.visible=true
   rig.rotation.y=Math.PI-p.yaw
   rig.position.set(p.x,v?-.71:p.y-1,-p.z)
   rig.userData.animate(p,t,motion,v?'riding':'armed')
   gear.visible=!v
   gear.rotation.z=p.pitch||0
   gear.position.y=.25+.37*Math.sin(p.pitch||0)
 }
 function car(v,t){
   let data=vehicles.get(v.id)
   if(!data){
     data={obj:motorModel(v.type),x:v.x,z:v.z}
     scene.add(data.obj);vehicles.set(v.id,data)
   }
   const car=data.obj
   car.visible=true
   car.position.set(v.x,-1.72,-v.z);car.rotation.y=Math.PI-v.yaw
   car.userData.animate(v.speed,t)
 }
 function takeoff(trip,t,input){
  if(planeType!==trip.ride){
    if(craft){scene.remove(craft);dispose(craft)}
    craft=aircraftModel(trip.ride);scene.add(craft);planeType=trip.ride
  }
  craft.visible=true
  const f=clip((t-trip.start)/travelTime,0,1)
  const curve=Math.sin(f*Math.PI)
  const next=f>=.5
  const id=next?trip.to:trip.from
  changeCity(id)
  const city=districts[id],a=city.yaw
  const sign=next?-1:1
  const span=sign*curve*84,bank=.31*Math.sin(f*6)+input.side*.19
  const high=3.26+curve*83
  const tx=city.x+Math.sin(a)*span+input.side*curve*6
  const tz=city.z+Math.cos(a)*span
  craft.position.set(tx,high,-tz)
  craft.rotation.set(.29*Math.cos(f*Math.PI),Math.PI-a,bank,'YXZ')
  const k=a+.36*Math.sin(f*4.9)
  cam.position.set(tx-Math.sin(k)*10.5,high+3.28+curve*2.86,-tz+Math.cos(k)*10.5)
  cam.lookAt(tx+Math.sin(a)*3.8,high-curve*1.8,-tz-Math.cos(a)*3.8)
 }

 const instrument=new URLSearchParams(location.search).has('benchmark')
 if(instrument)gl.info.autoReset=false
 root.insertBefore(gl.domElement,root.querySelector('.overlay'))
 let W,H
 const fit=(w,h)=>{
  invalidate()
  if(detailLevel===quality.economical||casts!==castHand())
    equip(gun,mods)
  if(live)gl.shadowMap.enabled=casts
  W=w;H=h
  const scale=quality.ratio(W,H,devicePixelRatio)
  if(gl.domElement.width!==Math.floor(W*scale)||gl.domElement.height!==Math.floor(H*scale)||gl.getPixelRatio()!==scale)
    gl.setDrawingBufferSize(w,h,scale)
  else gl.setViewport(0,0,w,h)
  cam.aspect=fps.aspect=w/h;fps.updateProjectionMatrix();cam.updateProjectionMatrix()
 }
 function add(key,type,tier,ally){
  const idx=type+':'+tier+':'+ally+':'+quality.economical
  const previous=objects.get(key)
  if(previous?.name===idx)return previous
  if(previous)scene.remove(previous)
  if(!sources.has(idx))sources.set(idx,droneModel(tier,type,ally,quality.economical))
  const mob=sources.get(idx).clone()
  mob.name=idx;objects.set(key,mob);scene.add(mob);return mob
 }
 function draw({p,g,events,elapsed,eye,third,input,units,ground,zoom,recoil,dip,x,y,gait,ads,sway,light,t,motion}){
  if(instrument)gl.info.reset()
  // Video, UI, tracking and world simulation keep their own clocks. If
  // only a stationary hand is visible, the compositor can reuse its canvas.
  const scanning=g.ar&&ground&&p.pitch<-.14&&p.hp
  pulses.update(g,p,events,motion,quality.current.particles,elapsed)
  const bare=live&&!units.length&&!pulses.active&&!g.trip&&!terrain&&!third&&!floor&&!scanning
  const stationary=bare&&!motion&&!dip&&!recoil
  if(stationary&&still&&still.x===x&&still.y===y&&still.zoom===zoom&&
     t>=still.t&&t-still.t<390)return still.origin
  invalidate()
  const fov=eye.fov?2*Math.atan(Math.tan(eye.fov*Math.PI/360)/zoom)*180/Math.PI:zoomFov(zoom)
  if(cam.fov!==fov){cam.fov=fov;cam.updateProjectionMatrix()}
  cam.position.set(eye.x,eye.y,-eye.z);cam.rotation.set(eye.pitch,-eye.yaw,eye.roll||0,'YXZ')
  if(live&&g.ar&&(!bare||props)){
    if(eye.depth&&!occlusion)occlusion=depthMask(scene)
    occlusion?.(eye.depth,cam,zoom)
    props??=arenaProps(scene,kitTemplate())
    props.update(g,p,cam,units,ground,!quality.economical)
  }
  for(const {rig} of humans.values())rig.visible=false
  for(const {obj} of vehicles.values())obj.visible=false
  for(const mob of objects.values())mob.visible=false
  if(giant)giant.visible=false
  if(g.trip){
    takeoff(g.trip,t,input)
    terrain?.animate(cam.position,t,g,cam)
    terrain?.reflect?.(cam,g.t)
    gl.clear();gl.render(scene,cam)
    return {x:W*.5,y:H*.55}
  }
  if(craft)craft.visible=false
  changeCity(g.district)
  terrain?.animate(cam.position,motion?t:0,g,cam,events)
  skyLight.update(hand,scene,terrain,cam,light,quality)
  if(!terrain?.hasRides)for(const v of g.vehicles)car(v,t)
  if(third&&p.hp)character(p,t,motion)
  flight?.update(units,cam,t,motion,!quality.economical)
  for(const u of units){
    if(u.kind==='titan'){
      const distant=quality.economical||Math.hypot(u.x-p.x,u.z-p.z)>(far?36:43)
      if(!giant||far!==distant){
        if(giant){scene.remove(giant);dispose(giant)}
        giant=titanModel(distant);scene.add(giant);far=distant
      }
      giant.visible=true;giant.rotation.y=Math.PI-u.yaw
      giant.position.set(u.x,1.54,-u.z)
      giant.userData.animate(u,t,motion)
      continue
    }
    if(u.kind==='pilot'){character(u,t,motion);continue}
    if(flight)continue
    const mob=add(u.key,u.kind,u.tier,u.ally)
    mob.visible=true
    if(u.companion&&motion)for(const child of mob.children){
      if(child.name==='rotor')child.rotation.y=t*.047*Math.sign(child.position.x)
    }
    mob.rotation.z=0
    mob.scale.setScalar(u.size/77)
    mob.position.set(u.x,u.y,-u.z)
    mob.lookAt(cam.position)
    if(motion)mob.rotateZ(.12*Math.sin(t/580+u.id*12)+(u.evade?.55*Math.sin(clip((t-u.evade)/770,0,1)*Math.PI*2):0))
  }
  if(field&&!live&&!quality.economical&&quality.current.particles&&motion)
    smoke??=battlefieldSmoke(scene)
  smoke?.update(g,events,terrain?.climate,quality,motion)
  terrain?.reflect?.(cam,g.t)
  if(field&&!live&&terrain&&quality.current.detail>=3){
    film??=filmPass()
    film.begin(gl,quality.current.aa)
  }else if(film){film.dispose();film=null}
  gl.clear()
  if(!bare)gl.render(scene,cam)
  if(third){
   film?.end(gl,motion?t:0)
   const gear=humans.get(p.id)?.gear
   if(!gear?.visible)return {x,y}
   palm.copy(gear.userData.tip);gear.localToWorld(palm).project(cam)
   return {x:(palm.x*.5+.5)*W,y:(.5-palm.y*.5)*H}
  }
  const dx=clip((x-W*.5)/H,-.84,.84),dy=clip((y-H*.5)/H,-.47,.47)
  const bank=motion&&sway?sway.bank:0,lift=motion&&sway?sway.lift:0
  // Both camera and arena layouts share the reticle projection. Change the
  // camera pose as zoom blends in, keeping the aiming pixel fixed.
  const blend=ads,mini=gun.base===5
  const cycle=live?reloadPose(p.charge?1-(p.charge-t)/rechargeOf(p):0,gun.base,motion):null
  const pose=live?{
    x:(mini?.183:.255)*(1-blend)-bank*.11+dip*.067,
    y:-(mini?.198:.244)+blend*.06+(motion?Math.sin(t*.0027)*.0028:0)-lift*.085+cycle.grab*.088,
    z:(mini?-1.16:-1.245)+recoil*.041+blend*.18,
    roll:.008+dip*.21+cycle.spin*.67
  }:{
    x:((mods.scope||gun.base===3?.216:.254)+dx*.48)*(1-ads)+gait.x,
    y:-.311-dy*.37-dip*.4+gait.y+ads*.073,
    z:-1.03+recoil*.075+gait.z-ads*.056,roll:-.04*(1-ads)+dip*.78+gait.roll
  }
  const origin=aimRig(model,fps,W,H,x,y,pose)
  if(live){
    fittings.animate(ads,cycle,light)
    alignVisor(model,fittings.socket,ads*(1-dip),origin,fps,W,H)
  }
  if(arm.userData.tracked)arm.userData.fit(model,gun.base,cycle,ads,recoil,fittings.cell)
  else{
    palm.set([489,422,489,484,490,379,502][gun.base],-161,22)
    if(live)palm.set(177,-176,0)
    palm.sub(model.userData.center)
    arm.position.copy(model.localToWorld(palm))
    arm.rotation.set(.05,1.05,.28+dip*.44+gait.roll,'YXZ')
    if(live){
      arm.rotation.set(-.2+dip*.28,dip*.35,.06+dip*.6,'YXZ')
      arm.userData.pose(cycle,recoil,mini,fittings.cell)
    }
  }
  if(spark){spark(t,recoil,motion&&!quality.economical);armPower(t,recoil,motion&&!quality.economical)}
  flash.position.copy(origin.exit);flash.intensity=recoil*recoil*.9
  if(live||ads<.84){
    display?.(p.ammo)
    if(!bare)gl.clearDepth()
    gl.render(hand,fps)
  }
  film?.end(gl,motion?t:0)
  const point={x:origin.x,y:origin.y,tracers:true}
  if(stationary)still={x,y,zoom,t,origin:point}
  return point
 }
 return {fit,draw,equip,get status(){return terrain?.status||'ready'},get wet(){return terrain?.climate?.u.wet.value??0},metrics:instrument?()=>({
   condition:terrain?.climate?.condition,
   tracers:pulses.count,wingFire:pulses.drone,contacts:pulses.contacts,articulated:!!arm.userData.tracked,visor:fittings?.loaded,baked:!!model.userData.baked,airborne:flight?.count,pads:props?.count,gauge:display?.value,film:!!film,smoke:smoke?.count??0,draws:gl.info.render.calls,triangles:gl.info.render.triangles,geometries:gl.info.memory.geometries,
   wet:terrain?.climate?.u.wet.value,rain:terrain?.climate?.u.rainfall.value,reflections:terrain?.mirror?.frames,water:terrain?.effects?.stats,
   streamed:terrain?.stream?.layers||0,probes:terrain?.lighting?.ready||false,climate:terrain?.climate?.level,shadows:gl.shadowMap.enabled,
   textures:gl.info.memory.textures,width:gl.domElement.width,height:gl.domElement.height
  }):null,destroy(){
  closed=true
  gl.info.autoReset=true
  if(live)frames.dispose()
  film?.dispose();smoke?.dispose();coat?.dispose();occlusion?.dispose()
  gl.domElement.removeEventListener('webglcontextrestored',invalidate)
  for(const obj of objects.values())scene.remove(obj)
  for(const src of sources.values())dispose(src)
  terrain?.dispose?.()
  release(scene);for(const kit of kits.values())release(kit.hand);kits.clear();gl.domElement.remove()
 }}
}
