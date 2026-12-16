// Adapted from mshumer/Claude-of-Duty src/player/camera.js and ui/crosshair.js
// (MIT, see public/credits.txt). All transforms are local to the first-person rig.
import {Spring,angleDelta,approach,clamp} from './springs.js'

export function fieldMotion(){
  const landing=new Spring(4.8,.63), step=new Spring(6.2,.72)
  const sweep=new Spring(4.5,.8), lift=new Spring(4.8,.8)
  const kick=new Spring(2.05,.63), tilt=new Spring(3.6,.84)
  let last,weight=0,breath=0,spread=0,run=0,slide=0
  const previous={}
  const pose={x:0,y:0,z:0,roll:0,foot:0,land:0,gap:5.5}
  function reset(){
    for(const s of [landing,step,sweep,lift,kick,tilt]){s.target=0;s.reset()}
    last=null
    weight=breath=spread=run=slide=0
  }
  function update(dt,p,input,ads,shot,animate,active){
    const stride=p.stride||0
    const speed=active&&last&&dt>0?clamp((stride-last.stride)/(1.67*dt),0,10):0
    const moving=active&&p.grounded&&p.gait!=='slide'
    const jumpEnd=active&&last&&!last.grounded&&p.grounded
    const foot=Math.floor(stride/Math.PI)
    pose.foot=moving&&last&&speed>0&&foot>last.foot?(foot%2?1:-1):0
    pose.land=jumpEnd?clamp(-last.vy/8,0,1):0
    if(pose.land)landing.impulse(-2.2*pose.land)
    if(pose.foot)step.impulse(-.4)
    if(shot&&animate){kick.impulse(78);kick.set(Math.min(kick.value+1.2,16))}
    const yaw=last&&dt>0?angleDelta(last.yaw,p.yaw)/dt:0
    const pitch=last&&dt>0?(p.pitch-last.pitch)/dt:0
    previous.stride=stride;previous.foot=foot
    previous.yaw=p.yaw;previous.pitch=p.pitch
    previous.grounded=p.grounded;previous.vy=p.vy
    last=active?previous:null
    const free=1-.87*ads
    const walking=moving?Math.min(1.45,Math.pow(speed/4.57,.72)):0
    run=approach(run,p.gait==='sprint'&&walking?1:0,.082,dt)
    slide=approach(slide,p.gait==='slide'?1:0,.073,dt)
    weight=approach(weight,walking*free,.083,dt)
    tilt.target=-input.side*.043*free+clamp(yaw*.013,-.058,.058)*free
    sweep.target=-clamp(yaw*.016,-.046,.046)*free
    lift.target=-clamp(pitch*.022,-.042,.042)*free
    const phase=stride+Math.PI*.5
    breath+=dt*1.93
    pose.x=sweep.step(dt)+Math.sin(phase)*weight*.017+run*.038*free
    pose.y=lift.step(dt)+Math.sin(phase*2)*weight*.011+step.step(dt)+landing.step(dt)
      +(Math.sin(breath)+.36*Math.sin(breath*1.47))*.003*free+(.033*slide-.048*run)*free
    pose.z=Math.cos(phase*2)*weight*.008+run*.028*free
    pose.roll=tilt.step(dt)-Math.sin(phase)*weight*.021-(slide*.18+run*.09)*free
    const target=walking*5+run*5-(p.crouch?1.6:0)+(!p.grounded?5:0)
    spread=approach(spread,target,1/9,dt)
    pose.gap=animate?5.5+spread+clamp(kick.step(dt),0,14):5.5
    if(!animate||!active)pose.x=pose.y=pose.z=pose.roll=0
    return pose
  }
  return {update,reset}
}
