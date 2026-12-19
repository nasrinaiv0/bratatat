import * as T from 'three'
import {batch} from '../../shapes.js'

// Independently posed wrists and fingers in the camera-only first-person
// layer. One rigid batch per moving joint instead of one mesh per knuckle.
export function gloves(detail=true,aurora=false){
 const rig=new T.Group()
 const fabric='#343d43',rubber='#121923',trim='#727e83',seam='#535c60'
 const accent=aurora?'#76f9eb':'#e47b36'
 function part(title,build){
   const group=batch(({ball,box,pipe})=>build({
    ball:(x,y,z,w,h,d,c,a=0)=>ball(x,y,z,w,h,d,c,a,detail?12:7),
    box:(x,y,z,w,h,d,c,b=0,a=0)=>box(x,y,z,w,h,d,c,detail?b:0,a),
    pipe:(x,y,z,r,b,h,c,a,t)=>pipe(x,y,z,r,b,h,c,a,t,detail?14:9)
   }))
   group.name=title
   for(const mesh of group.children){
    mesh.castShadow=mesh.receiveShadow=true
    if(detail){
      mesh.material.dispose()
      mesh.material=new T.MeshStandardMaterial({vertexColors:true,roughness:.81,metalness:.08})
    }else{
      mesh.material.shininess=14
      mesh.material.specular.setHex(0x191f22)
    }
   }
   return group
 }
 function glove(s){
   const left=s===-1
   const palm=part(left?'Support wrist':'Control wrist',({ball,box,pipe})=>{
     // The cuffs splay out below the thumb pads and are wider at the sleeve.
     pipe(s*46,-127,62,39,57,182,fabric,s*.41,-.5)
     pipe(s*9,-51,15,38,42,34,rubber,s*.27,-.42)
     for(let j=0;j<3;j++)pipe(s*(6+j*3),-42-j*10,12+j*5,39+j*2,40+j*2,
       j===1?11:5,j===1?fabric:seam,s*.28,-.42)
     ball(0,-4,1,69,103,70,fabric,-s*.19)
     ball(s*6,-8,23,63,83,42,rubber,-s*.2)
     box(s*5,-4,39,47,48,13,fabric,6,-s*.18)
     box(s*6,-10,46,32,7,3,rubber,1,-s*.18)
     box(s*9,-10,48,14,3,1,accent,.5,-s*.18)
     if(detail){
       for(let j=0;j<4;j++){
        box(s*(-10+j*10),7-j*1.7,46,6,16,4,seam,1,-s*.18)
        box(s*(6+j*4),-47-j*5,50+j,32,2,3,j===0?accent:trim,0,-s*.19)
       }
     }
     for(let j=0;j<4;j++){
       ball(s*(20-2*j),29-j*17,-18,31,21,38,fabric,-s*.12)
       box(s*(26-j*2),29-j*17,-9,21,12,19,rubber,3)
       if(detail)box(s*(32-j*2),30-j*17,0,11,6,4,seam,1)
     }
   })
   const curl=part(left?'Support fingers':'Grip fingers',({ball,box})=>{
     for(let i=left?0:1;i<4;i++){
       ball(-s*(11+i),-17*i,-12,40-i*2,18,22,seam,s*.09)
       ball(-s*(26+i),-17*i,-5,20,16,24,fabric,s*.13)
       if(detail)box(-s*(16+i),-17*i,-21,13,11,5,rubber,2)
     }
   })
   curl.position.set(s*20,29,-27)
   const thumb=part(left?'Support thumb':'Control thumb',({ball})=>{
     ball(-s*7,12,1,26,56,33,seam,s*.42)
     ball(-s*17,33,-10,25,28,32,fabric,s*.5)
     if(detail)ball(-s*19,35,-19,19,19,19,rubber)
   })
   thumb.position.set(-s*14,4,13)
   palm.add(thumb,curl)
   rig.add(palm)
   return {palm,curl,thumb}
 }
 const a=glove(-1),b=glove(1)
 const finger=part('Pulse control',({ball,box})=>{
   ball(-18,0,-8,44,18,20,seam,-.09)
   ball(-39,-4,0,19,18,27,fabric,.2)
   if(detail)box(-20,2,-18,22,11,3,rubber,1)
 })
 finger.position.set(20,29,-27)
 b.palm.add(finger)
 const natural=new T.Vector3(),grasp=new T.Vector3()
 rig.userData.pose=(cycle,recoil,mini,cell)=>{
   const {grab,drop,replace,snap}=cycle
   b.palm.position.set(35,-8,6)
   b.palm.rotation.set(.02,.3,-.22)
   b.curl.rotation.y=.14
   b.thumb.rotation.z=.14+recoil*.09
   finger.rotation.y=.12+recoil*.36
   natural.set(mini?-34:-51,mini?-4:16,mini?-36:-166)
   // Transform the animated cartridge socket into the other wrist's local
   // coordinates. Different frame lengths and optic swaps keep the same grip.
   if(grab){
     cell.getWorldPosition(grasp)
     rig.worldToLocal(grasp)
     grasp.x-=26;grasp.y-=7;grasp.z+=12
     natural.lerp(grasp,grab)
   }
   a.palm.position.copy(natural)
   a.palm.rotation.set(-.23+drop*.41,-.24-.18*drop,.29-grab*.4+snap*.05)
   a.curl.rotation.y=-.1+.38*Math.sin(Math.PI*grab)+.22*Math.sin(Math.PI*replace)
   a.thumb.rotation.z=-.09-grab*.33+drop*.15
 }
 return rig
}
