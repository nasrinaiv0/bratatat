import {cloudField} from './clouds.js'
import * as T from 'three'
import {projectWater} from './planar.js'

// Superpose wind waves with independent deep-water dispersion relations.
// The CPU sampler and analytic shader normals share the same coefficients.
export const waves=[
 [.86,.51,16.7,.166,.2],[-.34,.94,9.25,.099,1.57],
 [.99,.11,4.37,.052,2.87],[.49,-.87,2.45,.033,1.3],
 [.74,.67,1.37,.017,2.97],[-.62,.78,.73,.009,.56]
].map(([x,z,L,a,phase])=>{const k=Math.PI*2/L;return {x:x*k,z:z*k,w:Math.sqrt(9.81*k),a,phase}})
export function sampleSwell(x,z,t,wind){
 let y=0
 for(const wave of waves)y+=wave.a*Math.sin(x*wave.x+z*wave.z-t*wave.w+wave.phase)
 return y*(.55+wind*1.68)
}

export const rainGLSL=`
vec2 impacts(vec2 p,float t,float rain){
 vec2 cell=floor(p);
 float h=fract(sin(dot(mod(cell,224.),vec2(13.37,7.19)))*2341.298);
 vec2 v=fract(p)-.5+.4*(vec2(fract(h*35.),fract(h*88.))-.5);
 float phase=fract(t*1.73+h*61.8);
 float d=length(v);
 float age=d-phase*.39;
 float ring=sin(age*129.)*exp(-abs(age)*26.)*(1.-phase)*(1.-smoothstep(.26,.48,d));
 return ring*v/(.013+d)*smoothstep(.01,.19,rain)*step(h,rain);
}`

const waveGLSL=waves.map(({x,z,w,a,phase})=>`
 {
   vec2 v=vec2(${x},${z});
   float a=dot(p,v)-time*${w}+${phase};
   swell+=vec3(sin(a),v*cos(a))*${a};
 }`).join('')
const vertex=`
 uniform float time,wind;
 varying vec3 waterPoint;
 varying vec3 wave;
 void main(){
    vec3 world=(modelMatrix*vec4(position,1.)).xyz;
    vec2 p=world.xz;
    vec3 swell=vec3(0.);
    ${waveGLSL}
    #ifdef SEA
      wave=swell*(.55+1.68*wind);
      world.y+=wave.x;
      world.xz-=.27*wave.yz;
    #else
      wave=swell*.045;
      world.y+=wave.x;
    #endif
    waterPoint=world;
    gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
 }`

