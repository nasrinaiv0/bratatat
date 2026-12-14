// Match space is east, north. Elevations measure the player's feet above
// the street. Rendering converts north to -Z and subtracts eye height once.
const EYE=1.72
const cell=10
const hash=(i,j)=>i*1000+j
const clamp=(x,lo,hi)=>Math.max(lo,Math.min(hi,x))
export function volumeGrid(data){
 const grid=new Map()
 for(const [x,z,w,d,bottom,top] of data.walls){
   const item={x1:x-w*.5,x2:x+w*.5,z1:z-d*.5,z2:z+d*.5,bottom,top}
   // Include the neighboring cells for a Colossus footprint.
   const pad=3.6
   for(let i=Math.floor((item.x1-pad)/cell);i<=Math.floor((item.x2+pad)/cell);i++)
    for(let j=Math.floor((item.z1-pad)/cell);j<=Math.floor((item.z2+pad)/cell);j++){
      const k=hash(i,j)
      if(!grid.has(k))grid.set(k,[])
      grid.get(k).push(item)
    }
 }
 return grid
}
const bucket=(zone,x,z)=>zone.grid.get(hash(Math.floor(x/cell),Math.floor(z/cell)))
function rampHeight(zone,x,z,margin=0){
 for(const [a,b,angle,len,width,h] of zone.urban.stairs){
   const dx=x-a,dz=z-b,c=Math.cos(angle),s=Math.sin(angle)
   const along=dx*c+dz*s,side=dz*c-dx*s
   if(along>=-margin&&along<=len+margin&&Math.abs(side)<=width*.5+margin)return h*clamp(along/len,0,1)
 }
 return -1
}
export function floorAt(zone,x,z,prior=0){
 if(!zone?.urban)return 0
 for(const [a,b,w,d,h] of zone.urban.decks){
   if(prior>=h-.43&&Math.abs(x-a)<=w*.5+.035&&Math.abs(z-b)<=d*.5+.035)return h
 }
 const ramp=rampHeight(zone,x,z)
 if(ramp>=0)return Math.max(.144,ramp)
 const {span,widths}=zone.urban
 if(Math.abs(x)<=widths[0]*.5||Math.abs(z)<=widths[1]*.5||
   Math.abs(Math.abs(x)-span)<3.75||Math.abs(Math.abs(z)-span)<3.75)return 0
 return .144
}
export function obstructed(zone,x,z,r=.45,alt,bodyHeight=1.59){
 const point=alt!==undefined&&bodyHeight===0
 const low=point?alt+EYE:(alt??floorAt(zone,x,z))+.065
 const high=point?low:low+bodyHeight
 const group=bucket(zone,x,z)
 if(group)for(const wall of group){
   if(wall.top<=low||wall.bottom>high)continue
   const dx=x-clamp(x,wall.x1,wall.x2), dz=z-clamp(z,wall.z1,wall.z2)
   if(dx*dx+dz*dz<r*r)return true
 }
 if(zone.urban.stairs.length&&rampHeight(zone,x,z,point?0:.02)>low+.29)return true
 // The raised landing has a solid plinth. The rest of a shop is hollow.
 for(const [a,b,w,d,h] of zone.urban.decks){
   if(w<3&&low+.41<h&&Math.abs(x-a)<w*.5&&Math.abs(z-b)<d*.5)return true
 }
 return false
}
export function tryWalk(zone,p,x,z){
 const at=p.base||0
 const ground=floorAt(zone,x,z,at+p.lift)
 if(ground>at+p.lift+.39)return false
 const feet=Math.max(at+p.lift,ground)
 if(obstructed(zone,x,z,.38,feet,p.duck>.57?1.05:1.66))return false
 if(ground<at-.48&&p.grounded){p.grounded=false;p.vy=0}
 if(!p.grounded)p.lift=Math.max(0,at+p.lift-ground)
 p.base=ground
 return true
}
// Parametric segment against a box. Even thin glass and signs occlude a
// high-speed game pulse. Doors remain holes, including at oblique angles.
export function wallFraction(zone,a,b){
 let first=Infinity
 const dx=b.x-a.x,dz=b.z-a.z,dy=(b.y||0)-(a.y||0)
 const y=(a.y||0)+EYE
 const n=Math.max(1,Math.ceil(Math.max(Math.abs(dx),Math.abs(dz))/4))
 let previous
 for(let i=0;i<=n;i++){
  const t=i/n
  const group=bucket(zone,a.x+dx*t,a.z+dz*t)
  if(group===previous)continue
  previous=group
  if(!group)continue
  for(const w of group){
    let lo=0,hi=Math.min(1,first)
    if(Math.abs(dx)<1e-7){
      if(a.x<w.x1||a.x>w.x2)continue
    }else {
      const left=(w.x1-a.x)/dx,right=(w.x2-a.x)/dx
      lo=Math.max(lo,Math.min(left,right));hi=Math.min(hi,Math.max(left,right))
      if(lo>hi)continue
    }
    if(Math.abs(dz)<1e-7){
      if(a.z<w.z1||a.z>w.z2)continue
    }else {
      const front=(w.z1-a.z)/dz,back=(w.z2-a.z)/dz
      lo=Math.max(lo,Math.min(front,back));hi=Math.min(hi,Math.max(front,back))
      if(lo>hi)continue
    }
    if(Math.abs(dy)<1e-7){
      if(y<w.bottom||y>w.top)continue
    }else{
      const bottom=(w.bottom-y)/dy,top=(w.top-y)/dy
      lo=Math.max(lo,Math.min(bottom,top));hi=Math.min(hi,Math.max(bottom,top))
    }
    if(lo<=hi&&hi>0)first=lo
  }
 }
 return first
}
export function insideShop(zone,x,z,y=0){
 if(!zone?.urban||y>2.34)return
 return zone.urban.shops.find(shop=>{
   const c=Math.cos(shop.angle),s=Math.sin(shop.angle)
   const dx=x-shop.at[0],dz=z-shop.at[1]
   return Math.abs(dx*c+dz*s)<8.86&&Math.abs(dz*c-dx*s)<5.95
 })
}
