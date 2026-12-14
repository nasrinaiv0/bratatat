import * as T from 'three'
import impact from './impact.json' with {type:'json'}
import {floorAt} from '../physics/urban.js'

// The initial crown is the response between contact and the first reflected
// wave. The tank's later echoes do not belong in a street puddle.
const response=impact.samples.slice(10,18)
const peak=Math.max(...response.map(v=>v[3]))
const rim=Math.max(...response.map(v=>v[4]))
export function crown(phase){
 phase=Math.min(1,Math.max(0,phase))
 const t=phase*(response.length-1)
 const k=Math.floor(t),a=response[k],b=response[Math.min(k+1,response.length-1)]
 const read=j=>a[j]+(b[j]-a[j])*(t-k)
 return [read(3)/peak*(1-phase),read(4)/rim]
}
export function scaleOf(size,speed,depth,incidence=1){
 const water=1-Math.exp(-Math.max(0,depth)*21)
 const impulse=Math.sqrt(size)*Math.sqrt(Math.max(0,speed)/4)*(.22+.78*Math.max(0,incidence))
 return Math.min(4.5,impulse*water)
}

const collapse=(r,t)=>r*(1.-t*t)
function rings(root,n){
 const mat=new T.ShaderMaterial({
   transparent:true,depthWrite:false,side:T.DoubleSide,
   vertexShader:`varying vec2 v;varying vec3 strength;
    void main(){
     v=uv*2.-1.;strength=instanceColor;
     gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);
    }`,
   fragmentShader:`varying vec2 v;varying vec3 strength;
    void main(){
     float r=length(v);
     float a=atan(v.y,v.x);
     r+=sin(a*9.+sin(a*21.))*.013;
     float ring=exp(-abs(r-.83)*63.)+.53*exp(-abs(r-.64)*43.);
     float foam=exp(-abs(r-.51)*9.)*strength.y*(.53+.27*sin(a*23.+sin(a*72.)));
     gl_FragColor=vec4(vec3(.71,.84,.86)*(1.-strength.b*.62),strength.r*(ring+foam));
     #include <colorspace_fragment>
    }`
 })
 const mesh=new T.InstancedMesh(new T.PlaneGeometry(2,2).rotateX(-Math.PI/2),mat,n)
 mesh.setColorAt(0,new T.Color())
 mesh.frustumCulled=false;mesh.count=0;mesh.renderOrder=3
 root.add(mesh)
 return mesh
}
function clouds(root,n){
 const geo=new T.BufferGeometry()
 const pos=new T.BufferAttribute(new Float32Array(n*3),3).setUsage(T.DynamicDrawUsage)
 const life=new T.BufferAttribute(new Float32Array(n*3),3).setUsage(T.DynamicDrawUsage)
 geo.setAttribute('position',pos);geo.setAttribute('life',life)
 const mat=new T.ShaderMaterial({
    transparent:true,depthWrite:false,uniforms:{scale:{value:440},night:{value:0}},
    vertexShader:`attribute vec3 life; varying vec3 ink;uniform float scale;
    void main(){
      ink=life;
      vec4 v=modelViewMatrix*vec4(position,1.);
      gl_PointSize=clamp(life.x*scale/max(.1,-v.z),1.1,68.);
      gl_Position=projectionMatrix*v;
    }`,
    fragmentShader:`varying vec3 ink;uniform float night;
    void main(){
      vec2 pt=gl_PointCoord*2.-1.;
      float r=length(pt);
      if(r>1.)discard;
      vec3 tint=ink.z<.0?vec3(.436,.333,.23):vec3(.64,.807,.892);
      float alpha=1.-smoothstep(.06,.99,r);
      if(ink.z>.5){
        alpha=1.-smoothstep(.64,.99,r);
        tint+=vec3(.61)*exp(-length(pt+vec2(.24,.38))*3.);
      }
      gl_FragColor=vec4(tint*(1.-night*.45),alpha*ink.y);
      #include <colorspace_fragment>
    }`
 })
 const mesh=new T.Points(geo,mat)
 mesh.frustumCulled=false;mesh.renderOrder=4
 root.add(mesh)
 return {geo,pos,life,mat}
}

