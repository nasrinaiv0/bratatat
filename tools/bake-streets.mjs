// Generate the mobile ground maps directly from the district geometry.
// Run with node tools/bake-streets.mjs. No external images or online services.
import sharp from 'sharp'
import {expanded} from '../src/world/urban.js'

const size=768, width=192, pixels=size/width
const wrap=(i,n)=>(i%n+n)%n
const byte=n=>Math.max(0,Math.min(255,Math.round(n)))
for (const {city,urban} of Object.values(expanded)){
 const field=new Float32Array(size*size)
 function cast(cx,cz,w,d,h,weight){
  const radius=Math.min(9,h*.46+.74)
  const x0=Math.max(0,Math.floor((cx-w*.5-radius)*pixels+size*.5))
  const x1=Math.min(size,Math.ceil((cx+w*.5+radius)*pixels+size*.5))
  const z0=Math.max(0,Math.floor((cz-d*.5-radius)*pixels+size*.5))
  const z1=Math.min(size,Math.ceil((cz+d*.5+radius)*pixels+size*.5))
  for(let z=z0;z<z1;z++)for(let x=x0;x<x1;x++){
   const dx=Math.max(0,Math.abs((x+.5)/pixels-width*.5-cx)-w*.5)
   const dz=Math.max(0,Math.abs((z+.5)/pixels-width*.5-cz)-d*.5)
   const length=Math.hypot(dx,dz)
   const halo=Math.max(0,1-length/radius)
   const shadow=(.32*halo*halo+.46*Math.exp(-length*3.6))*weight
   const at=z*size+x
   field[at]=Math.max(field[at],shadow)
  }
 }
 for(const [x,z,w,d,base,top] of urban.walls)if(base<.42)cast(x,z,w,d,top,w*d<.6?.58:1)
 for(const [x,z] of urban.poles)cast(x,z,.19,.19,2.3,.72)
 for(const [x,z] of urban.trees)cast(x,z,.34,.34,6.3,.64)
 const data=Uint8Array.from(field,value=>byte(255*(1-value)))
 await sharp(data,{raw:{width:size,height:size,channels:1}}).webp({quality:91}).toFile('public/'+city+'-contact.webp')
}

// Seamless aggregate, repair seams and branching surface cracks. RG stores
// signed height derivatives and blue stores diffuse variation in linear space.
const n=512, height=new Float32Array(n*n),albedo=new Float32Array(n*n)
const at=(x,y)=>wrap(x,n)+n*wrap(y,n)
let seed=230012
const rand=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
for(let i=0;i<height.length;i++){
 height[i]=rand()*.1
 albedo[i]=.5+(rand()-.5)*.24
}
for(let i=0;i<32000;i++){
 const px=rand()*n,py=rand()*n,r=.5+rand()**4*3,tint=(rand()-.5)*.55
 for(let y=Math.floor(py-r);y<=py+r;y++)for(let x=Math.floor(px-r);x<=px+r;x++){
   const f=1-Math.hypot(px-x,py-y)/r
   if(f<=0)continue
   height[at(x,y)]+=f*.38
   albedo[at(x,y)]+=tint*Math.sqrt(f)
 }
}
function fracture(x,y,a,length,depth){
 for(let j=0;j<length;j++){
  const k=at(Math.floor(x),Math.floor(y))
  height[k]-=.23;albedo[k]*=.54
  if(depth&&rand()<.024)fracture(x,y,a+(rand()>.5?.85:-.85),24+rand()*45,depth-1)
  a+=(rand()-.5)*.51
  x+=Math.cos(a);y+=Math.sin(a)
 }
}
for(let i=0;i<5;i++)fracture(rand()*n,rand()*n,rand()*6.28,103+rand()*86,1)
const rgb=new Uint8Array(3*n*n)
for(let y=0;y<n;y++)for(let x=0;x<n;x++){
 const offset=at(x,y)*3
 rgb[offset]=byte(127+(height[at(x-1,y)]-height[at(x+1,y)])*180)
 rgb[offset+1]=byte(127+(height[at(x,y-1)]-height[at(x,y+1)])*180)
 rgb[offset+2]=byte(albedo[at(x,y)]*255)
}
await sharp(rgb,{raw:{width:n,height:n,channels:3}}).webp({quality:94,smartSubsample:true}).toFile('public/aggregate.webp')
