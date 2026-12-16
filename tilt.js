import {Euler,Quaternion,Vector3} from 'three'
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
 let sensor=null,previous=null,dx=0,dy=0,bank=0,lift=0,last=0,filteredAt=0,stride=0
 const button=root.querySelector('#center')
 button.hidden=false
 const orientation=new Quaternion(),target=new Quaternion(),normal=new Vector3()
 const rear=new Quaternion().setFromAxisAngle(new Vector3(1,0,0),-Math.PI/2)
 const angles=new Euler(0,0,0,'YXZ')
 function motion(e){
   const a=e.acceleration
   if(a&&Number.isFinite(a.y))stride=clip(a.y*.003,-.012,.012)
 }
 function handle(e){
   if(!viewAngle(e.alpha,e.beta,e.gamma))return
   target.setFromEuler(angles.set(e.beta*rad,e.alpha*rad,-e.gamma*rad,'YXZ')).multiply(rear)
   const now=performance.now()
   if(!last||now-last>800){
    orientation.copy(target);previous=null;dx=dy=0
   }
   last=now
 }
 function sample(){
   const now=performance.now()
   if(!last||now-last>800)return
   const tau=orientation.angleTo(target)>.035?7:27
   orientation.slerp(target,1-Math.exp(-(now-filteredAt)/tau))
   filteredAt=now
   normal.set(0,0,-1).applyQuaternion(orientation)
   sensor={yaw:Math.atan2(normal.x,-normal.z),pitch:Math.asin(clip(normal.y,-1,1))}
   if(!previous){previous=sensor;button.classList.add('live')}
 }
 const timeout=setTimeout(()=>{if(!sensor)hint('No motion signal  •  Swipe to look',2700)},3400)
 window.addEventListener('deviceorientation',handle)
 window.addEventListener('devicemotion',motion)
 function center(p){
   previous=sensor
   p.yaw=p.home?Math.atan2(-p.home.x,-p.home.z):0;p.pitch=0;bank=lift=dx=dy=0
   hint(sensor?'Aim recentered':'Swipe to look',1100)
 }
 function step(p,dt){
  sample()
  if(!sensor||!previous)return {bank:0,lift:0}
  dx+=wrap(sensor.yaw-previous.yaw)*gain
  dy+=(sensor.pitch-previous.pitch)*gain
  previous=sensor
  const factor=1-Math.exp(-dt/5)
  const x=dx*factor,y=dy*factor
  p.yaw=wrap(p.yaw+x)
  const max=p.core?1.51:.97
  p.pitch=clip(p.pitch+y,-max,max)
  dx-=x;dy-=y
  // A subtle inertial trail on the handheld model, independent of the reticle.
  bank=clip((bank+x)*Math.exp(-dt/94),-.21,.21)
  lift=clip((lift+y)*Math.exp(-dt/94),-.15,.15)
  stride*=Math.exp(-dt/84)
  return {bank,lift:lift+stride}
 }
 return {
  center,step,get heading(){return last&&performance.now()-last<800?sensor:null},
  get stale(){return !!last&&performance.now()-last>800},
  resume(){previous=sensor;dx=dy=0},
  destroy(){clearTimeout(timeout);window.removeEventListener('deviceorientation',handle);window.removeEventListener('devicemotion',motion)}
 }
}
