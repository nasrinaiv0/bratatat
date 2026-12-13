import {hitsVehicle} from './src/traffic/flow.js'
import {tryWalk} from './src/physics/urban.js'
import {blocked} from './districts.js'
import {paceOf} from './pilots.js'

const clamp=(n,min,max)=>Math.max(min,Math.min(n,max))
export const stride=({side,fwd})=>Math.min(1,Math.hypot(side,fwd))
export const posture=()=>({grounded:true,base:0,lift:0,vy:0,duck:0,stride:0,gait:'idle',slideEnd:0,slideReady:0,crouch:false})
export const gravity=19.8
export function jump(p){
 if(!p.grounded||p.hp<=0)return false
 p.vy=7.64;p.grounded=false;p.crouch=false;p.slideEnd=0
 return true
}
export function crouch(p,time){
 if(!p.grounded||p.hp<=0)return
 if(p.gait==='sprint'&&p.slideReady<=time){
  p.slideEnd=time+620;p.slideReady=time+2750
  p.slideSide=p.input.side;p.slideForward=p.input.fwd
  p.crouch=false
 }else{
  p.crouch=!p.crouch
  p.slideEnd=0
 }
}
export function fall(p,dt){
 if(p.grounded)return
 p.lift+=p.vy*dt*.001-gravity*(dt*.001)**2*.5
 p.vy-=gravity*dt*.001
 if(p.lift<=0){p.grounded=true;p.vy=0;p.lift=0}
}
function speed(p,input,time){
 if(p.slideEnd>time)return 1.19+.54*((p.slideEnd-time)/620)
 if(p.crouch)return .56
 const boost=p.skillUntil>time?[1.4,2,1,1][p.look.hero]:1
 return boost*(input.run&&!input.fire?1.25:1)
}
export function move(p,input,dt,city,time,game){
 fall(p,dt)
 const slide=p.slideEnd>time
 p.duck+=((p.crouch||slide?1:0)-p.duck)*(1-Math.exp(-dt/56))
 p.y=p.lift-p.duck*.63
 let {side,fwd}=input
 if(slide){side=p.slideSide;fwd=p.slideForward}
 const multiplier=speed(p,input,time)
 const length=Math.hypot(side,fwd)
 const step=dt*.001*paceOf(p.look)*multiplier/Math.max(1,length)
 const cos=Math.cos(p.yaw),sin=Math.sin(p.yaw)
 const bound=city?.limit||16
 const x=clipTo(p.x+(side*cos+fwd*sin)*step,bound,city?.x)
 const z=clipTo(p.z+(fwd*cos-side*sin)*step,bound,city?.z)
 // Independent axes make diagonal motion slide along building faces.
 const beforeX=p.x,beforeZ=p.z
 if(city?.urban){
   const cars=p.y<1.6&&game?.flow
   if((!cars||!hitsVehicle(cars,x,p.z,.42))&&tryWalk(city,p,x,p.z))p.x=x
   if((!cars||!hitsVehicle(cars,p.x,z,.42))&&tryWalk(city,p,p.x,z))p.z=z
   p.y=p.base+p.lift-p.duck*.63
 }else{
   if(!blocked(city,x,p.z))p.x=x
   if(!blocked(city,p.x,z))p.z=z
 }
 p.stride+=Math.hypot(p.x-beforeX,p.z-beforeZ)*1.67
 p.gait=!p.grounded?p.vy>0?'jump':'fall':slide?'slide':p.crouch?'crouch':length<.08?'idle':multiplier>1?'sprint':Math.abs(side)>Math.abs(fwd)?'strafe':fwd<0?'backpedal':'walk'
}
function clipTo(point,limit,center=0){return clamp(point,center-limit,center+limit)}

// Skeletal clip values are sampled as functions of displacement, not frame
// count. The same poses drive the preview, remote players and chase camera.
export function pose(player,t,motion=true){
 const gait=player.gait,air=gait==='jump'||gait==='fall',slide=gait==='slide'
 const travel=['walk','sprint','strafe','backpedal'].includes(gait)
 const phase=player.stride||0
 const swing=motion&&travel?Math.sin(phase)*(gait==='sprint'?.85:.58):0
 return {
  leg:air?.44:slide?-.94:swing,other:air?-.68:slide?-.59:-swing,
  knee:air?.96:slide?.13:Math.max(0,-swing)*.63+(player.duck||0)*.66,
  otherKnee:air?.21:slide?.46:Math.max(0,swing)*.63+(player.duck||0)*.66,
  lean:gait==='sprint'?.25:slide?-.35:air?.19:.05,
  bob:motion?(travel?Math.abs(Math.sin(phase))*.065:Math.sin(t*.0026)*.012):0,
  shoulder:motion?swing*.22:0,
 }
}

