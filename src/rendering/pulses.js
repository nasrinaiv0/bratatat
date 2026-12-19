import * as T from 'three'

// Bind a camera-facing quad to a clipped segment in view space. Both ends
// have independent depth so virtual cover and local AR depth occlude trails.
// The six profiles share one instanced draw and never allocate a mesh per hit.
const vertexShader=`
attribute vec4 tail;
attribute vec4 head;
attribute vec4 energy;
varying vec2 local;
varying vec4 shade;
varying float alpha;
void main(){
 vec3 a=(viewMatrix*vec4(tail.xyz,1.)).xyz;
 vec3 b=(viewMatrix*vec4(head.xyz,1.)).xyz;
 if(min(a.z,b.z)>-.09){
   gl_Position=vec4(2.,2.,2.,1.);
   return;
 }
 if(a.z>-.09)a=mix(a,b,(-.09-a.z)/(b.z-a.z));
 if(b.z>-.09)b=mix(b,a,(-.09-b.z)/(a.z-b.z));
 vec2 axis=b.xy/-b.z-a.xy/-a.z;
 float d=length(axis);
 vec2 along=d<.00001?vec2(1.,0.):axis/d;
 vec2 across=vec2(-along.y,along.x);
 float x=position.x;
 vec3 point=mix(a,b,x*.5+.5);
 float width=clamp(tail.w,-point.z*.0045,-point.z*.17);
 float ratio=clamp(d*min(-a.z,-b.z)/max(.001,width),0.,256.);
 point.xy+=width*(x*along+position.y*across);
 local=vec2(x*(1.+.5*ratio)-.5*ratio,position.y);
 shade=energy;
 alpha=head.w;
 gl_Position=projectionMatrix*vec4(point,1.);
}`

const fragmentShader=`
varying vec2 local;
varying vec4 shade;
varying float alpha;
void main(){
 vec2 p=local;
 float r=length(p);
 float fx=shade.a;
 float core,glow;
 if(fx<.5){
   // Hot core and a tapered ion trail. Negative x extends toward the tail.
   float t=max(0.,-p.x);
   float h=abs(p.y)*(1.+t*.056)+max(0.,p.x);
   core=max(exp(-37.*r*r),exp(-79.*h*h-t*.088));
   glow=max(exp(-4.7*r*r),exp(-6.*h*h-t*.08));
 }else if(fx<1.5){
   float spike=exp(-abs(p.y)*29.-abs(p.x)*3.6);
   float ray=exp(-abs(p.x)*24.-abs(p.y)*6.1);
   core=exp(-26.*r*r)+spike*.65;
   glow=exp(-4.6*r*r)+spike+.57*ray;
 }else if(fx<2.5){
   float edge=abs(r-.82);
   core=.73*exp(-edge*52.);
   glow=exp(-edge*15.)+.19*(1.-r);
 }else if(fx<3.5){
   float d=abs(p.y)+max(0.,p.x)*.45;
   core=exp(-25.*d*d);
   glow=exp(-4.*d*d);
 }else if(fx<4.5){
   float lobe=.6+.4*cos(6.*atan(p.y,p.x)+3.*r);
   core=exp(-13.*r*r);
   glow=exp(-3.1*r/max(.2,lobe))+.38*exp(-3.3*r*r);
 }else{
   float cone=abs(p.y)*max(1.,1.15+p.x)+max(0.,p.x);
   core=exp(-19.*cone*cone);
   glow=exp(-4.5*cone*cone);
 }
 float falloff=1.-smoothstep(.78,1.,max(p.x,abs(p.y)));
 float opacity=min(1.,glow*.74+.6*core)*alpha*falloff;
 if(opacity<.007)discard;
 gl_FragColor=vec4(mix(shade.rgb,vec3(1.,.96,.82),min(1.,core*1.7)),opacity);
 #include <colorspace_fragment>
}`

export function ribbons(scene,limit,name){
 const geo=new T.InstancedBufferGeometry()
 geo.setAttribute('position',new T.Float32BufferAttribute([-1,-1,0,1,-1,0,1,1,0,-1,1,0],3))
 geo.setIndex([0,1,2,0,2,3])
 const channel=key=>{
   const a=new T.InstancedBufferAttribute(new Float32Array(limit*4),4).setUsage(T.DynamicDrawUsage)
   geo.setAttribute(key,a)
   return a
 }
 const tail=channel('tail'),head=channel('head'),energy=channel('energy')
 const mat=new T.ShaderMaterial({vertexShader,fragmentShader,transparent:true,depthWrite:false,toneMapped:false})
 const mesh=new T.Mesh(geo,mat)
 mesh.name=name
 mesh.frustumCulled=mesh.visible=false
 mesh.renderOrder=9
 scene.add(mesh)
 let used=0
 const add=(a,b,radius,color,opacity,fx)=>{
   if(used>=limit||opacity<=0)return
   tail.setXYZW(used,a.x,a.y,-a.z,radius)
   head.setXYZW(used,b.x,b.y,-b.z,opacity)
   energy.setXYZW(used,color.r,color.g,color.b,fx)
   used++
 }
 function flush(){
   geo.instanceCount=used
   mesh.visible=used>0
   if(used)for(const data of [tail,head,energy]){
     data.clearUpdateRanges()
     data.addUpdateRange(0,used*4)
     data.needsUpdate=true
   }
   used=0
 }
 return {add,flush,mesh}
}

const amber=new T.Color(0xff822d),ice=new T.Color(0x68e6ff),enemy=new T.Color(0xff4628)
const combat=new T.Color(0x47ffda),heavy=new T.Color(0xffae44),friendly=new T.Color(0xa4d8ff)
const limit=112
const energyFor=(role,hostile)=>hostile?enemy:role===5?heavy:role===0?combat:role===1?ice:friendly

