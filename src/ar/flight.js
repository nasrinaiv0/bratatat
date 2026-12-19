import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js'
import {asset} from '../../assets.js'
import {unpack,release} from '../world/stream.js'
import {motor} from './wing.js'
import {droneBay} from '../../rules.js'

// Only virtual units already selected by the match simulation enter these
// buffers. No path from the camera, location readings or plane detector.
const roles=droneBay.map(r=>new T.Color(r.color))
const colors={swift:0xff404b,scout:0xff822b,armor:0x5adeed,medic:0x4aff86,boss:0xff59a8,wing:0xff523e}
const tones=Object.fromEntries(Object.entries(colors).map(([k,v])=>[k,new T.Color(v)]))
const capacity=48
let cached
export async function decodeFlight(bytes){
 const loader=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
 const {scene}=await loader.parseAsync(bytes,'')
 try{
   scene.updateMatrixWorld(true)
   return Object.fromEntries(['Wisp','WispLite','Rotor','RotorLite'].map(name=>{
     const geo=unpack(scene.getObjectByName(name))
     const c=geo.getAttribute('color')
     geo.setAttribute('color',new T.Uint8BufferAttribute(Uint8Array.from(c.array,x=>Math.round(255*x)),3,true))
     return [name,geo]
   }))
 }finally{release(scene)}
}

export function prepareFlight(){
 if(!cached)cached=fetch(asset('camera-drone','glb')).then(response=>{
   if(!response.ok)throw Error('Drone kit unavailable')
   return response.arrayBuffer()
 }).then(decodeFlight).catch(()=>{cached=null})
 return cached
}

// The cyan emitter faces authored in Blender are the only zones tinted by
// instance colour. Alloy and ceramic retain the baked contact darkening.
function hull(detail){
 const material=detail?
   new T.MeshStandardMaterial({vertexColors:true,roughness:.42,metalness:.53}):
   new T.MeshPhongMaterial({vertexColors:true,shininess:33,specular:0x4f575e})
 material.customProgramCacheKey=()=>'wisp-v1'
 material.onBeforeCompile=shader=>{
   shader.vertexShader='varying float vPulse;\n'+shader.vertexShader.replace('#include <color_vertex>',`
     #include <color_vertex>
     vPulse=step(color.r*4.+.025,color.g)*step(color.r*4.+.025,color.b);
     vColor.rgb=mix(color.rgb,instanceColor*max(color.b,.24),vPulse);
   `)
   shader.fragmentShader='varying float vPulse;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
     outgoingLight+=vPulse*vColor.rgb*1.45;
     #include <opaque_fragment>
   `)
 }
 return material
}

// A single transparent pass averages short arcs swept by the blade tips.
// The solid pitched blades and the stationary guards still write depth.
function shutter(){
 return new T.ShaderMaterial({
   transparent:true,depthWrite:false,side:T.DoubleSide,forceSinglePass:true,
   vertexShader:`
     varying vec2 rotor;
     varying float power;
     void main(){
       rotor=position.xz;
       power=instanceColor.r;
       gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);
     }`,
   fragmentShader:`
     varying vec2 rotor;
     varying float power;
     void main(){
       float r=length(rotor);
       float sweep=7.*atan(rotor.y,rotor.x)+r*.19;
       float reflection=.55+.45*sin(sweep);
       float mask=smoothstep(4.,6.,r)*(1.-smoothstep(16.6,17.7,r));
       vec3 tint=mix(vec3(.05,.085,.105),vec3(.45,.55,.58),reflection*.79);
       gl_FragColor=vec4(tint,mask*power*(.19+.18*reflection));
       #include <colorspace_fragment>
     }`})
}

export function flightLayer(scene,source){
 const root=new T.Group(),buffers=[]
 scene.add(root)
 const pool=(geo,material,n=capacity)=>{
   const obj=new T.InstancedMesh(geo.clone(),material,n)
   obj.instanceMatrix.setUsage(T.DynamicDrawUsage)
   obj.count=0;obj.visible=false;obj.frustumCulled=false
   root.add(obj);buffers.push(obj)
   return obj
 }
 const body=pool(source.Wisp,hull(true)),far=pool(source.WispLite,hull(false))
 const steel=new T.MeshPhongMaterial({vertexColors:true,shininess:30})
 const blades=pool(source.Rotor,steel,capacity*2),distant=pool(source.RotorLite,steel,capacity*2)
 const ring=new T.RingGeometry(3.9,17.7,32).rotateX(-Math.PI*.5).translate(0,.71,0)
 const blur=pool(ring,shutter(),capacity*2)
 ring.dispose()
 const state={},opacity=new T.Color()
 for(const target of [body,far,blur]){
   target.setColorAt(0,tones.scout)
   target.instanceColor.setUsage(T.DynamicDrawUsage)
 }
 const proxy=new T.Object3D(),blade=new T.Matrix4(),m=new T.Matrix4(),frustum=new T.Frustum(),bounds=new T.Sphere()
 function update(units,cam,t,motion,detailed){
   for(const obj of buffers)obj.count=0
   if(units.length){
    cam.updateMatrixWorld()
    frustum.setFromProjectionMatrix(m.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse))
    for(const u of units){
      if(u.kind==='pilot'||u.kind==='titan')continue
      proxy.position.set(u.x,u.y,-u.z)
      bounds.center.copy(proxy.position);bounds.radius=u.size*1.18
      if(!frustum.intersectsSphere(bounds))continue
      const distance=cam.position.distanceTo(proxy.position)
      const target=detailed&&distance<u.size*17*cam.projectionMatrix.elements[5]?body:far
      if(target.count>=capacity)continue
      proxy.scale.setScalar(u.size/77)
      const phase=t*.002+u.id*.77
      if(Number.isFinite(u.heading)){
        // World-space direction shared with the server, including bank.
        proxy.rotation.set(-u.tilt,Math.PI-u.heading,u.bank||0,'YXZ')
      }else{
        proxy.lookAt(cam.position)
        proxy.rotateX(.39+(motion?.04*Math.sin(phase):0))
        if(motion){
          const evade=u.evade?Math.sin(Math.min(1,Math.max(0,(t-u.evade)/770))*Math.PI*2):0
          proxy.rotateZ(.084*Math.sin(phase)+.39*evade)
          proxy.rotateY(.17*Math.cos(phase*.65))
        }
      }
      proxy.updateMatrix()
      target.setMatrixAt(target.count,proxy.matrix)
      target.setColorAt(target.count++,u.ally?roles[u.tier]||roles[0]:tones[u.kind]||tones.scout)
      const fans=target===body?blades:distant
      if(motion)motor(u,t,state)
      for(let side=-1;side<=1;side+=2){
        blade.makeRotationY((motion?state.phase:0)*side+u.id*1.76)
        blade.setPosition(side*54,11.3,-3)
        blade.premultiply(proxy.matrix)
        fans.setMatrixAt(fans.count++,blade)
        if(motion&&target===body&&state.power>.24){
          blur.setMatrixAt(blur.count,blade)
          blur.setColorAt(blur.count++,opacity.setScalar(state.power))
        }
      }
    }
   }
   for(const obj of buffers){
      obj.visible=obj.count>0
      if(!obj.visible)continue
      obj.instanceMatrix.needsUpdate=true
      if(obj.instanceColor)obj.instanceColor.needsUpdate=true
   }
   root.visible=blades.count+distant.count>0
 }
 return {update,get count(){return body.count+far.count}}
}
