import {entry} from './reticle.js'

// Positions relative to the avatar rig in view3d. Time of first contact along
// a swept segment, including shots that originate inside a volume.
const rig=[['head',.62,.326],['torso',.12,.375],['limb',-.44,.34],['limb',-.77,.26]]
export function contact(o,shot,dx,dy,dz,time){
 const x=o.x-shot.x,y=o.y-shot.y,z=o.z-shot.z
 // The opposing marker is a square game collider on the shared tag plane.
 // No avatar or body volumes are used in camera play.
 if(o.ring){
  if(shot.type!=='pulse'||dz<=0||z<0||z>dz)return {f:Infinity}
  const f=z/dz
  if(Math.hypot(x-dx*f,y-dy*f)>o.size)return {f:Infinity}
  return {f,part:o.shield>time?'shield':'ring'}
 }
 if(o.tag){
  if(shot.type!=='pulse'||dz<=0||z<0||z>dz)return {f:Infinity}
  const f=z/dz
  if(Math.abs(x-dx*f)>2||Math.abs(y-dy*f)>2)return {f:Infinity}
  return {f,part:o.shield>time?'shield':'tag'}
 }
 const ball=(height,r)=>entry(shot,dx,dy,dz,height?{x:o.x,y:o.y+height,z:o.z}:o,r+shot.radius)
 if(o.core){
   // Multiplayer camera pilots are represented only by visible virtual
   // shield cores. Automatic companions cannot hit one, even in transit.
   if(shot.type==='wing')return {f:Infinity}
   return {f:entry(shot,dx,dy,dz,o,o.size),part:o.shield>time?'shield':'core'}
 }
 if(o.kind||o.vehicle>=0||shot.type==='enemy')return {f:ball(0,o.size||.68),part:'core'}
 if(o.shield>time)return {f:ball(0,1.06),part:'shield'}
 // In virtual arenas the existing outer pilot volume represents equipped
 // armor. Once depleted, resolve contacts against the exposed rig.
 if(o.armor>0)return {f:ball(0,1.04),part:'armor'}
 let f=Infinity,part
 for(const [name,h,r] of rig){
  const t=ball(h,r)
  if(t<f){f=t;part=name}
 }
 return {f,part}
}
export function absorb(p,amount,now){
 const covered=Math.min(amount,p.armor||0)
 if(covered)p.armor-=covered
 p.hp=Math.max(0,p.hp-amount+covered)
 p.damagedAt=now
 return covered
}
