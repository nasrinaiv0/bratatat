import * as T from 'three'
import {glb,release} from '../world/stream.js'

const loader=new T.TextureLoader()
function sample(path){
 const embedded=window.brWorld?.[path]
 return loader.loadAsync(embedded?'data:image/webp;base64,'+embedded:'/world/'+path).then(texture=>{
   texture.colorSpace=T.SRGBColorSpace
   texture.wrapS=T.RepeatWrapping
   texture.name=path
   return texture
 })
}

// The two prefiltered lighting probes are the only panoramas. They are
// sampled along reflected rays on geometry, never shown behind gameplay.
export function radiance(city,quality){
 const uniforms={districtDay:{value:null},districtNight:{value:null},probeMix:{value:0}}
 const resources=new Set()
 const faces=new Set()
 let closed=false,palette,started=false,delta=0
 function plaster(mat){
   if(quality.texture===false||!mat.isMeshStandardMaterial||mat.name!=='Stone')return
   if(!palette){
     faces.add(mat)
     mat.addEventListener('dispose',()=>faces.delete(mat))
     return
   }
   for(const channel of ['map','normalMap','roughnessMap','metalnessMap','aoMap']){
     const source=palette[channel]
     if(!source)continue
     resources.add(source)
     source.userData.managedByDistrict=true
     source.anisotropy=quality.current.detail>3?4:2
     mat[channel]=source
   }
   mat.normalScale.setScalar(.5)
   mat.roughness=1;mat.metalness=.14;mat.aoMapIntensity=.46
   mat.needsUpdate=true
 }
 function start(){
   if(started||closed||quality.economical)return
   started=true
   if(quality.texture!==false)glb('shared/surfaces.glb').then(group=>{
     if(closed){release(group);return}
     group.traverse(n=>{if(n.isMesh){palette=n.material;n.geometry.dispose()}})
     if(!palette)return
     for(const m of faces)plaster(m)
     faces.clear()
   }).catch(e=>console.warn('Using vertex tint',e.message))
   if(quality.reflections===false)return
   for(const key of ['day','night']){
    sample(city.city+'/'+key+'.webp').then(tex=>{
     if(closed){tex.dispose();return}
     resources.add(tex)
     uniforms[key==='day'?'districtDay':'districtNight'].value=tex
    }).catch(e=>console.warn('Using sky reflections',key))
   }
 }
 function update(t){
   start()
   const dt=delta?Math.min(.25,(t-delta)*.001):0
   delta=t
   if(uniforms.districtDay.value&&uniforms.districtNight.value){
     const f=quality.economical?0:1
     uniforms.probeMix.value=T.MathUtils.damp(uniforms.probeMix.value,f,6,dt)
   }
 }
 return {uniforms,plaster,update,
   get ready(){return !!(uniforms.districtDay.value&&uniforms.districtNight.value)},
   dispose(){
    closed=true
    for(const img of resources)img.dispose()
    if(palette){
      for(const value of Object.values(palette))if(value?.isTexture&&!resources.has(value))value.dispose()
      palette.dispose()
    }
    faces.clear();resources.clear()
   }}
}

export const environmentGLSL=`
  // Local box projection keeps reflected building edges from sticking
  // to the camera while walking along a shop window.
  if(probeMix>.001){
    vec3 eye=vec3(0.,.71,-.05);
    vec3 room=vec3(44.,48.,44.);
    vec3 local=clamp(zonePosition-eye,-room*.93,room*.93);
    vec3 lengths=(room-sign(r)*local)/max(abs(r),vec3(.0005));
    vec3 ray=normalize(local+r*min(lengths.x,min(lengths.y,lengths.z)));
    vec2 uv=vec2(.5+atan(ray.x,-ray.z)*.159154943,.5+asin(clamp(ray.y,-1.,1.))*.31830989);
    vec3 ref=mix(texture2D(districtDay,uv).rgb,texture2D(districtNight,uv).rgb,nightAmount);
    world=mix(world,ref*(1.21+nightAmount*.93),probeMix*.79);
  }
`
