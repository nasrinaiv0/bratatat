import * as T from 'three'
import {instance,prototypes,halos} from '../world/kit.js'
import {mapOf} from '../../districts.js'

// Original procedural soot and impact decals, shared between panels. Alpha
// texture is generated once and batched rather than baked into all facades.
function fissures(){
 const canvas=document.createElement('canvas')
 canvas.width=canvas.height=256
 const c=canvas.getContext('2d')
 let a=169
 const sample=()=>((a=Math.imul(a,16807)>>>0)/4294967296)
 const halo=c.createRadialGradient(128,128,12,128,128,116)
 halo.addColorStop(0,'rgba(12,15,18,.98)');halo.addColorStop(1,'rgba(30,34,39,0)')
 c.fillStyle=halo;c.fillRect(0,0,256,256)
 for(let i=0;i<16;i++){
  const angle=sample()*Math.PI*2
  c.beginPath();c.moveTo(128,128)
  for(let d=8;d<117;d+=7+sample()*16){
   c.lineTo(128+d*Math.cos(angle)+sample()*17-8,128+d*Math.sin(angle)+sample()*17-8)
  }
  c.strokeStyle='#151920';c.lineWidth=.83+sample()*2.6;c.stroke()
 }
 c.fillStyle='#172127be'
 for(let i=0;i<275;i++){
   const r=sample()**2*98,a=sample()*Math.PI*2,s=sample()*4
   c.fillRect(128+Math.cos(a)*r,128+Math.sin(a)*r,s,s)
 }
 const tex=new T.CanvasTexture(canvas)
 tex.colorSpace=T.SRGBColorSpace
 return tex
}

