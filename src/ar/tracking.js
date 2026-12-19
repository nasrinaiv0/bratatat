import {registerPlugin} from '@capacitor/core'
import {native,device} from '../../native.js'
import {stabilize} from './motion.js'
import {depthReader} from './depth.js'
import {viewAngle} from '../../tilt.js'
import {alignFloor,floorRay,seatAnchor,rangeLimit,validVector,wrapAngle,quantize} from './anchors.js'

const plugin=registerPlugin('ArenaTracking')
const clamp=(v,lo,hi)=>Math.max(lo,Math.min(hi,v))

// No camera pixels cross the native bridge. ARKit and ARCore own the rear
// camera while tracking. The WebView composites only the virtual layer.
export async function supportsWorldTracking(){
 if(!native)return false
 try{return (await plugin.availability()).supported===true}catch{return false}
}

export function floorTracking(useNative,fail,bridge=plugin){
 let current,last=-Infinity,stopped=false,listener,reference,convert,home,origin
 const depth=depthReader(),filter=stabilize()
 let filtered,invalid
 function lose(reason){
   filter.reset();depth.clear()
   current=filtered=null;invalid=reason
 }
 let height=1.5,zoom=1,lastZoom=0,status='Point at the floor'
 const light={brightness:1,warmth:0,x:-.18,y:.54,sky:.62,ground:.42}
 const fresh=()=>!stopped&&current?.tracking&&performance.now()-last<650
 function pin(index,point){
   if(!useNative||stopped)return
   bridge.setMark({index,...point}).catch(()=>fail('Floor tracking was interrupted. Align the room again.'))
 }
 function frame(data){
   if(stopped)return
   if(data.error)return fail('World tracking stopped. Check the rear camera and rejoin.')
   if(!data.tracking||!validVector(data)||![data.yaw,data.pitch,data.roll??0].every(Number.isFinite)||
      Math.abs(data.pitch)>1.54)return lose('Tracking paused. Hold the phone steady.')
   invalid=''
   if(useNative&&reference&&validVector(data.a)){
     reference=data.a
     if(convert&&validVector(data.b)){
       // Plane estimates can be refined as the device sees more features.
       // Rebuild from the two *local* native anchors, never a cloud map.
       const corrected=alignFloor(data.a,data.b)
       if(!corrected)return lose('Floor alignment lost. Recheck both marks.')
       convert=corrected
     }
   }
   last=performance.now()
   current=data
   if(useNative)filtered=filter(data,last)
   if(data.depth)depth.read(data.depth,last)
   if(Number.isFinite(data.lux)){
     const v=clamp(data.lux/1000,.45,1.5)
     light.brightness+=(v-light.brightness)*.16
     light.sky=light.brightness*.66;light.ground=light.brightness*.39
   }
   if(Number.isFinite(data.warmth))light.warmth+=(clamp(data.warmth,-.6,.6)-light.warmth)*.14
   if(Number.isFinite(data.kelvin))light.warmth=clamp((5600-data.kelvin)/3600,-.6,.6)
   status=data.surface?(useNative?'Floor detected':'Floor estimate ready'):'Find a clear, level floor'
 }
 function orient(e){
   const angles=viewAngle(e.alpha,e.beta,e.gamma)
   if(!angles)return
   if(fresh()){
     const delta=wrapAngle(angles.yaw-current.yaw)
     const pitch=angles.pitch-current.pitch
     const a=1-Math.exp(-(performance.now()-last)/(Math.hypot(delta,pitch)>.035?6:24))
     angles.yaw=wrapAngle(current.yaw+delta*a);angles.pitch=current.pitch+pitch*a
   }
   frame({...angles,x:0,y:0,z:0,tracking:true,surface:floorRay(angles,height)})
 }
 async function open(){
   if(useNative){
     listener=await bridge.addListener('arenaPose',frame)
     if(stopped){listener.remove();return}
     await bridge.start({depth:device.thermal<2&&!device.batterySaver&&!device.lowMemory})
     if(stopped){bridge.stop().catch(()=>{});return}
     document.documentElement.classList.add('native-ar')
   }else window.addEventListener('deviceorientation',orient)
 }
 function stop(){
   if(stopped)return
   stopped=true
   reference=convert=home=origin=null
   lose('Tracking ended')
   window.removeEventListener('deviceorientation',orient)
   if(useNative){
     listener?.remove()
     bridge.stop().catch(()=>{})
     document.documentElement.classList.remove('native-ar')
   }
 }
 function anchor(){
   if(!fresh()||!validVector(current.surface))return {error:'Center a visible floor mark first.'}
   if(!reference){reference={...current.surface};pin(1,reference);return {next:true}}
   const transform=alignFloor(reference,current.surface)
   if(!transform)return {error:'Check the order and 1 m spacing. Reset to mark A if needed.'}
   const base=transform(current),pad=seatAnchor(base)
   if(!pad)return {error:'Use a safe station 2–9 m from A. Reset both marks.'}
   origin=base;home=pad;convert=transform;pin(2,current.surface)
   return {done:true}
 }
 // Stationary web tracking estimates the floor only. It never invents
 // translation. Native shifts beyond the safe radius pause all input.
 function pose(){
   if(!fresh()||!convert)return null
   const now=performance.now()
   if(depth.blocked(now)){status='Paused • Check the space in front of you';return null}
   const raw=convert(current)
   if(Math.hypot(raw.x-origin.x,raw.z-origin.z)>rangeLimit||Math.abs(raw.y-origin.y)>.5){
     status='Outside the station. Pause and check your surroundings.'
     return null
   }
   // Keep the display continuous between network positions. Only a
   // bounded, quantized displacement of the game core leaves the device.
   const p=useNative?convert(filtered):raw
   const x=p.x-origin.x,y=p.y-origin.y,z=p.z-origin.z
   const offset={x:quantize(x),z:quantize(z),y:quantize(y)}
   if(Math.hypot(offset.x,offset.z)>rangeLimit){
     const axis=Math.abs(offset.x)>Math.abs(offset.z)?'x':'z'
     offset[axis]=quantize(offset[axis]-Math.sign(offset[axis])*.05)
   }
   return {x:home.x+x,y:home.y+y,z:home.z+z,
    yaw:p.yaw,pitch:clamp(p.pitch,-1.51,1.51),roll:p.roll,
    offset,depth:depth.grid(now),fov:Number.isFinite(current.fov)?clamp(current.fov,24,100):55,
    surface:!!validVector(current.surface)&&Math.abs(current.surface.y-reference.y)<.2}
 }
 return {open,stop,anchor,pose,light,native:useNative,
   get pad(){return home},get next(){return !!reference},get floor(){return fresh()&&validVector(current.surface)},
   get status(){return !fresh()?invalid||'Waiting for stable motion tracking':status},
   height(v){height=clamp(v,.7,2.4);reference=null},
   reset(){reference=null;convert=null;home=origin=null;pin(0)},
   zoom(v){
    if(!useNative||stopped||Math.abs(v-zoom)<.004)return
    const now=performance.now()
    if(now-lastZoom<28)return
    zoom=v;lastZoom=now
    bridge.setZoom({zoom}).catch(()=>{})
   }}
}