const fragment=`
 varying vec3 waterPoint,wave;
 uniform vec3 horizon,top,sun,beam;
 uniform float wind,time,night,rainfall,bridgeYaw;
 uniform vec4 wakes[8];
 uniform sampler2D mist;
 ${projectWater}
 ${cloudField}
 ${rainGLSL}
 vec2 rippleNoise(vec2 p){
    vec2 d=vec2(.0023,0.);
    return vec2(texture2D(mist,p+d).r-texture2D(mist,p-d).r,texture2D(mist,p+d.yx).r-texture2D(mist,p-d.yx).r);
 }
 void main(){
    vec2 p=waterPoint.xz;
    vec3 ray=waterPoint-cameraPosition;
    float dist=length(ray);
    ray=normalize(ray);
    float closeUp=1.-smoothstep(16.,125.,dist);
    vec2 ripple=rippleNoise(p*.045+vec2(.018,-.009)*time)*.084;
    #ifndef SIMPLE
     ripple+=rippleNoise(mat2(.76,.64,-.64,.76)*p*.197-time*.031)*.067;
     if(rainfall>.01)ripple+=impacts(p*1.77,time,rainfall)*.27;
    #endif
    float foam=0.;
    vec2 grad=wave.yz+ripple*closeUp*(.49+wind);
    float depth=.31;
    #ifdef SEA
      vec2 b=mat2(cos(bridgeYaw),-sin(bridgeYaw),sin(bridgeYaw),cos(bridgeYaw))*p;
      vec2 pier=vec2(b.x,mod(b.y+175.,24.)-12.);
      float wall=length(max(abs(pier)-vec2(1.9,.93),0.));
      float surge=sin(wall*6.-time*3.);
      grad+=normalize(pier+.0001)*.085*surge*exp(-wall*.45);
      foam+=exp(-wall*1.25)*(.6+.26*surge)*step(abs(b.y),169.);
      depth=clamp((183.-abs(b.y))*.12,.16,11.)+wave.x;
      foam+=smoothstep(.227,.49,wave.x+.16*length(grad))*(.14+wind*.66);
      foam+=1.-smoothstep(.15,1.46,depth+.31*sin(time*2.7+b.x));
      #ifndef SIMPLE
      for(int i=0;i<8;i++){
         vec2 d=p-wakes[i].xy;
         vec2 axis=wakes[i].zw;
         float aft=-dot(d,axis);
         if(aft>0.&&aft<18.){
            float side=abs(dot(d,vec2(axis.y,-axis.x)))-aft*.31-.68;
            float power=exp(-abs(side)*2.94)*(1.-aft/18.);
            foam+=power*.81;
            grad+=axis*power*cos(side*8.)*.28;
         }
      }
      #endif
    #else
      vec2 jet=vec2(p.x-jetCenter.x,mod(p.y-jetCenter.y+1.24,2.48)-1.24);
      float r=length(jet);
      float pulse=sin(r*23.-time*11.);
      grad+=jet/max(.01,r)*.094*pulse*exp(-r*1.74);
      foam+=exp(-r*6.)*(.61+.31*pulse);
    #endif
    vec3 n=normalize(vec3(-grad.x,1.,-grad.y));
    vec3 reflected=reflect(ray,n);
    vec3 refracted=refract(ray,n,1./1.333);
    float f0=.02037;
    float f=f0+(1.-f0)*pow(1.-clamp(dot(-ray,n),0.,1.),5.);
    float sunL=max(dot(reflected,sun),0.);
    vec3 env=mix(horizon,top,smoothstep(0.,.78,reflected.y));
    float cloud=cloudTier>=2.?bankMask(mist,waterPoint,reflected):
        texture2D(mist,bankPoint(waterPoint,reflected)/128.).r;
    float transmission=cloudTransmission(mist,waterPoint,sun,night);
    env=mix(env,horizon,.37*cloud);
    env=planarColor(env,waterPoint,.112*grad*closeUp);
    vec2 bottom=p+refracted.xz*depth/max(.2,-refracted.y);
    float caustic=.5+.5*sin(9.*bottom.x+cos(6.*bottom.y+time)+time);
    vec3 bed=vec3(.29,.32,.244)*(.82+.24*caustic);
    #ifdef SEA
       vec3 extinction=vec3(.49,.235,.179);
       vec3 inscatter=vec3(.014,.107,.105);
       bed*=.62+texture2D(mist,bottom*.013).r;
    #else
       vec3 extinction=vec3(1.52,.83,.76);
       vec3 inscatter=vec3(.021,.17,.145);
       float tiles=step(.038,min(fract(bottom.x*4.),fract(bottom.y*4.)));
       bed=vec3(.21,.36,.32)*(.42+.42*tiles+.21*caustic);
       f+=.15;
    #endif
    vec3 trans=exp(-extinction*max(.02,depth)/max(.17,-refracted.y));
    vec3 water=mix(inscatter,bed,trans)*(.78+.32*sun.y)*(1.-.82*night);
    vec3 color=mix(water*transmission,env,min(1.,f));
    float highlight=pow(sunL,mix(810.,176.,min(1.,wind)))*3.3;
    color+=beam*highlight*transmission*(1.-.89*night)*(1.-rainfall*.92);
    float bubbles=texture2D(mist,p*.152+grad*.18+time*.009).r;
    color=mix(color,vec3(.76,.856,.83)*(1.-.74*night),clamp(foam*(.44+bubbles),0.,1.));
    gl_FragColor=vec4(mix(color,horizon,smoothstep(86.,380.,dist)),1.);
    #include <colorspace_fragment>
 }`

function grid(tier,sea,w,d){
 const steps=sea?[42,66,100,132,176,232][tier]:[6,9,14,19,24,32][tier]
 const g=new T.PlaneGeometry(w,d,steps,steps)
 if(sea){
   // Concentrate tessellation around the bridge. One mesh avoids visible LOD seams.
   const p=g.attributes.position
   const warp=x=>x*(.073+.927*Math.abs(x/640)**2.36)
   for(let i=0;i<p.count;i++)p.setXY(i,warp(p.getX(i)),warp(p.getY(i)))
 }
 return g.rotateX(-Math.PI*.5)
}
export function waterBody(quality,climate,mirror,city){
 const sea=!!city.bridge
 const [x,z,w,d]=sea?[0,0,1280,1280]:city.urban.water[0]
 const wakes=Array.from({length:8},()=>new T.Vector4(0,0,0,0))
 const mat=new T.ShaderMaterial({name:'Tidal surface',uniforms:{
   ...climate.u,...mirror.uniforms,wakes:{value:wakes},bridgeYaw:{value:city.yaw},
   jetCenter:{value:new T.Vector2(x,-z)}
 },vertexShader:vertex,fragmentShader:'uniform vec2 jetCenter;\n'+fragment})
 let detail=-1
 const mesh=new T.Mesh(new T.BufferGeometry(),mat)
 mesh.position.set(x,sea?-9.52:-1.239,-z)
 const update=boats=>{
   if(detail!==quality.current.detail){
      detail=quality.current.detail
      mesh.geometry.dispose()
      mesh.geometry=grid(detail,sea,w,d)
      mat.defines={...(sea?{SEA:1}:{}),...(detail<2?{SIMPLE:1}:{})}
      mat.needsUpdate=true
   }
   if(boats)boats.forEach((boat,i)=>{
      const {x,z}=boat.position,a=boat.rotation.y
      wakes[i].set(x,z,Math.sin(a),Math.cos(a))
   })
 }
 update()
 return {mesh,update}
}
