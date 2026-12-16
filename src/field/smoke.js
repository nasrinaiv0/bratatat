import * as T from 'three'
import {asset} from '../../assets.js'

// One depth-tested batch for weather-driven distant smoke and local impacts.
// Each plane is expanded in the active camera's view space, including mirrors.
export function battlefieldSmoke(scene){
 const capacity=56
 const centers=new T.InstancedBufferAttribute(new Float32Array(capacity*4),4)
 const layers=new T.InstancedBufferAttribute(new Float32Array(capacity*4),4)
 centers.setUsage(T.DynamicDrawUsage);layers.setUsage(T.DynamicDrawUsage)
 const geometry=new T.InstancedBufferGeometry()
 const plane=new T.PlaneGeometry()
 geometry.setIndex(plane.index)
 geometry.setAttribute('position',plane.attributes.position)
 geometry.setAttribute('billow',centers)
 geometry.setAttribute('layer',layers)
 const mist=new T.TextureLoader().load(asset('field-mist'))
 const color=new T.Color()
 const material=new T.ShaderMaterial({
   transparent:true,depthWrite:false,
   uniforms:{cloud:{value:mist},tint:{value:color}},
   vertexShader:`
    attribute vec4 billow,layer;
    varying vec2 st;
    varying vec3 lighting;
    void main(){
      float c=cos(layer.x),s=sin(layer.x);
      vec4 center=modelViewMatrix*vec4(billow.xyz,1.);
      center.xy+=mat2(c,-s,s,c)*position.xy*billow.w;
      gl_Position=projectionMatrix*center;
      st=position.xy+.5;
      lighting=vec3(layer.y*smoothstep(.8,4.,-center.z),layer.zw);
    }`,
   fragmentShader:`
    uniform sampler2D cloud;
    uniform vec3 tint;
    varying vec2 st;
    varying vec3 lighting;
    void main(){
      vec3 sampleData=texture2D(cloud,st).rgb;
      vec3 albedo=tint*(lighting.y+sampleData.g*.38);
      gl_FragColor=vec4(albedo+vec3(1.,.22,.036)*lighting.z,sampleData.r*lighting.x);
      #include <colorspace_fragment>
    }`
 })
 const batch=new T.Mesh(geometry,material)
 batch.frustumCulled=false;batch.visible=false
 scene.add(batch)
 let count=0,cursor=-1,previous,next=0
 const bursts=Array.from({length:6},()=>({start:-1e6}))
 function puff(x,y,z,size,angle,alpha,shade,hot=0){
   if(count===capacity)return
   centers.setXYZW(count,x,y,z,size)
   layers.setXYZW(count++,angle,alpha,shade,hot)
 }
 function update(g,events,climate,quality,motion){
   count=0
   if(g.district!==previous){
     for(const b of bursts)b.start=-1e6
     previous=g.district
   }
   for(const e of events){
     if(e.n<=cursor)continue
     cursor=e.n
     if(e.type!=='burst'||!Number.isFinite(e.x+e.y+e.z))continue
     const b=bursts[next++%bursts.length]
     b.seed=next*.01;b.x=e.x;b.y=e.y;b.z=-e.z;b.start=g.t;b.size=e.kind==='titan'?3:e.kind==='boss'?1.6:1
   }
   if(quality.economical||!quality.current.particles||!motion){batch.visible=false;return}
   const u=climate?.u,wind=u?.wind.value??.3
   color.setHex(0xb0a89b)
   if(u)color.lerp(u.horizon.value,.4)
   if(u&&g.type!=='patrol'){
     const strength=(1-u.rainfall.value*.8)*.39
     for(let j=0;j<12;j++){
       const a=(g.t*.000059+j/12)%1
       const drift=(4+18*wind)*a
       puff(-4.2-drift+Math.sin(15*a)*1.2,1+21*a,-67,9+a*18,
         j*2.4+a*1.8,strength*Math.sin(Math.PI*a),.086+a*.33)
     }
   }
   for(const b of bursts){
     const age=(g.t-b.start)*.001
     if(age<0||age>2.4)continue
     const f=age/2.4,size=b.size
     for(let i=0;i<6;i++){
       const a=i*2.4+b.seed
       const radius=size*(.15+Math.sqrt(f)*1.4)
       puff(b.x+Math.sin(a)*radius-wind*age,b.y+age*(.56+i*.22),
         b.z+Math.cos(a)*radius,size*(1.05+f*4.6),a+age*.67,(1-f)**2*.62,
         .09+.42*f,Math.max(0,1-age*3)**2*.94)
     }
   }
   batch.visible=count>0
   geometry.instanceCount=count
   if(count){centers.needsUpdate=true;layers.needsUpdate=true}
 }
 return {update,get count(){return count},dispose(){
   scene.remove(batch);mist.dispose();geometry.dispose();material.dispose()
 }}
}