export function showAlignment(dialog,tracker,video,done){
 const section=dialog.querySelector('.alignment')
 let preview
 if(!tracker.native){
   preview=document.createElement('video')
   preview.muted=true;preview.playsInline=true;preview.autoplay=true
   preview.srcObject=video.srcObject
   section.prepend(preview)
 }
 const button=section.querySelector('.mark'),status=section.querySelector('.alignment-status')
 const title=section.querySelector('strong'),range=section.querySelector('input')
 let note='',until=0
 if(range)range.oninput=()=>{
   tracker.height(Number(range.value))
   section.querySelector('b').textContent=Number(range.value).toFixed(2)+' m'
   note=''
 }
 function update(){
   title.textContent=tracker.next?'02   ·   Mark B':'01   ·   Center mark A'
   button.textContent=tracker.next?'Set B & ready':'Set A'
   button.disabled=!tracker.floor
   status.textContent=performance.now()<until&&note?note:tracker.status
   section.classList.toggle('tracked',!!tracker.floor)
 }
 const timer=setInterval(update,120)
 const end=()=>{clearInterval(timer);if(preview)preview.srcObject=null}
 button.onclick=()=>{
  const result=tracker.anchor()
  if(result.done){end();done();return}
  note=result.error||''
  until=performance.now()+3200
  update()
 }
 section.querySelector('.reset').onclick=()=>{tracker.reset();note='';update()}
 update()
 return end
}
export function alignmentView(native){
 return `<section class="alignment">
  <header><strong></strong><span>${native?'Detected plane':'Stationary estimate'}</span></header>
  <div class="floor-reticle"></div>
  <aside>Stay still. Everyone uses the same two level marks, A then B, 1 m apart. A must be 2–9 m away.
   ${native?'':'<label>Camera height <b>1.50 m</b><input type="range" min=".7" max="2.4" value="1.5" step=".05"></label>'}
  </aside>
  <footer><button class="reset">Reset</button><span class="alignment-status" role="status"></span><button class="primary mark" disabled>Set A</button></footer>
 </section>`
}
