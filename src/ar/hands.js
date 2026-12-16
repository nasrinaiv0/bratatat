import {batch} from '../../shapes.js'

// Camera-only glove rig. Dimensions are local illustration units, so a
// weapon swap can keep both palms attached to the original art's grips.
export function gloves(detail=true){
 const fabric='#292933',rubber='#12151d',trim='#484951',seam='#363942'
 const rig=batch(({ball:round,box,pipe})=>{
  const ball=(x,y,z,w,h,d,color,rotation,segments=14)=>
   round(x,y,z,w,h,d,color,rotation,detail?segments:Math.ceil(segments*.54))
  // Sleeves, cuffs, palm pads and curved fingers.
  for(const s of [-1,1]){
   const x=s*40
   pipe(x*1.65,-120,51,42,62,178,fabric,s*.27,-.46,18)
   for(let j=0;j<5;j++)pipe(x*1.17,-48-j*8,20+j*4,44+j,43+j,7,j===2?trim:rubber,s*.2,-.46,18)
   ball(x,-12,11,89,123,94,fabric,s*-.35,20)
   ball(x,3,37,77,80,54,rubber,s*.2,20)
   box(x,0,55,55,45,23,fabric,10,s*.18)
   for(let i=0;i<4;i++){
    ball(s*(48-i*3),29-i*17,-11,31,26,55,seam,s*.17)
    ball(s*(31-i*2),27-i*17,-32,44,23,26,fabric,s*.15)
    box(s*(46-i*3),29-i*17,7,20,13,17,rubber,5)
   }
   ball(s*24,27,31,32,78,41,fabric,s*.58,18)
   ball(s*15,47,17,30,29,41,seam,s*.36,16)
   for(let i=-2;i<=2;i++)box(x+i*8,-2,67,2,30,2,trim,1,s*.18)
  }
 })
 for(const mesh of rig.children){
  mesh.castShadow=mesh.receiveShadow=true
  mesh.material.shininess=13
  mesh.material.specular.setHex(0x181922)
 }
 return rig
}