function build(zone,root){
 const group=new T.Group()
 root.add(group)
 const cracks=new T.InstancedMesh(new T.PlaneGeometry(),new T.MeshBasicMaterial({map:fissures(),transparent:true,depthWrite:false}),36)
 const rotor=new T.Object3D()
 cracks.count=0
 const mark=(x,y,z,a,w,d,vertical=false)=>{
  rotor.position.set(x,y,-z);rotor.rotation.set(vertical?0:-Math.PI/2,vertical?a:0,vertical?0:a,'YXZ')
  rotor.scale.set(w,d,1);rotor.updateMatrix()
  cracks.setMatrixAt(cracks.count++,rotor.matrix)
 }
 for(let i=0;i<9;i++)mark(3.9*Math.cos(i*33),.041,4.4*i-16,i*7,3+i%3,2+i%4)
 for(const shop of zone.urban.shops){
   const [x,z]=shop.at,c=Math.cos(shop.angle),s=Math.sin(shop.angle)
   for(const dx of [-5.31,-3.52,5.78]){
     mark(x+c*dx+6.118*s,1.662,z+dx*s-6.118*c,shop.angle,1.68,1.65,true)
   }
 }
 group.add(cracks)
 const haze=new T.InstancedMesh(new T.PlaneGeometry(),new T.ShaderMaterial({
  transparent:true,depthWrite:false,
  vertexShader:`varying vec2 at; varying vec3 tint;
   void main(){
    at=uv*2.-1.;tint=instanceColor;
    vec4 p=modelViewMatrix*instanceMatrix*vec4(0.,0.,0.,1.);
    p.xy+=position.xy*vec2(instanceMatrix[0].x,instanceMatrix[1].y);
    gl_Position=projectionMatrix*p;
   }`,
  fragmentShader:`varying vec2 at;varying vec3 tint;
   void main(){
    float n=1.-smoothstep(.16,1.,length(at));
    n*=.7+.22*sin(at.x*7.+2.*cos(at.y*8.))+.11*sin(at.y*19.+at.x*14.);
    gl_FragColor=vec4(tint,n*.79);
    #include <colorspace_fragment>
   }`
 }),100)
 haze.setColorAt(0,new T.Color())
 haze.frustumCulled=false;group.add(haze)
 const flashes=new T.InstancedMesh(new T.SphereGeometry(1,8,4),new T.MeshBasicMaterial(),18)
 flashes.frustumCulled=false;flashes.count=haze.count=0
 group.add(flashes)
 const pools=halos(group,32)
 const stock={}
 const steel=new T.MeshPhongMaterial({vertexColors:true,shininess:13})
 const color=new T.Color()
 let closed=false,landscape=null,hot=[]
 prototypes('incident').then(library=>{
   if(closed){for(const part of Object.values(library))part.dispose();return}
   for(const [kind,geo] of Object.entries(library)){
     const mesh=new T.InstancedMesh(geo,steel,22)
     mesh.castShadow=mesh.receiveShadow=true
     mesh.count=0;stock[kind]=mesh
     group.add(mesh)
   }
   landscape=null
 }).catch(err=>console.error('Unable to stream mission props',err))
 return {
  group,
  update(g,detail,lighting,motion){
    const current=mapOf(g),phase=g.flow.stage
    const rough=phase==='destroyed'||phase==='recovery'
    if(landscape!==current){
      landscape=current;cracks.visible=rough;hot=[]
      for(const mesh of Object.values(stock))mesh.count=0
      for(const item of current.objects||[]){
        const fallen=g.flow.broken&(1<<item.id)
        const {kind,x,z,angle}=item
        const mesh=stock[fallen?'rubble':kind]
        if(!mesh)continue
        const y=kind==='beacon'||Math.abs(z)>zone.urban.widths[1]/2&&Math.abs(x)>zone.urban.widths[0]/2?.146:.04
        instance(mesh,mesh.count++,x,y,z,angle)
        if(!fallen&&(kind==='beacon'||kind==='wreck'))hot.push(item)
      }
      for(const mesh of Object.values(stock)){
        mesh.instanceMatrix.needsUpdate=true
        mesh.computeBoundingSphere()
      }
      lighting.dirty()
    }
    const t=motion?g.t/1000:0
    pools.clear();flashes.count=haze.count=0
    for(const item of hot){
     const {x,z,kind}=item
     if(kind==='beacon'){
       const on=Math.sin(t*7.2+item.id)>-.23
       const tint=on?0xffb42d:0x882207
       instance(flashes,flashes.count,x,1.78,z,0,.16,.143,.16)
       flashes.setColorAt(flashes.count++,color.set(tint))
       if(on)pools.draw(x,.203,z,0,3.7,3.7,tint)
     }else if(phase==='destroyed'){
       const strength=.52+.15*Math.sin(t*11)+.17*Math.sin(t*22.3)
       const nx=x-(x<0?-1:1)
       pools.draw(nx,.065,z,0,6,6,0xf86b23)
       const count=detail>1?23:10
       for(let j=0;j<count;j++){
         const u=(t*.214+j/count)%1
         const dx=Math.sin(t*1.4+j)*.23, size=.82+u*3.76
         instance(haze,haze.count,nx+dx+u*u*3,1+u*5.7,z+Math.sin(j*63)*.41,0,size,size,1)
         haze.setColorAt(haze.count++,u<.16?color.setRGB(1.36,strength*(1-u*4),.031):color.setScalar(.042+u*.065))
       }
     }
    }
    if(rough){
     for(const v of g.flow.cars){
       if(!v.damaged||haze.count>88||phase==='recovery')continue
       for(let i=0;i<8;i++){
         const f=(t*.41+i/8)%1
         instance(haze,haze.count,v.x+f*f*2,1+4*f,v.z,0,1+f*2.1,1+f*2.25,1)
         haze.setColorAt(haze.count++,color.setScalar(.054+f*.041))
       }
     }
    }
    for(const mesh of [haze,flashes])if(mesh.count){mesh.instanceMatrix.needsUpdate=true;mesh.instanceColor.needsUpdate=true}
    pools.finish()
  },
  close(){closed=true;steel.dispose()}
 }
}
export function incidents(city,root,quality,lighting,motion){
 let resources
 return {
  update(g){
   const active=g.flow&&g.flow.stage!=='normal'
   if(active&&!resources)resources=build(city,root)
   if(!resources)return
   resources.group.visible=!!active
   if(active)resources.update(g,quality.current.detail,lighting,motion)
  },
  dispose(){resources?.close()}
 }
}