// Track accepted shots by serial. Packets can repeat events, or contain a
// launch and its terminal contact with no intervening projectile snapshot.
export function pulseLayer(scene){
 const trails=ribbons(scene,384,'Pulse trails')
 const slots=Array.from({length:limit},()=>({id:-1,born:-1e6,start:new T.Vector3(),end:new T.Vector3()}))
 const a=new T.Vector3(),b=new T.Vector3()
 let cursor=0,ongoing=false,wingCount=0,hits=0
 function receive(g,p,events){
   for(const e of events){
     if(e.n<=cursor)continue
     cursor=e.n
     if(!Number.isSafeInteger(e.shot)||g.t-e.t>440)continue
     const slot=slots[e.shot%limit]
     if(e.type==='zap'||e.type==='fire'){
       slot.id=e.shot
       slot.wing=e.type==='zap'
       slot.own=e.from===p.id&&!slot.wing
       slot.incoming=e.team!==p.team
       slot.born=g.t
       slot.stop=null
       slot.start.copy(e)
       const role=slot.wing?g.players[e.from]?.drone:null
       slot.color=energyFor(role,slot.incoming)
       slot.size=role===5?.184:slot.wing?.117:.136
     }else if(e.type==='miss'||e.type==='hit'||e.type==='burst'||e.type==='block'||e.type==='wound'){
       const point=e.contact||e
       if(!Number.isFinite(point.x)||!Number.isFinite(point.y)||!Number.isFinite(point.z))continue
       // A late joiner can receive a terminal event without the original
       // launch. It still gets an impact, never an invented flight path.
       if(slot.id!==e.shot){
         slot.id=e.shot;slot.born=g.t;slot.wing=false;slot.own=true;slot.incoming=false
       }
       slot.stop=g.t
       slot.end.copy(point)
       slot.miss=e.type==='miss'
       slot.shield=!!e.absorbed||e.type==='block'
       slot.burst=e.type==='burst'
     }
   }
 }
 function update(g,p,events,motion,particles,elapsed=0){
   receive(g,p,events)
   ongoing=false;wingCount=hits=0
   const amount=motion?particles:0
   // Interpolate from the preceding sweep to the received position. Never
   // predict through an unconfirmed impact in front of another player.
   for(const shot of g.bolts){
     if(shot.from===p.id&&shot.type==='pulse')continue
     const age=Math.max(0,g.t-shot.born)
     const wing=shot.type==='wing',role=wing?g.players[shot.from]?.drone:null
     const tint=energyFor(role,shot.team!==p.team)
     const radius=role===5?.177:wing?.118:shot.type==='enemy'?.245:.126
     const delay=Math.min(age,Math.max(0,25-elapsed))
     const span=amount?Math.min(wing?39:27,age-delay):0
     b.set(shot.x-shot.vx*delay,shot.y-shot.vy*delay,shot.z-shot.vz*delay)
     a.set(b.x-shot.vx*span,b.y-shot.vy*span,b.z-shot.vz*span)
     trails.add(a,b,radius,tint,1,0)
     if(wing)wingCount++
   }
   for(const slot of slots){
     if(slot.id<0)continue
     const age=Math.max(0,g.t-slot.born)
     if(!amount||age>100&&slot.stop==null)continue
     if(!slot.own&&age<97){
       const k=1-age/97
       trails.add(slot.start,slot.start,slot.size*(1.49+1.37*k),slot.color,k,1)
       if(slot.wing)wingCount++
     }
     if(slot.stop==null)continue
     const t=Math.max(0,g.t-slot.stop),life=slot.burst?440:slot.miss?157:285
     if(t>life){slot.id=-1;continue}
     const u=t/life,center=slot.end,color=slot.shield?ice:amber
     if(slot.wing&&t<94){
       const length=slot.start.distanceTo(center)
       a.copy(center).lerp(slot.start,Math.min(1,3.3/Math.max(.1,length))*(1-t/94))
       trails.add(a,center,slot.size,slot.color,.95*(1-t/94),0)
       wingCount++
     }
     const strength=slot.miss?.51:1
     const r=slot.burst?.75:slot.miss?.23:.46
     if(t<124)trails.add(center,center,r*(1+u),color,strength*(1-t/124),1)
     if(!slot.miss)trails.add(center,center,r*(.41+1.39*u),color,(1-u)**2,2)
     if(slot.incoming&&slot.end.distanceTo(p)<.38)continue
     hits++
     // Deterministic fragments drift in world space, with no persistent marks
     // on the camera picture. No object or real surface is classified here.
     const n=Math.round(amount*(slot.burst?14:slot.miss?4:7))
     for(let j=0;j<n;j++){
       const seed=j*2.39996+slot.id*.613
       const speed=(.00075+.0027*(.5+.5*Math.sin(seed*12)))*strength
       const vx=Math.cos(seed)*speed,vy=(Math.sin(seed)+.43)*speed,vz=Math.sin(7*seed)*speed
       const prior=Math.max(0,t-19)
       a.set(center.x+prior*vx,center.y+prior*(vy-prior*.000005),center.z+prior*vz)
       b.set(center.x+t*vx,center.y+t*(vy-t*.000005),center.z+t*vz)
       trails.add(a,b,.034*(1-.65*u),color,(1-u)*strength,3)
     }
   }
   trails.flush()
   ongoing=trails.mesh.visible
 }
 return {update,get active(){return ongoing},get count(){return trails.mesh.geometry.instanceCount},
    get drone(){return wingCount},get contacts(){return hits}}
}
