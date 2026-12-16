import {packRigid} from './src/rendering/rig-buffer.js'
import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'

// Collapse rigid panels into one draw per material per moving joint.
export function shapes(){
 const solid=[],glow=[]
 function piece(geometry,color,x,y,z,sx,sy,sz,rz=0,rx=0,ry=0){
   const emissive=color.startsWith('!')
   const c=new T.Color(emissive?color.slice(1):color)
   const g=geometry.index?geometry.toNonIndexed():geometry
   g.scale(sx,sy,sz);g.rotateZ(rz);g.rotateX(rx);g.rotateY(ry);g.translate(x,y,z)
   const vertices=g.attributes.position.array,normals=g.attributes.normal.array
   const bundle=emissive?glow:solid
   bundle.push({vertices,normals,c})
   g.dispose()
   if(g!==geometry)geometry.dispose()
 }
 function box(x,y,z,w,h,d,color,r=.04,rz=0,rx=0,ry=0){
   const geo=r>0?new RoundedBoxGeometry(w,h,d,1,r):new T.BoxGeometry(w,h,d)
   piece(geo,color,x,y,z,1,1,1,rz,rx,ry)
 }
 const ball=(x,y,z,w,h,d,color,rz=0,n=14)=>piece(new T.SphereGeometry(.5,n,Math.ceil(n*.68)),color,x,y,z,w,h,d,rz)
 function pipe(x,y,z,top,bottom,height,color,rz=0,rx=0,n=10){
  piece(new T.CylinderGeometry(top,bottom,height,n),color,x,y,z,1,1,1,rz,rx)
 }
 function fin(x,y,z,points,d,color,rz=0,rx=0,ry=0,bevel=.015){
   const s=new T.Shape()
   points.forEach(([a,b],i)=>i?s.lineTo(a,b):s.moveTo(a,b));s.closePath()
   const g=new T.ExtrudeGeometry(s,{depth:d,bevelEnabled:bevel>0,bevelThickness:bevel,bevelSize:bevel,bevelSegments:1})
   g.translate(0,0,-d/2)
   piece(g,color,x,y,z,1,1,1,rz,rx,ry)
 }
 function done(){
  const group=new T.Group()
  for(const pieces of [solid,glow]){
   if(!pieces.length)continue
   const n=pieces.reduce((a,b)=>a+b.vertices.length,0)
   const pos=new Float32Array(n),normal=new Float32Array(n),colors=new Float32Array(n)
   let offset=0
   for(const {vertices,normals,c} of pieces){
     pos.set(vertices,offset);normal.set(normals,offset)
     for(let i=0;i<vertices.length;i+=3)c.toArray(colors,offset+i)
     offset+=vertices.length
   }
   const geometry=new T.BufferGeometry()
   geometry.setAttribute('position',new T.BufferAttribute(pos,3))
   geometry.setAttribute('normal',new T.BufferAttribute(normal,3))
   geometry.setAttribute('color',new T.BufferAttribute(colors,3))
   const mat=pieces===glow?new T.MeshBasicMaterial({vertexColors:true}):new T.MeshPhongMaterial({vertexColors:true,shininess:42,specular:0x30313d})
   group.add(new T.Mesh(packRigid(geometry),mat))
  }
  return group
 }
 return {box,ball,pipe,fin,done}
}
export function batch(build){
 const tools=shapes()
 build(tools)
 return tools.done()
}
export const sides=[-1,1]
export const half=Math.PI/2

