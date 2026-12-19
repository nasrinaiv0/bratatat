import {cullStatic} from './strips.js'
import {decodeBytes} from '../../assets.js'
import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'

// Retain a small pool of compressed bytes, never retained decoded scenes.
// Each district owns and releases its own live GPU memory.
const bytes=new Map(),size=13
const decoder=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
const worldBytes=async path=>{
 const data=window.brWorld?.[path]
 if(data)return decodeBytes(data).buffer
 const res=await fetch('/world/'+path)
 if(!res.ok)throw Error(path+' unavailable ('+res.status+')')
 return res.arrayBuffer()
}
function request(path){
 if(!bytes.has(path)){
  if(bytes.size>=size)bytes.delete(bytes.keys().next().value)
  bytes.set(path,worldBytes(path).catch(err=>{bytes.delete(path);throw err}))
 }
 return bytes.get(path)
}
export async function glb(path){
 const data=await request(path)
 return (await decoder.parseAsync(data.slice(0),'')).scene
}
export function release(root){
 const gpu=new Set()
 root.traverse(n=>{
  if(n.geometry)gpu.add(n.geometry)
  if(n.isSkinnedMesh&&n.skeleton)gpu.add(n.skeleton)
  if(n.isInstancedMesh)gpu.add(n)
  if(n.isLight&&n.shadow)gpu.add(n.shadow)
  if(!n.material)return
  for(const mat of Array.isArray(n.material)?n.material:[n.material]){
   if(gpu.has(mat))continue
   gpu.add(mat)
   for(const val of Object.values(mat))if(val?.isTexture&&!val.userData.managedByDistrict)gpu.add(val)
  }
 })
 for(const part of gpu)part.dispose()
}
// Expand only the mesh attributes needed by this slice before applying world
// transforms. Applying a matrix directly to a quantized attribute clamps it.
export function unpack(mesh){
 const o=new T.BufferGeometry(),g=mesh.geometry
 for(const key of ['position','normal','color','uv']){
   const src=g.getAttribute(key)
   if(!src)continue
   const stride=key==='uv'?2:3
   const data=new Float32Array(src.count*stride)
   for(let i=0;i<src.count;i++){
     data[i*stride]=src.getX(i);data[i*stride+1]=src.getY(i)
     if(stride===3)data[i*3+2]=src.getZ(i)
   }
   o.setAttribute(key,new T.BufferAttribute(data,stride))
 }
 if(g.index)o.setIndex(g.index.clone())
 o.applyMatrix4(mesh.matrixWorld)
 return o
}

function compact(group,layer){
 group.updateMatrixWorld(true)
 const sets=new Map(),result=new T.Group()
 result.name=layer
 group.traverse(n=>{
  if(!n.isMesh)return
  const g=unpack(n)
  const m=n.material
  const key=m.name+':'+Object.keys(g.attributes).join('_')
  // Keep interiors and high-detail facade sections independently cullable.
  const bucket=['interiors','facade'].includes(layer)?key+':'+n.parent.name:key
  if(!sets.has(bucket))sets.set(bucket,{m,parts:[]})
  sets.get(bucket).parts.push(g)
  n.geometry.dispose()
 })
 for(const {m,parts} of sets.values()){
  const mesh=new T.Mesh(mergeGeometries(parts,false),m)
  mesh.name=layer+' '+m.name
  mesh.geometry.computeBoundingSphere()
  mesh.geometry.computeBoundingBox()
  for(const g of parts)g.dispose()
  result.add(mesh)
 }
 return result
}
export function zoneStream(city,root,quality,decorate){
 let closed=false, failed
 const layers=new Map(),waiting=new Set(),problems=new Map()
 const load=async name=>{
  if(closed||waiting.has(name)||layers.has(name)||problems.has(name))return
  waiting.add(name)
  try{
    const original=await glb(city.city+'/'+name+'.glb')
    if(closed){release(original);return}
    const layer=compact(original,name)
    for(const obj of layer.children){
      decorate(obj,name)
      cullStatic(obj)
    }
    layers.set(name,layer)
    root.add(layer)
  }catch(error){
    if(!closed){
      console.error('Unable to load district geometry',name,error)
      failed=error;problems.set(name,true)
    }
  }finally{waiting.delete(name)}
 }
 let ready=false
 Promise.all(['streets','shops','blocks','plaza'].map(load)).then(()=>{
   if(closed)return
   ready=true
   load('skyline')
   if(!quality.economical)load('facade')
 })
 let tick=-1000
 return {
  get status(){return failed?'error':ready?'ready':'loading'},
  get layers(){return layers.size},
  get idle(){return waiting.size===0},
  update(camera,t){
   if(t-tick<240&&t>=tick)return
   tick=t
   const d2=city.urban.shops.reduce((d,s)=>Math.min(d,(camera.x-s.at[0])**2+(camera.z+s.at[1])**2),Infinity)
   if(d2<42**2||camera.y>10)load('interiors')
   if(!quality.economical&&ready)load('facade')
   const range=quality.economical?27:47
   for(const name of ['facade','interiors']){
    const part=layers.get(name)
    if(!part)continue
    part.visible=name!=='facade'||!quality.economical
    if(part.visible)for(const mesh of part.children)
      mesh.visible=mesh.geometry.boundingBox.distanceToPoint(camera)<(name==='interiors'?range:range*1.58)
   }
   if(d2>68**2&&layers.has('interiors')){
    const part=layers.get('interiors')
    root.remove(part);release(part);layers.delete('interiors')
   }
  },
  dispose(){closed=true;layers.clear()}
 }
}
