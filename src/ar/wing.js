// Pure simulation math, in the game's right/up/forward coordinates. Wisp's
// local +Z faces its virtual target. Rendering flips world Z for Three.js.
export const salvoSize=tier=>tier===0?2:tier===5?3:1
export const charges=(tier,rank=0)=>(tier===5?8:10)+rank*2
export const wingRounds=(tier,rank)=>charges(tier,rank)*salvoSize(tier)

// The Blender hardpoints at (+/-19, -15, 29) share the same YXZ rotation
// as the instanced shell. Counter-banking rotates both emitters about Z.
export function hardpoint(wing,side,out={}){
 const yaw=wing.heading,pitch=wing.tilt,roll=wing.bank||0,k=wing.size/77
 const a=Math.sin(yaw),b=Math.cos(yaw),c=Math.cos(pitch),s=Math.sin(pitch)
 const rx=Math.cos(roll),ry=Math.sin(roll)
 const x=(side*19*rx+15*ry)*k
 const y=(side*19*ry-15*rx)*k
 const z=29*k*c-y*s
 out.x=wing.x-b*x+a*z
 out.y=wing.y+y*c+29*k*s
 out.z=wing.z+a*x+b*z
 return out
}

const clamp=k=>Math.max(0,Math.min(k,1))
const ramp=k=>k*k*(3-2*k)
// Integral of smoothstep. Reconnecting in flight or skipping render frames
// recovers both blade phases directly from the authoritative game clock.
const travel=(age,d)=>{
 if(age>=d)return age-d*.5
 const k=clamp(age/d)
 return d*k*k*k*(1-.5*k)
}
export function motor(unit,time,out={}){
 const age=time-(unit.born??-1000)
 const stop=unit.returnAt==null?0:Math.max(0,time-unit.returnAt)
 out.power=ramp(clamp(age/310))-ramp(clamp(stop/760))
 out.phase=(travel(age,310)-travel(stop,760))*.057
 return out
}
