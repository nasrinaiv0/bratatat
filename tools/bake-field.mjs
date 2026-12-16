// Offline procedural surfaces for Bratatat. No network or image inputs.
import sharp from 'sharp'
import {Noise} from '../src/field/noise.js'
import {Rng} from '../src/field/rng.js'
const rng=new Rng(17358)
const noise=new Noise(rng)
const byte=v=>Math.max(0,Math.min(255,Math.round(v*255)))
const n=256
const coat=new Uint8Array(n*n*3),cloud=new Uint8Array(n*n*3)
for(let y=0;y<n;y++)for(let x=0;x<n;x++){
 const u=x/n,v=y/n,i=3*(n*y+x)
 // Blend four periodic copies at the tile boundaries.
 const sample=(a,b)=>noise.warped(a*3.6,b*4.1,.91,5)
 const m=((1-u)*sample(u,v)+u*sample(u-1,v))*(1-v)+((1-u)*sample(u,v-1)+u*sample(u-1,v-1))*v
 const tone=m<.43?.52:m<.495?.77:m<.575?.94:.64
 const base=tone+.032*Math.cos(v*Math.PI*128)+rng.signed()*.085
 coat[i]=byte(base);coat[i+1]=byte(base*.99);coat[i+2]=byte(base*(m<.5?.90:.83))
 // Baked billow density and directional scattering. No noise loops on the GPU.
 const a=(u-.5)*2,b=(v-.5)*2
 const eddy=noise.warped(4*a,4*b,.88,6)
 const bubbles=noise.worley(a*4.8,b*4.8)
 const billow=1-Math.hypot(a,b)+.71*(eddy-.53)+.12*(.4-bubbles)
 const f=Math.min(1,Math.max(0,billow*1.73))
 const density=f*f*(3-2*f)*Math.min(1,Math.max(.12,eddy*1.65-.05))
 const rim=Math.max(0,Math.min(1,1-billow))
 cloud[i]=byte(density);cloud[i+1]=byte(rim*eddy);cloud[i+2]=byte(bubbles)
 if(Math.max(Math.abs(a),Math.abs(b))>.94)cloud[i]=0
}
for(let j=0;j<146;j++){
 let x=rng.int(0,255),y=rng.int(0,255),slope=rng.range(-.4,.4)
 const len=rng.range(1,38)
 for(let k=0;k<len;k++,x++,y+=slope){
   const i=3*((x&255)+n*(Math.floor(y)&255))
   coat[i]=coat[i+1]=coat[i+2]=byte(.91+rng.signed()*.08)
 }
}
for(const [name,data] of [['field-coat',coat],['field-mist',cloud]])
 await sharp(data,{raw:{width:n,height:n,channels:3}}).webp({lossless:true}).toFile('public/'+name+'.webp')
