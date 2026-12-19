import * as T from 'three'
import {floorY} from './anchors.js'
import {cargo,padRadius,supplyAt} from './supplies.js'

// A matched set of game-only local props. One dynamic instanced buffer per
// material, allocated once per match, regardless of room capacity.
const colors=Object.fromEntries(Object.entries(cargo).map(([k,v])=>[k,new T.Color(v.tone)]))
const dims={
 ammo:[.22,.10,.34],health:[.36,.16,.25],armor:[.29,.07,.36],cell:[.14,.27,.14],
 skill:[.22,.22,.22],crate:[.5,.33,.39],battery:[.26,.15,.21]
}
const white=new T.Color(1,1,1),dark=new T.Color(.28,.34,.39)
export function arenaProps(scene,kit){
 const dummy=new T.Object3D(),frustum=new T.Frustum(),m=new T.Matrix4(),sphere=new T.Sphere()
 const root=new T.Group()
 scene.add(root)
 const allocated=[]
 function pool(geometry,material,max=72){
   const mesh=new T.InstancedMesh(geometry,material,max)
   mesh.frustumCulled=false // Each instance is tested before upload below.
   mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
   mesh.count=0
   allocated.push(mesh)
   root.add(mesh)
   return mesh
 }
 const paint=new T.MeshStandardMaterial({roughness:.53,metalness:.5,flatShading:true})
 const blocks=pool(new T.BoxGeometry(),paint,72*4)
 const cells=kit&&pool(kit.Cell.clone(),new T.MeshStandardMaterial({vertexColors:true,metalness:.52,roughness:.45}))
 const trim=new T.MeshBasicMaterial()
 const markings=pool(new T.BoxGeometry(),trim,72*3)
 const rings=pool(new T.RingGeometry(.945,1,36).rotateX(-Math.PI/2),
   new T.MeshBasicMaterial({transparent:true,opacity:.74,depthWrite:false}))
 const n=32,pixels=new Uint8Array(4*n*n)
 for(let y=0;y<n;y++)for(let x=0;x<n;x++){
   const d=Math.hypot(x+.5-n*.5,y+.5-n*.5)*2/n
   pixels[(y*n+x)*4+3]=Math.round(177*Math.max(0,1-d*d)**3)
 }
 const shade=new T.DataTexture(pixels,n,n)
 shade.magFilter=shade.minFilter=T.LinearFilter
 shade.needsUpdate=true
 const shadows=pool(new T.PlaneGeometry().rotateX(-Math.PI/2),new T.MeshBasicMaterial({
    map:shade,transparent:true,depthWrite:false,opacity:.64
 }),110)
 const add=(o,x,y,z,w,h,d,tint,rx=0,ry=0)=>{
   dummy.position.set(x,y,-z)
   dummy.scale.set(w,h,d)
   dummy.rotation.set(rx,ry,0,'YXZ')
   dummy.updateMatrix()
   o.setMatrixAt(o.count,dummy.matrix)
   if(tint)o.setColorAt(o.count,tint)
   o.count++
 }
 const visible=(x,y,z,r)=>{
   sphere.center.set(x,y,-z)
   sphere.radius=r
   return frustum.intersectsSphere(sphere)
 }
 let count=0
 function update(g,p,cam,units,ground,detail){
   count=0
   for(const o of allocated)o.count=0
   if(ground&&p.pitch<-.14&&p.hp||units.length){
     cam.updateMatrixWorld()
     frustum.setFromProjectionMatrix(m.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse))
     const focus=supplyAt(g,p)
     if(ground&&p.pitch<-.14&&p.hp)for(const item of g.supplies){
       const {x,z,kind,ready}=item
       const distance=(x-p.x)**2+(z-p.z)**2
       if(ready>g.t||distance>5.5**2||!visible(x,floorY,z,.52))continue
       const color=colors[kind],selected=item===focus
       const [w,h,d]=dims[kind],y=floorY+.014
       count++
       add(shadows,x,floorY,z,w*2.3,1,d*2.4)
       const r=selected?padRadius:Math.max(.225,w*.69)
       add(rings,x,y,z,r,1,r,selected?white:color)
       if(cells&&detail&&distance<13&&(kind==='ammo'||kind==='battery')){
         add(cells,x,y+h*.55,z,w/57,d/106,h/43,white,-Math.PI/2,kind==='ammo'?-.17:.31)
       }else{
         add(blocks,x,y+h*.5,z,w,h,d,dark)
         add(blocks,x,y+h*.94,z,w*1.035,h*.19,d*1.035,color)
         add(blocks,x,y+h*.98,z,w*.94,h*.16,d*.91,dark)
         add(markings,x,y+h*1.09,z,w*.63,.008,d*.13,color)
         if(kind==='health')add(markings,x,y+h*1.09,z,w*.15,.008,d*.73,color)
         if(kind==='crate')for(const s of [-1,1])
           add(markings,x+s*w*.36,y+h*.53,z,.027,h*1.14,d*1.055,color)
       }
     }
     for(const unit of units){
       const wide=unit.kind==='titan'?5.4:Math.min(2.4,unit.size*2.8)
       if(visible(unit.x,floorY,unit.z,wide))
         add(shadows,unit.x,floorY,unit.z,wide,1,wide*.71)
     }
   }
   for(const o of allocated){
     o.visible=o.count>0
     if(!o.visible)continue
     o.instanceMatrix.needsUpdate=true
     if(o.instanceColor)o.instanceColor.needsUpdate=true
   }
   root.visible=count+shadows.count>0
   return root.visible
 }
 return {update,get count(){return count}}
}
