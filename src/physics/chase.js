import {blockFraction} from '../../districts.js'
import {at,entry,screenRay} from './reticle.js'

// In shoulder view the camera is displaced from the pilot. Intersect the
// cursor ray with the scene to find a depth, then aim from the pilot at the
// same point. Never move the cursor toward a nearby target. The simulation
// still tests cover along the pilot's own path.
export function chaseRay(eye,p,aim,w,h,city,targets,radius,hasFloor){
 const pixel=screenRay(aim.x,aim.y,w,h,aim.focal,eye.pitch)
 const yaw=eye.yaw+pixel.off,pitch=eye.pitch+pixel.up
 const reach=150,flat=reach*Math.cos(pitch)
 const dx=flat*Math.sin(yaw),dy=reach*Math.sin(pitch),dz=flat*Math.cos(yaw)
 let depth=Math.min(1,blockFraction(city,eye,at(eye,dx,dy,dz,1)))
 if(hasFloor&&dy<0)depth=Math.min(depth,(-1.7-eye.y)/dy)
 for(const target of targets){
   depth=Math.min(depth,entry(eye,dx,dy,dz,target,(target.size||1.04)+radius))
 }
 const point=at(eye,dx,dy,dz,depth)
 const x=point.x-p.x,y=point.y-p.y,z=point.z-p.z
 const off=Math.atan2(x,z)-p.yaw
 // The camera can touch a wall directly behind the avatar.
 if(x*Math.sin(p.yaw)+z*Math.cos(p.yaw)<=0)return {off:aim.input.off,up:aim.input.up}
 return {off:Math.atan2(Math.sin(off),Math.cos(off)),up:Math.atan2(y,Math.hypot(x,z))-p.pitch}
}
