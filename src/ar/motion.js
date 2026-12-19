import {Euler,Quaternion} from 'three'

// Native tracking already fuses the rear camera, gyro and accelerometer.
// Suppress only small fluctuations. A turn of two degrees, a tracking
// discontinuity or a gap of 100 ms must be visible in the very next frame.
export function stabilize(){
 const rotation=new Quaternion(),target=new Quaternion(),euler=new Euler(0,0,0,'YXZ')
 let last=-Infinity,x,y,z
 function filter(p,at){
   const dt=at-last
   const reset=dt<=0||dt>=100
   last=at
   target.setFromEuler(euler.set(p.pitch,-p.yaw,p.roll||0))
   const angle=rotation.angleTo(target)
   if(reset||angle>=.035)rotation.copy(target)
   else rotation.slerp(target,1-Math.exp(-dt/(2+19*(1-angle/.035)**2)))
   euler.setFromQuaternion(rotation)
   const d=Math.hypot(p.x-x,p.y-y,p.z-z)
   if(reset||d>=.035){x=p.x;y=p.y;z=p.z}
   else{
     const a=1-Math.exp(-dt/(3+23*(1-d/.035)**2))
     x+=(p.x-x)*a;y+=(p.y-y)*a;z+=(p.z-z)*a
   }
   return {x,y,z,pitch:euler.x,yaw:-euler.y,roll:euler.z}
 }
 filter.reset=()=>{last=-Infinity;x=y=z=undefined}
 return filter
}
