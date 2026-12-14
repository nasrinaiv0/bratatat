import {sessionZone} from './src/missions/scenario.js'
import {expanded} from './src/world/urban.js'
import {obstructed,wallFraction} from './src/physics/urban.js'
import bucana from './maps/bucana.json' with {type:'json'}
import bgc from './maps/bgc.json' with {type:'json'}
import davao from './maps/davao.json' with {type:'json'}

const cities={
 bucana:{...bucana,id:'bucana',label:'Davao City'},
 bgc:{...bgc,id:'bgc',label:'BGC',area:'Bonifacio High Street',yaw:.315,limit:102},
 davao:{...davao,id:'davao',label:'Davao City',area:'Downtown Davao',yaw:.31,limit:102}
}
// The fields are centered on individual locations in the source geometry.
// Coordinates are local, with north along +Z. Each zone has a 145 m span.
const locations={
 bucana:[['Bucana Bridge',0,0,1.041,'sunset']],
 bgc:[
 ['High Street',0,0,1.881,'sunset'],
 ['Ninth & 30th',35,82,.31,'night'],
 ['North Skyline',76,196,1.881,'day'],
 ['Seventh Avenue',-83,245,.31,'dawn'],
 ['Track 30th',-99,129,1.881,'day'],
 ['Fifth & 30th',-238,156,.31,'sunset'],
 ['Central Green',-190,49,1.881,'dawn'],
 ['Terra 28th',-99,-82,1.881,'night'],
 ['South Plaza',-55,-214,1.881,'sunset'],
 ['East Gateway',116,-116,.31,'night'],
 ],
 davao:[
 ['Downtown',0,0,1.881,'day'],
 ['People’s Park',-85,126,1.881,'sunset'],
 ['Camus Corner',-162,69,.572,'dawn'],
 ['Ilustre',-211,130,2.143,'night'],
 ['Pelayo Crossing',-204,-36,.834,'sunset'],
 ['Bonifacio West',-33,-95,1.881,'dawn'],
 ['Bonifacio East',75,-132,1.881,'day'],
 ['Recto Avenue',108,-31,.31,'night'],
 ['Roxas Junction',120,189,1.881,'sunset'],
 ['Walk-In Alley',24,148,1.881,'day']
 ]
}
export const districts={...expanded}
const fieldKey=(city,n)=>city+(n||'')
export const districtId=id=>typeof id==='string'&&Object.hasOwn(districts,id)?id:''
export const destination=id=>{if(id==='palma')return 'prism';if(id==='prism')return 'palma';const f=districts[id];return id==='bgc'?'bucana':f?fieldKey(f.city==='bgc'?'davao':'bgc',f.index):''}
export const travelTime=7400
export const mapOf=g=>sessionZone(districts[g.district],g)
export const inTransit=g=>g.trip&&g.trip.ends>g.t
const cell=12
const key=(x,z)=>x*2048+z
// Spatial buckets limit collision tests to buildings along the current path.
for(const city of Object.values(cities)){
 city.grid=new Map()
 for(const [h,pts] of city.blocks){
  let x1=Infinity,z1=Infinity,x2=-Infinity,z2=-Infinity
  for(let i=0;i<pts.length;i+=2){
   x1=Math.min(x1,pts[i]);z1=Math.min(z1,pts[i+1]);x2=Math.max(x2,pts[i]);z2=Math.max(z2,pts[i+1])
  }
  const block={h,x1,z1,x2,z2,pts}
  for(let i=Math.floor((x1-1)/cell);i<=Math.floor((x2+1)/cell);i++)for(let j=Math.floor((z1-1)/cell);j<=Math.floor((z2+1)/cell);j++){
   const k=key(i,j)
   if(!city.grid.has(k))city.grid.set(k,[])
   city.grid.get(k).push(block)
  }
 }
}
for(const [city,list] of Object.entries(locations)){
 list.forEach(([area,x,z,yaw,light],index)=>{
  const id=fieldKey(city,index)
  districts[id]={...cities[city],city,id,area,x,z,yaw,light,index,limit:city==='bucana'?155:52}
 })
}
export function inside(x,z,pts,pad=0){
 let hit=false
 for(let i=0,j=pts.length-2;i<pts.length;j=i,i+=2){
   const a=pts[i],b=pts[i+1],c=pts[j],d=pts[j+1]
   if((b>z)!==(d>z)&&x<a+(c-a)*(z-b)/(d-b))hit=!hit
   if(pad){
    const xx=c-a,zz=d-b
    const t=Math.max(0,Math.min(1,((x-a)*xx+(z-b)*zz)/(xx*xx+zz*zz||1)))
    if((a+xx*t-x)**2+(b+zz*t-z)**2<pad*pad)return true
   }
 }
 return hit
}
export function blocked(city,x,z,pad=.45,alt){
 if(!city)return false
 if(city.urban)return obstructed(city,x,z,pad,alt,alt===undefined?1.59:0)
 alt??=0
 if(city.bridge){
   const across=x*Math.cos(city.yaw)-z*Math.sin(city.yaw)
   const along=x*Math.sin(city.yaw)+z*Math.cos(city.yaw)
   return Math.abs(across)>6.33-pad||Math.abs(along)>167-pad
 }
 const bucket=city.grid.get(key(Math.floor(x/cell),Math.floor(z/cell)))
 if(!bucket)return false
 for(const b of bucket){
   if(x<b.x1-pad||x>b.x2+pad||z<b.z1-pad||z>b.z2+pad||alt>b.h-1.65)continue
   if(inside(x,z,b.pts,pad))return true
 }
 return false
}
export function blockFraction(city,a,b,precise=true){
 if(!city)return Infinity
 if(city.urban)return wallFraction(city,a,b)
 const dx=b.x-a.x,dz=b.z-a.z,len=Math.ceil(Math.hypot(dx,dz)/.97)
 const inside=f=>blocked(city,a.x+dx*f,a.z+dz*f,.09,(a.y||0)*(1-f)+(b.y||0)*f)
 for(let i=1;i<=len;i++){
   let hi=i/len,lo=(i-1)/len
   if(!inside(hi))continue
   if(precise)for(let k=0;k<10;k++){
     const mid=(hi+lo)*.5
     if(inside(mid))hi=mid
     else lo=mid
   }
   return hi
 }
 return Infinity
}
export function hiddenByBlock(city,a,b){
 return blockFraction(city,a,b,false)<Infinity
}
export function spawnAt(city,id,team,solo=false){
 if(!city)return
 const sign=team?-1:1
 const yaw=city.yaw+(team?Math.PI:0),d=city.urban?(solo?19:23):solo?6:10
 const side=solo?0:((id<2?-1:1)*1.54)*sign
 let x=-d*Math.sin(yaw)+side*Math.cos(city.yaw)
 let z=-d*Math.cos(yaw)-side*Math.sin(city.yaw)
 if(blocked(city,city.x+x,city.z+z,.78)){x=0;z=0}
 return {x:city.x+x,z:city.z+z,yaw:Math.atan2(-x,-z),pitch:0}
}