export function surfaceEvents(city,root,climate,quality,renderer,prefs,shake){
 const max=quality.economical?176:592
 const pool=Array.from({length:max},()=>({alive:false}))
 const wavePool=Array.from({length:36},()=>({alive:false}))
 const {geo,pos,life,mat}=clouds(root,max)
 const ripples=rings(root,wavePool.length)
 const rot=new T.Object3D(),tint=new T.Color()
 const stats={impulses:0,titan:0,spray:0,rings:0,active:0,capacity:max}
 const [fx,fz]=city.urban.water[0]
 const feet=new Map()
 let prev=-1,lastCar=-1,lastJet=-1,row=0,next=0,cursor=0,seed=77126
 const random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
 function impulse(t,x,z,y,power,vx=0,vz=0,dry=false,drizzle=false){
    if(power<.037)return
    const strength=Math.min(3.7,power)
    const ttl=Math.min(2.26,.41+strength*.55)
    stats.impulses++
    if(!dry){
      const ring=wavePool[row++%wavePool.length]
      Object.assign(ring,{t,x,z,y,strength,ttl,alive:true})
    }
    const drops=drizzle?2:Math.ceil((6+43*strength)*quality.current.particles)
    for(let i=0;i<drops;i++){
      const particle=pool[next++%max]
      const a=random()*6.283,s=Math.sin(a),c=Math.cos(a)
      const mist=dry||random()<.14
      const radius=random()*strength*.34
      const radial=(random()*.76+.29)*Math.sqrt(strength)*2.73
      const vy=(.83+random()*3.77)*Math.sqrt(strength)
      Object.assign(particle,{alive:true,t,x:x+c*radius,z:z+s*radius,y,
         vx:vx+c*radial,vz:vz+s*radial,vy:mist?vy*.53:vy,
         ttl:mist?ttl*.93:vy*.204,kind:dry?-1:mist?0:1,
         size:(.56+random()*.81)*(mist?.57:.035)*Math.sqrt(strength),strength})
    }
 }
 function update(p,g,events=g.events){
   const {t}=g
   const wet=climate.u.wet.value,night=climate.u.night.value
   const dt=Math.min(.2,Math.max(.001,(t-prev)*.001))
   const near=(x,z,d)=>Math.hypot(p.x-x,p.z+z)<d
   const skin=(x,z)=>floorAt(city,x,z)+.043
   const damp=(x,z)=>floorAt(city,x,z)===0?wet**2*.108:wet**3*.023
   for(const e of events||[]){
     if(e.n<=cursor)continue
     cursor=e.n
     if(!Number.isFinite(e.x)||!near(e.x,e.z,55))continue
     const big=e.type==='quake'||e.type==='foot'
     const smash=e.type==='break'||e.type==='burst'
     if(!big&&!smash&&!(e.type==='miss'&&e.y<-.64))continue
     const depth=damp(e.x,e.z)
     const scale=big?e.type==='quake'?11:4:smash?1.77:.19
     const power=scaleOf(scale,big?12:6,depth)
     if(smash)shake?.(t,e.x,e.z,false)
     if(big){
       stats.titan++
       shake?.(t,e.x,e.z,e.type==='quake')
     }
     impulse(t,e.x,e.z,skin(e.x,e.z),power)
     if((big||smash)&&depth<.035)impulse(t,e.x,e.z,skin(e.x,e.z),scale*.153,0,0,true)
   }
   for(const actor of g.players){
     const was=feet.get(actor.id)||{x:actor.x,z:actor.z,ground:true,last:-1000}
     const speed=Math.min(10,Math.hypot(actor.x-was.x,actor.z-was.z)/dt)
     const land=!was.ground&&actor.grounded
     if(actor.vehicle<0&&actor.hp&&actor.grounded&&actor.base<.2&&near(actor.x,actor.z,32)
        &&(land||speed>.47&&t-was.last>(actor.gait==='sprint'?235:346))){
        const power=scaleOf(land?1:.28,land?8:speed,damp(actor.x,actor.z),land?1:.71)
        impulse(t,actor.x,actor.z,skin(actor.x,actor.z),power)
        was.last=t
     }
     was.x=actor.x;was.z=actor.z;was.ground=actor.grounded
     feet.set(actor.id,was)
   }
   if(wet>.15&&t-lastCar>(quality.economical?188:96)){
     lastCar=t
     function wheels(v){
       const speed=v.v??v.speed
       if(Math.abs(speed)<1.8||!near(v.x,v.z,quality.economical?17:32))return
       const s=Math.sin(v.yaw),c=Math.cos(v.yaw)
       const power=scaleOf(.27,Math.abs(speed),damp(v.x,v.z),.5)
       if(power<.05)return
       for(const k of [-1,1]){
         impulse(t,v.x-s+k*c*.78,v.z-c-k*s*.78,skin(v.x,v.z),power,-s*.8+k*c,-c*.8-k*s)
         stats.spray++
       }
     }
     for(const v of g.vehicles)wheels(v)
     for(const v of g.flow?.cars||[])wheels(v)
   }
   if(near(fx,fz,27)&&t-lastJet>43){
     lastJet=t
     for(let j=-1;j<2;j++){
       for(let k=0;k<(quality.economical?3:12);k++){
         const a=random()*6.283,vy=2.28+.74*(1+Math.sin(t*.002+j))+.32*random()
         Object.assign(pool[next++%max],{alive:true,t,x:fx,z:fz+2.48*j,y:.484,
           vx:.36*Math.cos(a),vz:.36*Math.sin(a),vy,ttl:.204*vy,kind:1,size:.048+.054*random(),strength:.3})
       }
     }
   }
   let count=0
   if(prefs.motion)for(const drop of pool){
     if(!drop.alive)continue
     const age=(t-drop.t)*.001
     if(age>=drop.ttl||age<0){drop.alive=false;continue}
     const mist=drop.kind<.5,f=age/drop.ttl
     const y=drop.y+drop.vy*age-(mist?.5:4.905)*age*age
     if(y<drop.y-.02){drop.alive=false;continue}
     pos.setXYZ(count,drop.x+age*(drop.vx+climate.u.wind.value*age),y,-drop.z-drop.vz*age)
     life.setXYZ(count++,drop.size*(mist?.5+f:1),collapse(mist?.25:.79,f),drop.kind)
   }
   geo.setDrawRange(0,count)
   stats.active=count
   pos.needsUpdate=life.needsUpdate=true
   mat.uniforms.scale.value=renderer.domElement.height
   mat.uniforms.night.value=night
   ripples.count=0
   if(prefs.motion)for(const r of wavePool){
      if(!r.alive)continue
      const f=(t-r.t)*.001/r.ttl
      if(f>=1||f<0){r.alive=false;continue}
      const [h,radius]=crown(Math.min(1,f*2.42))
      rot.position.set(r.x,r.y+.006,-r.z)
      rot.scale.setScalar(r.strength*(radius*.63+f*1.53))
      rot.updateMatrix()
      const i=ripples.count++
      ripples.setMatrixAt(i,rot.matrix)
      ripples.setColorAt(i,tint.setRGB((1-f)**2*.69,h*1.45,night))
   }
   ripples.instanceMatrix.needsUpdate=ripples.instanceColor.needsUpdate=true
   stats.rings=ripples.count
   prev=t
 }
 return {stats,update}
}
