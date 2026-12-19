import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js'
import {asset} from '../../assets.js'
import {unpack,release} from '../world/stream.js'

// Templates are CPU-only. Each live kit owns its own GPU resources and can
// be evicted independently when the thermal tier or equipped model changes.
let templates,loading
export async function decodeKit(bytes){
 const loader=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
 const {scene}=await loader.parseAsync(bytes,'')
 scene.updateMatrixWorld(true)
 const result={}
 for(const [name,offset] of [['Halo',46],['Cell',-54]]){
   const mesh=scene.getObjectByName(name)
   const geo=unpack(mesh).translate(offset,0,0)
   const {position:q,normal:n}=geo.attributes,uv=new Float32Array(q.count*2)
   for(let i=0;i<q.count;i++){
     uv[2*i]=(Math.abs(n.getX(i))>.68?q.getZ(i):q.getX(i))/71
     uv[2*i+1]=(Math.abs(n.getY(i))>.68?q.getZ(i):q.getY(i))/71
   }
   geo.setAttribute('uv',new T.BufferAttribute(uv,2))
   result[name]=geo
 }
 release(scene)
 return result
}
export const kitTemplate=()=>templates
export function prepareKit(){
 if(!loading)loading=fetch(asset('camera-kit','glb')).then(response=>{
   if(!response.ok)throw Error('Camera kit unavailable')
   return response.arrayBuffer()
 }).then(decodeKit).then(data=>templates=data).catch(()=>{loading=null})
 return loading
}
const clamp=v=>Math.max(0,Math.min(v,1))
const arc=k=>k>0&&k<1?Math.sin(Math.PI*k):0
function ease(t,a,b){
 const k=clamp((t-a)/(b-a))
 return k*k*(3-2*k)
}
// One authoritative reload timer drives all keyframes so reconnect, swap
// and cancellation cannot leave a floating cartridge in front of the phone.
export function reloadPose(progress,base,motion=true){
 const k=motion?clamp(progress):0
 const grab=ease(k,.02,.21)-ease(k,.79,.99)
 const drop=ease(k,.2,.43)-ease(k,.58,.83)
 const replace=ease(k,.41,.6)
 const snap=arc(ease(k,.79,.94))
 const family=[1,.74,.93,1.14,1.2,.62,1.32][base]??1
 return {grab,drop,replace,snap,family,
   spin:arc(k)*family,charging:k>0&&k<1}
}

// A lower-cost emitter and open visor remain readable while the GLB decodes
// or when an offline device has only the core executable cached.
function visorFallback(){
 const outer=new T.Shape(),inner=new T.Path()
 outer.moveTo(-46,-35);outer.lineTo(46,-35);outer.lineTo(46,35);outer.lineTo(-46,35);outer.closePath()
 inner.moveTo(-39,-29);inner.lineTo(-39,29);inner.lineTo(39,29);inner.lineTo(39,-29);inner.closePath()
 outer.holes.push(inner)
 return new T.ExtrudeGeometry(outer,{depth:9,bevelEnabled:false})
}
function component(geo,name,detail,aurora){
 const geometry=geo?geo.clone():name==='Halo'?visorFallback():new T.BoxGeometry(51,104,30)
 const options={vertexColors:!!geo,color:geo?0xffffff:0x334756}
 if(aurora&&geo){
   const c=geometry.getAttribute('color')
   for(let i=0;i<c.count;i++){
     const r=c.getX(i),g=c.getY(i),b=c.getZ(i)
     if(r>g*1.9)c.setXYZ(i,g*.37,r*.92,r)
     else if(g>r*2)c.setXYZ(i,.5*b,.22*b,b)
   }
 }
 const material=detail?new T.MeshStandardMaterial({...options,roughness:.39,metalness:.59}):
   new T.MeshPhongMaterial({...options,specular:0x4b5061,shininess:52})
 const mesh=new T.Mesh(geometry,material)
 mesh.name=name;mesh.castShadow=mesh.receiveShadow=true
 return mesh
}
const pivot=new T.Vector3(),scratch=new T.Vector3()

// The axis of the virtual pulse stays fixed to the reticle. Align the
// centre of the open glass rather than the case's bounding-box centre.
export function alignVisor(model,socket,ads,origin,fps,width,height){
 if(!ads)return
 pivot.copy(socket).applyMatrix4(model.matrixWorld)
 model.position.x-=pivot.x*ads
 model.position.y-=pivot.y*ads
 model.updateMatrixWorld()
 origin.exit.copy(model.userData.tip).applyMatrix4(model.matrixWorld)
 scratch.copy(origin.exit).project(fps)
 origin.x=(scratch.x+1)*width*.5
 origin.y=(1-scratch.y)*height*.5
}
export function mount(model,gun,mods,detail,aurora,source=templates){
 const {center}=model.userData
 const lens=component(source?.Halo,'Halo',detail,aurora)
 const cell=component(source?.Cell,'Cell',detail,aurora)
 const socket=new T.Vector3(290,13,0).sub(center)
 lens.rotation.y=-Math.PI/2
 lens.position.copy(socket)
 const glass=new T.Mesh(new T.PlaneGeometry(75,57),new T.MeshBasicMaterial({
   color:aurora?0x9bd4ff:0x48dded,transparent:true,opacity:.09,depthWrite:false
 }))
 glass.name='Polarized glass'
 lens.add(glass)
 model.add(lens,cell)
 const boost=mods.scope||gun.base===3?1.19:1
 const mini=gun.base===5
 const anchor=new T.Vector3(mini?187:gun.base>=4?258:327,mini?-220:-185,0).sub(center)
 // Deliberately keep the rear window empty. No copied optics or image
 // magnifier pass. The local camera layer supplies the optical zoom.
 function animate(ads,cycle,light){
   lens.scale.setScalar(boost*(1+.24*ads))
   glass.material.opacity=(.046+.038*(light?.brightness??1))*(1-.53*ads)
   cell.scale.setScalar(mini?.8:1.18)
   cell.position.copy(anchor)
   cell.position.y+=cycle.snap*9-cycle.drop*85*cycle.family
   cell.position.z-=cycle.drop*(194+42*cycle.family)
   cell.position.x-=cycle.drop*(70+60*cycle.replace)
   cell.rotation.set(.08*cycle.grab,-1.57+cycle.drop*.36,-cycle.drop*.47,'YXZ')
   // The spent cell leaves the hand below the viewport before replacement.
   cell.position.y-=arc(cycle.replace)*231
 }
 return {lens,cell,socket,loaded:!!source,animate}
}
