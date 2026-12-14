// The same lane geometry drives both traffic and signal placement. Road
// coordinates are in metres. Positive Z points north. Keep right.
const cache=new WeakMap()
const fract=(x,len)=>((x%len)+len)%len
const paths=[
 [1,4,7,8,5,2], [7,4,1,0,3,6], [3,4,5,2,1,0], [5,4,3,6,7,8],
 [4,7,6,3],[4,1,2,5],[4,5,8,7],[4,3,0,1],
 [0,3,6,7,8,5,2,1],[1,2,5,8,7,6,3,0],
 [1,4,5,2],[7,4,3,6],[3,4,1,0],[5,4,7,8]
]
const diff=(a,b)=>({x:Math.sign(b.x-a.x),z:Math.sign(b.z-a.z)})
const dot=(a,b)=>a.x*b.x+a.z*b.z
const turn=(a,b)=>a.z*b.x-a.x*b.z
const broad=(node,direction)=>direction.x===0?node.width:node.depth
const half=(node,direction)=>direction.x===0?node.depth:node.width
export function network(zone){
 if(!zone?.urban)return null
 if(cache.has(zone.urban))return cache.get(zone.urban)
 const {span,widths}=zone.urban
 const nodes=Array.from({length:9},(_,index)=>{
  const x=span*(index%3-1),z=span*(Math.floor(index/3)-1)
  return {x,z,index,width:x===0?widths[0]/2:3.75,depth:z===0?widths[1]/2:3.75}
 })
 const tracks=paths.map((names,id)=>{
   const at=i=>nodes[names[fract(i,names.length)]]
   const points=[],stops=[]
   let length=0
   const add=pt=>{
     const prior=points.at(-1)
     if(prior){
      const d=Math.hypot(pt.x-prior.x,pt.z-prior.z)
      if(d<.0001)return
      length+=d
      prior.yaw=Math.atan2(pt.x-prior.x,pt.z-prior.z)
     }
     points.push({...pt,s:length})
   }
   for(let i=0;i<names.length;i++){
     const node=at(i)
     const v=diff(at(i-1),node),out=diff(node,at(i+1))
     const bend=turn(v,out)
     const lane=(width,direction)=>width*(width<5.8?.45:direction===1?.70:.239)
     const from=lane(broad(node,v),bend)
     const to=lane(broad(node,out),turn(out,diff(at(i+1),at(i+2))))
     const stop=half(node,v)+4.95
     const entry={x:node.x-stop*v.x+v.z*from,z:node.z-stop*v.z-v.x*from}
     add(entry)
     const mark={node:node.index,axis:Math.abs(v.x),bend,s:length,incoming:v}
     stops.push(mark)
     const distance=half(node,out)+4.95
     const exit={x:node.x+distance*out.x+out.z*to,z:node.z+distance*out.z-out.x*to}
     const corner={x:node.x+v.z*from+out.z*to,z:node.z-v.x*from-out.x*to}
     if(bend){
       for(let j=1;j<17;j++){
         const f=j/17,e=1-f
         add({x:entry.x*e*e+corner.x*2*f*e+exit.x*f*f,
              z:entry.z*e*e+corner.z*2*f*e+exit.z*f*f})
       }
     }else if(!dot(v,out))throw Error('Invalid traffic turn')
     add(exit)
     mark.end=length
   }
   add(points[0])
   return {id,points,stops,length}
 })
 const roads={nodes,tracks}
 cache.set(zone.urban,roads)
 return roads
}
export function lanePoint(track,distance){
 const {points,length}=track
 const s=fract(distance,length)
 let low=0,high=points.length-1
 while(high-low>1){
  const mid=(low+high)>>1
  if(points[mid].s<=s)low=mid
  else high=mid
 }
 const a=points[low],b=points[high],f=(s-a.s)/(b.s-a.s)
 return {x:a.x+(b.x-a.x)*f,z:a.z+(b.z-a.z)*f,yaw:a.yaw}
}
export function nearestLine(track,s){
 const step=fract(s,track.length)
 const mark=track.stops.find(m=>m.s>=step)||track.stops[0]
 return {mark,distance:fract(mark.s-step,track.length)}
}
// Two protected approaches, separated by all-red clearance intervals. Each
// block is offset for a green wave through the avenue. The four heads at
// one junction always use the same clock, including pedestrian indicators.
export const signalPeriod=28000
export function signalAt(node,axis,t,stage='normal'){
 if(stage==='destroyed'||stage==='recovery'&&node%2===0)return {main:'off',arrow:false,walk:false}
 const clock=fract(t+(Math.floor(node/3)+node%3-2)*3200-axis*signalPeriod/2,signalPeriod)
 const arrow=clock<2900
 const main=clock<3200?'red':clock<10900?'green':clock<12900?'yellow':'red'
 return {main,arrow,walk:clock>=3400&&clock<9500}
}

// Positive local Y on Blender's horizontal plane points north. A signal head
// faces south before rotation. Hardware, LED lenses and arrows share a pivot.
export function signalSites(city){
 const sites=[]
 for(const node of network(city).nodes)for(let i=0;i<4;i++){
    const a=i*Math.PI/2
    const side=i%2?node.depth:node.width
    const width=i%2?node.width:node.depth
    const dx=Math.sin(a),dz=Math.cos(a)
    const x=node.x+dz*(side+.66)+dx*(width+.72)
    const z=node.z-dx*(side+.66)+dz*(width+.72)
    const arm=side-.9
    sites.push({node:node.index,axis:i%2,a,x,z,dx,dz,arm,lampX:x-dz*arm,lampZ:z+dx*arm})
 }
 return sites
}
