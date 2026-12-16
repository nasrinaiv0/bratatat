// Adapted from mshumer/Claude-of-Duty src/ui/compass.js (MIT, public/credits.txt).
// Bratatat's +z is north. Only game objectives belong on this instrument.
const SPAN=120
const LENGTH=360+SPAN
const CARD=['N','NE','E','SE','S','SW','W','NW']
export const bearing=yaw=>((yaw*180/Math.PI)%360+360)%360
export const relative=(angle,heading)=>((angle-heading)%360+540)%360-180

export function makeCompass(root){
 const strip=document.createElement('div'),readout=document.createElement('strong')
 const marker=document.createElement('b')
 strip.style.width=LENGTH/SPAN*100+'%'
 // Extend each end by half a viewport for seamless wraps through north.
 for(let a=-SPAN/2;a<=360+SPAN/2;a+=5){
   const tick=document.createElement('i')
   tick.style.left=(a+SPAN/2)/LENGTH*100+'%'
   if(a%15===0)tick.className='major'
   const deg=(a+360)%360
   if(deg%45===0)tick.textContent=CARD[deg/45]
   strip.append(tick)
 }
 marker.hidden=true
 root.append(strip,readout,marker)
 let last=-1
 return (g,p)=>{
   const angle=bearing(p.yaw)
   if(angle!==last){
     strip.style.transform='translate3d('+(-angle/LENGTH*100)+'%,0,0)'
     const h=Math.round(angle)%360
     if(last<0||h!==Math.round(last)%360)
       readout.textContent=CARD[Math.round(h/45)%8]+' '+String(h).padStart(3,'0')+'°'
     last=angle
   }
   const flag=g.flags?.[1-p.team]
   const goal=g.hill||(flag?.owner===p.id?g.flags[p.team]:flag)
   if(!goal)return
   const delta=relative(bearing(Math.atan2(goal.x-p.x,goal.z-p.z)),angle)
   const symbol=delta<-SPAN/2?'◀':delta>SPAN/2?'▶':'◆'
   if(marker.textContent!==symbol)marker.textContent=symbol
   marker.hidden=Math.hypot(goal.x-p.x,goal.z-p.z)<1
   marker.style.left=Math.max(6,Math.min(94,50+delta*100/SPAN))+'%'
 }
}

// Cache district geometry in map coordinates. Only the radar canvas transform
// changes as the pilot turns. A district change releases the old path.
export function streetPlan(city){
 const plan=new Path2D()
 for(const [x,z,w,d,low,high] of city.urban.walls)
   if(low<.45&&high>.6&&w*d>.5)plan.rect(x-w/2,z-d/2,w,d)
 for(const [,points] of city.blocks){
   plan.moveTo(points[0],points[1])
   for(let i=2;i<points.length;i+=2)plan.lineTo(points[i],points[i+1])
   plan.closePath()
 }
 return plan
}
