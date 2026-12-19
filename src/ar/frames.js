import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js'
import {asset} from '../../assets.js'
import {unpack,release} from '../world/stream.js'

const trim=[0x58eeff,0xff6288,0xffad48,0x70deff,0xff573b,0xffd45e,0xbdff50]
// Stable mounting extents across both levels, independent of bevels.
const minEnd=[96,120,100,91,92,133,84]
const maxEnd=[756,654,754,825,759,570,764]
const radii=[24,21,25,19,34,21,41]

// Geometry arrives quantized, with a single baked vertex colour per corner.
// Decode object transforms once. Preserve sharp highlight edges and generate
// planar material coordinates here instead of downloading a second UV stream.
export async function decodeFrame(bytes,base,detail){
 const loader=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
 const {scene}=await loader.parseAsync(bytes,'')
 try{
  scene.updateMatrixWorld(true)
  const mesh=scene.getObjectByName((detail?'Frame':'Lite')+base)
  if(!mesh?.isMesh||!mesh.geometry.attributes.color)throw Error('Wrong camera frame')
  const geo=unpack(mesh),{position:p,normal:n}=geo.attributes
  geo.computeBoundingBox()
  if(Math.abs(geo.boundingBox.max.x-maxEnd[base])>.1)throw Error('Misaligned effect socket')
  if(detail){
   const uv=new Float32Array(p.count*2)
   for(let i=0;i<p.count;i++){
    const side=Math.abs(n.getX(i))>.68,top=Math.abs(n.getY(i))>.68
    uv[2*i]=(side?p.getZ(i):p.getX(i))/136
    uv[2*i+1]=(top?p.getZ(i):p.getY(i))/136
   }
   geo.setAttribute('uv',new T.BufferAttribute(uv,2))
  }
  return geo
 }finally{release(scene)}
}

// Hold at most the two active loadout templates at each level. All GPU
// meshes are independently owned by the hand cache and use its eviction path.
export function frameBank(ready,request=fetch){
 const cache=new Map(),abort=new AbortController()
 function get(base,detail){
  if(abort.signal.aborted||!Number.isInteger(base)||base<0||base>=7)return
  const key=(detail?'camera-frame-':'camera-lite-')+base
  if(cache.has(key))return cache.get(key).result
  const entry={}
  cache.set(key,entry)
  if(cache.size>4){
    const oldest=cache.keys().next().value
    cache.get(oldest).result?.dispose()
    cache.delete(oldest)
  }
  request(asset(key,'glb'),{signal:abort.signal}).then(response=>{
   if(!response.ok)throw Error('Frame unavailable')
   return response.arrayBuffer()
  }).then(bytes=>decodeFrame(bytes,base,detail)).then(geo=>{
   if(abort.signal.aborted||cache.get(key)!==entry){geo.dispose();return}
   entry.result=geo;ready(base,detail)
  }).catch(()=>{
   // An offline cache from a previous build can still use its procedural mesh.
   entry.failed=true
  })
 }
 return {get,dispose(){
   abort.abort()
   for(const entry of cache.values())entry.result?.dispose()
   cache.clear()
 }}
}

function finish(geo,gun,aurora){
 const {color:colors}=geo.attributes
 const paint=aurora?new T.Color(0x306779):new T.Color().setHSL((gun.h||0)/360,.71,.39)
 const neon=aurora?new T.Color(0x94ffed):new T.Color().setHSL((gun.accent||0)/360,.92,.56)
 const recolor=aurora||gun.skin&&gun.tier
 for(let j=0;j<colors.count;j++){
  const r=colors.getX(j),g=colors.getY(j),b=colors.getZ(j)
  const v=Math.max(r,g,b),chroma=v-Math.min(r,g,b)
  if(!gun.tier&&!aurora){
   const neutral=.25*r+.62*g+.13*b
   colors.setXYZ(j,neutral,neutral,neutral)
  }else if(recolor&&chroma>.14*v&&v>.047){
   const lamp=chroma>v*.53
   const col=lamp?neon:paint
   const factor=v*(lamp?1.23:.96)
   colors.setXYZ(j,Math.min(1,col.r*factor+r*.17),Math.min(1,col.g*factor+g*.17),Math.min(1,col.b*factor+b*.17))
  }
 }
 // Normalized bytes carry the finish without inflating the runtime vertex stride.
 const data=Uint8Array.from(colors.array,c=>Math.round(c*255))
 geo.setAttribute('color',new T.Uint8BufferAttribute(data,3,true))
}

export function cameraFrame(source,gun,mods,detail,aurora,map){
 const model=new T.Group(),geo=source.clone(),i=gun.base
 finish(geo,gun,aurora)
 const material=detail?new T.MeshStandardMaterial({
   vertexColors:true,metalness:.69,roughness:.51,map:map||null
 }):new T.MeshPhongMaterial({vertexColors:true,shininess:36,specular:0x343c42})
 const shell=new T.Mesh(geo,material)
 shell.name='Baked chassis'
 shell.castShadow=shell.receiveShadow=true
 model.add(shell)
 const metal=new T.Color(0x303840)
 const tint=new T.Color(aurora?0x94ffed:trim[i])
 const start=minEnd[i],end=maxEnd[i],r=radii[i]
 let tip=end,rims=[[2,r],[17,r*1.02]]
 const effect=(geometry,color,x,y,z,glow=false)=>{
   const mat=glow?new T.MeshBasicMaterial({color}):new T.MeshPhongMaterial({color,shininess:61})
   const part=new T.Mesh(geometry,mat)
   part.position.set(x,y,z)
   model.add(part)
 }
 if(mods.silencer){
   const shape=new T.LatheGeometry([
    [r*.92,-11],[r+4,-8],[r+4,4],[r+2,6],[r+2,12],[r+4,14],[r+4,90],
    [r+3,92],[r+3,99],[r+4,100],[r+4,105],[r,111],[r*.61,111],[r*.52,97]
   ].map(point=>new T.Vector2(...point)),detail?20:10).rotateZ(-Math.PI/2)
   effect(shape,metal,end,-96,0)
   effect(new T.CylinderGeometry(r+3.2,r+3.2,4,16).rotateZ(-Math.PI/2),tint,end+95,-96,0,true)
   tip+=111;rims=[[1,r],[7,r+4]]
 }
 if(mods.laser){
   effect(new T.BoxGeometry(72,22,25),metal,end-185,-104,-49)
   effect(new T.BoxGeometry(51,5,2),tint,end-183,-102,-62,true)
 }
 const center=new T.Vector3((start+tip)*.5,-144,0)
 for(const part of model.children)part.position.sub(center)
 model.userData={baked:true,width:tip-start,height:221,center,tip:new T.Vector3(tip,-96,0).sub(center),rims}
 return model
}
