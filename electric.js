import * as T from 'three'

// A narrow camera-facing ribbon with a hot core, a softer falloff and forks.
// Attachment points live in model space so the arcs follow rotation and recoil.
export function electric(object, paths, color) {
 const geometry=new T.BufferGeometry()
 const positions=[],tangents=[],sides=[],indices=[],chains=[]
 for(const [start,finish,power=1,noise=1] of paths){
  const a=new T.Vector3(...start),b=new T.Vector3(...finish)
  const n=Math.max(7,Math.round(a.distanceTo(b)/9))
  const chain={a,b,power,noise,count:n}
  chains.push(chain,{...chain,branch:chain,count:Math.ceil(n*.44),power:power*.53})
 }
 for(const chain of chains){
   const offset=positions.length/3
   chain.offset=offset
   chain.points=Array.from({length:chain.count+1},()=>new T.Vector3())
   for(let i=0;i<=chain.count;i++){
     positions.push(0,0,0,0,0,0);tangents.push(0,0,0,0,0,0)
     const width=chain.power*(chain.branch?1-i/(chain.count+1):.7+.3*Math.sin(i*Math.PI/chain.count))
     sides.push(-1,width,1,width)
     const id=offset+i*2
     if(i)indices.push(id-2,id-1,id,id,id-1,id+1)
   }
 }
 const pos=new T.Float32BufferAttribute(positions,3).setUsage(T.DynamicDrawUsage)
 const dir=new T.Float32BufferAttribute(tangents,3).setUsage(T.DynamicDrawUsage)
 geometry.setAttribute('position',pos)
 geometry.setAttribute('across',dir)
 geometry.setAttribute('edge',new T.Float32BufferAttribute(sides,2))
 geometry.setIndex(indices)
 const mat=new T.ShaderMaterial({
   uniforms:{hue:{value:new T.Color(color)},energy:{value:1}},
   vertexShader:`attribute vec2 edge;
   attribute vec3 across;
   uniform float energy;
   varying float s;
   void main(){
     vec4 v=modelViewMatrix*vec4(position,1.);
     vec3 next=mat3(modelViewMatrix)*across;
     vec3 side=cross(normalize(v.xyz),normalize(next));
     float scale=length(modelViewMatrix[0].xyz);
     v.xyz+=side*(edge.x*edge.y*scale*(8.+energy*3.5));
     s=edge.x;
     gl_Position=projectionMatrix*v;
   }`,
   fragmentShader:`uniform vec3 hue;
   uniform float energy;
   varying float s;
   void main(){
     float core=1.-smoothstep(.0,.155,abs(s));
     float haze=pow(max(0.,1.-abs(s)),3.);
     gl_FragColor=vec4(mix(hue,vec3(1.),core),min(1.,(core+0.67*haze)*energy));
     #include <colorspace_fragment>
   }`,
   blending:T.AdditiveBlending,depthWrite:false,transparent:true,side:T.DoubleSide,forceSinglePass:true,
 })
 const mesh=new T.Mesh(geometry,mat)
 mesh.frustumCulled=false
 mesh.renderOrder=2
 object.add(mesh)
 let previous=-Infinity
 const target=new T.Vector3(),tangent=new T.Vector3()
 return (t,pulse=0,motion=true)=>{
   const energy=motion?.81+.17*Math.cos(t*.008)+pulse*.95:.83
   mat.uniforms.energy.value=energy
   if(!motion&&previous!==-Infinity||motion&&t-previous<84-pulse*47)return
   previous=t
   const random=()=>Math.random()-.5
   for(const {a,b,points,branch,offset,count,noise} of chains){
    let start=a,end=b
    if(branch){
     start=branch.points[Math.floor((.3+.4*Math.random())*branch.count)]
     end=target.copy(start).lerp(b,.49)
     end.y+=noise*(Math.random()<.5?1:-1)*(10+Math.random()*19)
     end.z+=12*random()*noise
    }
    for(let i=0;i<=count;i++){
     const f=i/count
     const amp=Math.sin(f*Math.PI)**.45*noise*(branch?9:18)*(1+pulse*.34)
     const pt=points[i].copy(start).lerp(end,f)
     pt.x+=amp*random()*.73
     pt.y+=amp*random()
     pt.z+=amp*random()
    }
    for(let i=0;i<=count;i++){
     const m=offset+i*2,pt=points[i]
     tangent.subVectors(points[Math.min(count,i+1)],points[Math.max(0,i-1)]).normalize()
     pos.setXYZ(m,pt.x,pt.y,pt.z);pos.setXYZ(m+1,pt.x,pt.y,pt.z)
     dir.setXYZ(m,tangent.x,tangent.y,tangent.z);dir.setXYZ(m+1,tangent.x,tangent.y,tangent.z)
    }
   }
   pos.needsUpdate=dir.needsUpdate=true
 }
}

export function chargeBlaster(model,gun){
 const {center,tip}=model.userData
 const end=tip.x+center.x-(gun.base===3?180:95)
 const lines=[]
 for(const side of [-1,1]){
   lines.push([[279,-94,54*side],[372,-93,54*side],.9,.63])
   lines.push([[374,-108,50*side],[Math.max(418,end),-86,53*side],.98,1.45])
   if([0,1,2,3].includes(gun.base))lines.push([[334,-149,31*side],[gun.base===3?344:375,-247,31*side],.9,.67])
 }
 lines.push([[359,-46,-17],[end,-51,20],1,1.27])
 const holder=new T.Group()
 holder.position.copy(center).multiplyScalar(-1)
 model.add(holder)
 return electric(holder,lines,plasma(gun))
}

export const plasma=gun=>gun.skin?'hsl('+gun.accent+',100%,60%)':['#11ffd9','#ff5cff','#ffb500','#2aeaff','#ff452b','#fff215','#a8ff19'][gun.base]

