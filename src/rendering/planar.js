import * as T from 'three'
import {Reflector} from 'three/addons/objects/Reflector.js'

// One horizontal, obliquely clipped render shared across all wet surfaces.
// Reproject the last frame between updates. No recursive texture sampling.
export function planar(scene,renderer,quality,climate){
 const uniforms={mirrorImage:{value:null},mirrorMatrix:{value:new T.Matrix4()},mirrorStrength:{value:0},mirrorY:{value:0}}
 let proxy=null,tick=-Infinity,size=0,frames=0
 const eye=new T.Vector3(),skyPlace=new T.Vector3()
 function reset(){
   if(proxy){proxy.dispose();proxy.geometry.dispose();proxy=null}
   size=0;tick=-Infinity
   uniforms.mirrorImage.value=null;uniforms.mirrorStrength.value=0
 }
 function capture(cam,t,y,objects){
   const level=quality.current.detail
   if(quality.reflections===false||level<3||!Number.isFinite(y)||cam.position.y<=y+.03){
      if(size)reset()
      return
   }
   const width=[0,0,0,384,640,960][level]
   if(width!==size){
     reset()
     size=width
     proxy=new Reflector(new T.PlaneGeometry(1,1),{textureWidth:size,textureHeight:Math.round(size*.625),multisample:0,clipBias:.00006})
     proxy.rotation.x=-Math.PI/2
     const target=proxy.getRenderTarget()
     if(!renderer.extensions.has('EXT_color_buffer_float'))target.texture.type=T.UnsignedByteType
   }
   if(t>=tick&&t-tick<[0,0,0,104,50,26][level]&&eye.distanceToSquared(cam.position)<1.6&&Math.abs(y-uniforms.mirrorY.value)<.07)return
   tick=t;eye.copy(cam.position)
   proxy.position.y=y;proxy.updateMatrixWorld()
   cam.updateMatrixWorld()
   const visible=objects.map(m=>m.visible)
   const sky=climate.sky
   skyPlace.copy(sky.position)
   sky.position.y=2*y-cam.position.y
   const shadow=renderer.shadowMap.autoUpdate
   const previous=renderer.getRenderTarget()
   try{
     for(const m of objects)m.visible=false
     uniforms.mirrorImage.value=null
     uniforms.mirrorStrength.value=0
     proxy.onBeforeRender(renderer,scene,cam)
     const rc=proxy.getReflectionCamera(cam)
     uniforms.mirrorMatrix.value.multiplyMatrices(rc.projectionMatrix,rc.matrixWorldInverse)
     uniforms.mirrorY.value=y
     frames++
   }finally{
     sky.position.copy(skyPlace)
     renderer.shadowMap.autoUpdate=shadow
     renderer.setRenderTarget(previous)
     objects.forEach((m,i)=>m.visible=visible[i])
   }
   uniforms.mirrorImage.value=proxy.getRenderTarget().texture
   uniforms.mirrorStrength.value=1
 }
 return {uniforms,capture,dispose:reset,get frames(){return frames}}
}

export const projectWater=`
uniform mat4 mirrorMatrix;
uniform sampler2D mirrorImage;
uniform float mirrorStrength,mirrorY;
vec3 planarColor(vec3 base,vec3 worldPt,vec2 distortion){
 if(mirrorStrength<.01||abs(worldPt.y-mirrorY)>.88)return base;
 vec4 c=mirrorMatrix*vec4(worldPt.x,mirrorY,worldPt.z,1.);
 if(c.w<=.01)return base;
 vec2 p=.5+.5*c.xy/c.w+distortion;
 vec2 edge=min(p,1.-p);
 float blend=smoothstep(.0,.063,min(edge.x,edge.y));
 return mix(base,texture2D(mirrorImage,clamp(p,.001,.999)).rgb,blend*mirrorStrength);
}`
