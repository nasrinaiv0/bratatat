import {clip,wrap} from './rules.js'
const rad=Math.PI/180

// Forward direction of the rear camera after the device's Z-X-Y rotation.
// Using the screen normal removes the left/right landscape ambiguity.
export function viewAngle(alpha,beta,gamma){
 if(![alpha,beta,gamma].every(Number.isFinite))return null
 const a=alpha*rad,b=beta*rad,c=gamma*rad
 const x=-Math.cos(a)*Math.sin(c)-Math.sin(a)*Math.sin(b)*Math.cos(c)
 const z=Math.sin(a)*Math.sin(c)-Math.cos(a)*Math.sin(b)*Math.cos(c)
 const y=-Math.cos(b)*Math.cos(c)
 if(Math.hypot(x,z)<.055)return null
 return {yaw:Math.atan2(x,-z),pitch:Math.asin(clip(y,-1,1))}
}

// iOS requires the permission request in the initiating Play gesture.
export async function allowTilt(){
 try{
  const api=window.DeviceOrientationEvent
  if(!api||!window.isSecureContext)return false
  if(typeof api.requestPermission==='function')return await api.requestPermission()==='granted'
  return true
 }catch{return false}
}
export function cameraControls(root,enabled,hint,gain=1){
 if(!enabled)return null
 let sensor=null,previous=null,dx=0,dy=0,bank=0,lift=0
 const button=root.querySelector('#center')
 button.hidden=false
 function handle(e){
   const fresh=viewAngle(e.alpha,e.beta,e.gamma)
   if(!fresh)return
   sensor=fresh
   if(!previous){previous=fresh;button.classList.add('live')}
 }
 const timeout=setTimeout(()=>{if(!sensor)hint('No motion signal  •  Use the aim stick',2700)},3400)
 window.addEventListener('deviceorientation',handle)
 function center(p){
   previous=sensor
   p.yaw=0;p.pitch=0;bank=lift=dx=dy=0
   hint(sensor?'Aim recentered':'Use the aim stick',1100)
 }
 function step(p,dt){
  if(!sensor||!previous)return {bank:0,lift:0}
  dx+=wrap(sensor.yaw-previous.yaw)*gain
  dy+=(sensor.pitch-previous.pitch)*gain
  previous=sensor
  const factor=1-Math.exp(-dt/24)
  const x=dx*factor,y=dy*factor
  p.yaw=wrap(p.yaw+x)
  p.pitch=clip(p.pitch+y,-.97,.97)
  dx-=x;dy-=y
  // A subtle inertial trail on the handheld model, independent of the reticle.
  bank=clip((bank+x)*Math.exp(-dt/94),-.21,.21)
  lift=clip((lift+y)*Math.exp(-dt/94),-.15,.15)
  return {bank,lift}
 }
 return {
  center,step,
  resume(){previous=sensor;dx=dy=0},
  destroy(){clearTimeout(timeout);window.removeEventListener('deviceorientation',handle)}
 }
}

