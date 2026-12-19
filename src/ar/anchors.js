// Only room-local game coordinates leave the device. No camera matrix,
// world map, compass north, QR contents or geographic position is an anchor.
export const floorY=-1.5
export const rangeLimit=.72
export const quantize=(v,scale=20)=>Math.round(v*scale)/scale
const clamp=(v,lo,hi)=>Math.max(lo,Math.min(v,hi))
export const wrapAngle=v=>Math.atan2(Math.sin(v),Math.cos(v))
export const validVector=p=>p&&[p.x,p.y,p.z].every(Number.isFinite)

// Native world tracking supplies a horizontal-plane hit. In stationary web
// mode a tilt reading intersects an explicitly measured level floor instead.
export function floorRay(pose,height){
 if(!Number.isFinite(height)||height<.7||height>2.4||!Number.isFinite(pose?.yaw)||
   !Number.isFinite(pose.pitch)||pose.pitch>-.115||pose.pitch<-1.53)return null
 const distance=height/Math.tan(-pose.pitch)
 return {x:Math.sin(pose.yaw)*distance,y:-height,z:Math.cos(pose.yaw)*distance}
}

// The room's centre mark is A. A second mark, B, one metre away, defines +Z.
// All incoming axes here are right-handed screen X, height Y, forward +Z.
export function alignFloor(a,b){
 if(!validVector(a)||!validVector(b)||Math.abs(a.y-b.y)>.12)return null
 const dx=b.x-a.x,dz=b.z-a.z
 const span=Math.hypot(dx,dz)
 if(span<.75||span>1.25)return null
 const yaw=Math.atan2(dx,dz)
 const cos=dz/span,sin=dx/span
 return pose=>{
  const x=pose.x-a.x,z=pose.z-a.z
  return {x:(x*cos-z*sin)/span,z:(x*sin+z*cos)/span,
    y:pose.y-a.y+floorY,yaw:wrapAngle(pose.yaw-yaw),pitch:pose.pitch,roll:pose.roll||0}
 }
}

export function seatAnchor(place){
 if(!validVector(place)||Math.abs(place.y)>.85)return null
 const x=quantize(place.x,4),z=quantize(place.z,4)
 const radius=Math.hypot(x,z)
 if(radius<2||radius>9)return null
 return {x,z,y:quantize(place.y,10)}
}

export function station(mode,index,n){
 const row=mode.teams?index>>1:index
 const spread=mode.teams?n/2:n
 const side=mode.teams&&index%2?-1:1
 if(mode.coop||mode.teams)
  return {x:(row-(spread-1)*.5)*2.25*side,y:0,z:-4.5*side}
 const a=2*Math.PI*index/n
 return {x:quantize(Math.sin(a)*4.5),y:0,z:quantize(-Math.cos(a)*4.5)}
}

export function seatPose(pad){
 return {...pad,yaw:Math.atan2(-pad.x,-pad.z),pitch:0,home:{...pad}}
}

// Deliberately constrain the server-side proxy to the enrolled station.
// Only the small relative movement of the virtual core is synchronized.
export function updateOffset(p,offset,elapsed){
 if(!validVector(offset)||Math.hypot(offset.x,offset.z)>rangeLimit||Math.abs(offset.y)>.5)return false
 const dx=quantize(offset.x),dz=quantize(offset.z)
 if(Math.hypot(dx,dz)>rangeLimit)return false
 const x=p.home.x+dx,z=p.home.z+dz,y=p.home.y+quantize(offset.y)
 // A full-width move across the same small pad must be reachable after
 // tracking recovers. Count only elapsed time since the last accepted pose.
 const step=clamp(elapsed,0,800)*.0022+.09
 if(Math.hypot(x-p.x,z-p.z,y-p.y)>step)return false
 Object.assign(p,{x,y,z})
 return true
}

// Reject the complete command before changing position, angles or kit.
// Only the server clock may grant additional time for a tracked move.
export function acceptCameraPose(ar,player,seat,body,now,start){
 const {yaw,pitch}=body
 if(!Number.isFinite(yaw)||!Number.isFinite(pitch))return false
 if(!ar)return true
 if(Math.abs(pitch)>1.52||Math.abs(yaw)>Math.PI+.01)return false
 if(!ar.floor)return true
 const elapsed=now-(seat.aim?.t??start)
 if(seat.aim&&elapsed<300){
   const turn=Math.hypot(wrapAngle(yaw-seat.aim.yaw),pitch-seat.aim.pitch)
   if(turn>.37+elapsed*.013)return false
 }
 if(!updateOffset(player,body.offset,elapsed))return false
 seat.aim={yaw,pitch,t:now}
 return true
}
