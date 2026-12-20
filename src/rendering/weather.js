import {advanceFront,cloudField} from './clouds.js'
import * as T from 'three'
import {sunAt,phaseAt,saturation} from './solar.js'
import {createForecast} from './forecast.js'

export const climates={
 day:{name:'Bright daylight',sky:0x315ca1,haze:0xb6dcf5,sun:0xfff2d3,ground:0xac9980,light:3.24,fill:1.65,density:.0039,az:-.81,height:1.18,clouds:.22},
 cloudy:{name:'Cloudy daylight',sky:0x607893,haze:0xc9d2dd,sun:0xfff7e2,ground:0x918e85,light:1.37,fill:2.38,density:.0065,az:-.4,height:.81,clouds:.69},
 golden:{name:'Golden hour',sky:0x3c6ca8,haze:0xffd4ab,sun:0xffce89,ground:0xdaabb1,light:4.72,fill:1.58,density:.0042,az:-.58,height:.45,clouds:.35},
 sunset:{name:'Sunset',sky:0x433c88,haze:0xffb799,sun:0xff925c,ground:0xb186ab,light:4.1,fill:1.71,density:.0047,az:.21,height:.16,clouds:.47},
 night:{name:'Night',sky:0x091438,haze:0x5765a3,sun:0xadcffa,ground:0x70557e,light:1.33,fill:1.4,density:.0069,az:-.29,height:.59,clouds:.23,night:1},
 rain:{name:'Rainy night',sky:0x101b34,haze:0x64718e,sun:0x84b2ec,ground:0x855278,light:1.19,fill:1.55,density:.0102,az:.36,height:.69,clouds:.81,night:1,rain:1}
}
Object.assign(climates,{
  dawn:{...climates.sunset,name:'Dawn',sky:0x425c8c,haze:0xffac90,sun:0xff995a,light:.82,fill:1.31,night:.17,clouds:.42},
  blue:{...climates.night,name:'Blue hour',sky:0x172257,haze:0xa384aa,light:.59,fill:1.35,night:.71},
  partly:{...climates.day,name:'Partly cloudy',clouds:.48,light:2.68,fill:1.83},
  mist:{...climates.cloudy,name:'Coastal fog',clouds:.63,haze:0xc4d6d8,density:.028,light:.67,fill:2.18},
  drizzle:{...climates.cloudy,name:'Light rain',rain:.36,wind:.36,clouds:.75,density:.0093},
  downpour:{...climates.cloudy,name:'Tropical rain',rain:1,wind:.73,clouds:.92,light:.74,density:.016,haze:0x9bb2be},
  gale:{...climates.day,name:'High wind',wind:1,clouds:.57,light:2.25},
  storm:{...climates.rain,name:'Thunderstorm',rain:1,wind:1,storm:1,night:.65,clouds:.98,density:.018,haze:0x545b7e,light:.83,fill:1.45}
})
const hours={day:9.28,partly:10.5,golden:16.68,sunset:17.37,dawn:5.92,blue:18.16,night:21,rain:22,storm:18.52}
const clamp=(v,a,b)=>Math.min(b,Math.max(a,v))
function noise(){
 const n=128,data=new Uint8Array(n*n)
 let seed=551
 for(let i=0;i<data.length;i++){
   seed=(Math.imul(1664525,seed)+1013904223)>>>0
   data[i]=seed>>>24
 }
 const tex=new T.DataTexture(data,n,n,T.RedFormat)
 tex.wrapS=tex.wrapT=T.RepeatWrapping
 tex.magFilter=T.LinearFilter
 tex.minFilter=T.LinearMipmapLinearFilter;tex.generateMipmaps=true;tex.needsUpdate=true
 return tex
}
function skyDome(u){
 const surface=new T.ShaderMaterial({
  uniforms:u,side:T.BackSide,depthWrite:false,fog:false,
  vertexShader:`varying vec3 ray;
  void main(){
    ray=position;
    gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
  }`,
  fragmentShader:`varying vec3 ray;
   uniform vec3 sun,top,horizon,beam;
   uniform float time,night,wind;
   uniform sampler2D mist;
   float sampleSky(vec2 p) {return texture2D(mist,p/128.).x;}
   ${cloudField}
   void main(){
    vec3 d=normalize(ray);
    float alt=max(d.y,0.);
    float alignment=max(0.,dot(d,sun));
    float f=pow(1.-alt,3.8);
    vec3 color=mix(top,horizon,f);
    color+=beam*(.31*pow(alignment,9.)+.62*pow(alignment,86.)+1.43*pow(alignment,590.))*(1.-night*.92);
    float px=max(.0004,fwidth(length(d-sun)));
    float disc=1.-smoothstep(.004625-px*.65,.004625+px*.65,length(d-sun));
    color+=beam*(disc*(3.-night*1.87)+.16*pow(alignment,3200.));
    if(night>.1){
      float stars=smoothstep(.945,.982,sampleSky(d.xz*680.+d.y*135.));
      color+=night*stars*min(1.,alt*2.)*vec3(.5,.67,.81);
    }
    if(d.y>.009){
      vec2 p=bankPoint(cameraPosition,d);
      float density=bankDensity(mist,p,cloudTier>=2.);
      float a=bankAlpha(density,alt);
      float shade=cloudTier<2.?.54:clamp(.47+3.*(density-bankDensity(mist,p+sun.xz*.28,false)),.0,1.);
      vec3 base=mix(horizon*.52,top*1.2,.4);
      vec3 bright=mix(vec3(.98),beam,.65);
      vec3 cloudCol=mix(base,bright,shade);
      if(cloudTier>=3.){
        // Integrate light through the bank toward the sun. The short path
        // gives bright rims and a darker floor without a 3D density volume.
        vec2 stepUV=sun.xz*.125/max(.35,sun.y);
        float optical=0.;
        for(int k=1;k<=4;k++){
          float layer=bankDensity(mist,p+stepUV*float(k),false);
          optical+=max(0.,layer-.59+cloudCover*.44-float(k)*.018);
        }
        float transmit=exp(-2.25*optical);
        float scatter=(.18+.74*pow(alignment,10.))*transmit;
        cloudCol=mix(base*.82,bright,.19+.29*shade+.49*transmit)+beam*scatter;
      }
      color=mix(color,cloudCol*(1.-night*.84)+beam*pow(alignment,11.)*(1.-night)*.35,a);
    }
    gl_FragColor=vec4(color,1.);
    #include <colorspace_fragment>
   }`
 })
 const dome=new T.Mesh(new T.SphereGeometry(620,36,18),surface)
 dome.frustumCulled=false;dome.renderOrder=100
 return dome
}
function drops(simple){
 const lines=simple?105:490
 const g=new T.BufferGeometry(),a=new Float32Array(lines*6)
 for(let i=0;i<lines;i++){
   const x=(Math.random()-.5)*32,y=Math.random()*16,z=(Math.random()-.5)*32
   a.set([x,y,z,x+.042,y-.42,z+.043],i*6)
 }
 g.setAttribute('position',new T.BufferAttribute(a,3))
 const mat=new T.LineBasicMaterial({color:'#c2e7ff',transparent:true,depthWrite:false})
 const clock={value:0},wind={value:0}
 mat.onBeforeCompile=s=>{
    s.uniforms.rainTime=clock;s.uniforms.gust=wind
    s.vertexShader='uniform float rainTime,gust;\n'+s.vertexShader.replace('#include <begin_vertex>',`
       vec3 transformed=position;
       float tip=mod(float(gl_VertexID),2.);
       transformed.y=mod(position.y+.42*tip-rainTime,16.)-5.-.42*tip;
       transformed.x+=.5*sin(rainTime*.11)-gust*transformed.y*.44;
    `)
 }
 const rain=new T.LineSegments(g,mat)
 rain.frustumCulled=false
 return {rain,clock,wind}
}
export function weather(scene,terrain,renderer,quality,initial,city={}){
 const existing=scene.children.filter(o=>o.isDirectionalLight)
 const key=existing[0],hemi=scene.children.find(o=>o.isHemisphereLight)
 const rim=existing[1]
 const bounce=existing[2]
 const shadowOrigin=new T.Object3D()
 terrain.add(shadowOrigin);key.target=shadowOrigin
 const u={
  sun:{value:new T.Vector3()},top:{value:new T.Color()},horizon:{value:new T.Color()},
  beam:{value:new T.Color()},mist:{value:noise()},night:{value:0},
  frontOffset:{value:new T.Vector2()},cloudTier:{value:0},cloudCover:{value:0},
  time:{value:0},rainfall:{value:0},wet:{value:0},wind:{value:0}
 }
 const sky=skyDome(u)
 const {rain,clock,wind}=drops(quality.economical)
 terrain.add(sky,rain)
 const dir=u.sun.value
 const fog=scene.fog=new T.FogExp2(0xabbaed,.006)
 let lastShadow=-1e5,previous='',time=-1,lightning=0,level=-1,blend=1
 let selected='',forecast,forecastSeed
 const state={},start={}
 const easing=x=>x*x*(3-2*x)
 const solar=new T.Vector3(),previousDirection=new T.Vector3()
 const simDay=80 // March equinox scenario, Philippine Standard Time
 const background=new T.Color(),color=new T.Color()
 const choose=v=>Object.hasOwn(climates,v)?v:initial
 const directions=new Map()
 function direction(light,out){
   // At twilight transition to a high, cool night key. No light from below ground.
   out.set(light.x,Math.max(.026,light.y),light.z)
   if(light.y<0)out.y+=Math.min(.85,-light.y*1.4)
   return out.normalize()
 }
 function presetSun(name){
   const hour=hours[name]??13.4
   if(!directions.has(hour))directions.set(hour,direction(sunAt(city,hour,simDay),new T.Vector3()))
   return directions.get(hour)
 }
 function cast(tier){
   if(level===tier)return
   level=tier
   const enabled=tier>=1&&quality.shadows!==false
   renderer.shadowMap.enabled=enabled
   renderer.shadowMap.type=tier<2?T.BasicShadowMap:T.PCFShadowMap
   key.castShadow=enabled
   key.shadow.autoUpdate=false
   key.shadow.map?.dispose();key.shadow.map=null
   const size=[0,512,1024,1536,2048,2048][tier],r=[28,23,28,34,40,46][tier]
   key.shadow.mapSize.set(size,size);key.shadow.bias=-.00047
   key.shadow.normalBias=tier<3?.052:.029;key.shadow.radius=1.65
   Object.assign(key.shadow.camera,{left:-r,right:r,top:r,bottom:-r,near:.12,far:236})
   key.shadow.camera.updateProjectionMatrix()
   key.shadow.needsUpdate=true
   scene.traverse(obj=>{if(obj.material)obj.material.needsUpdate=true})
 }
 function update(camera,t,env='auto',seed){
   cast(quality.current.detail)
   const dt=time<0?0:Math.max(0,Math.min(t-time,300))
   if(env==='auto'&&(!forecast||forecastSeed!==seed)){
     forecast=createForecast(Object.keys(climates),seed)
     forecastSeed=seed
   }
   const phase=env==='cycle'?phaseAt(city,t,simDay):env==='auto'?forecast(t):null
   const desired=phase?.to||choose(env)
   // Freeze the actual appearance on input changes, including mid-blend.
   // The target may continue moving when the day cycle is enabled.
   if(env!==selected){
     selected=env
     Object.assign(start,state)
     previousDirection.copy(dir)
     blend=time<0?1:0
   }else blend=Math.min(1,blend+dt/2300)
   const a=climates[phase?.from||desired],b=climates[desired]
   const dayMix=phase?easing(phase.f):1,f=easing(blend)
   const mix=k=>{
     const v=(a[k]||0)*(1-dayMix)+(b[k]||0)*dayMix
     return state[k]=f===1?v:start[k]*(1-f)+v*f
   }
   const tint=(out,k)=>{
     out.setHex(a[k]).lerp(color.setHex(b[k]),dayMix)
     if(f<1)out.lerp(color.setHex(start[k]),1-f)
     state[k]=out.getHex()
   }
   const night=mix('night')
   const rainfall=mix('rain')
   const storm=t%13220
   lightning=mix('storm')*(storm>10000&&storm<10114||storm>10332&&storm<10498?.63:0)
   u.wet.value=time<0?rainfall:saturation(u.wet.value,rainfall,dt*.001)
   u.rainfall.value=rainfall
   u.wind.value=wind.value=.088+mix('wind')*.912+rainfall*.14
   u.night.value=night;u.cloudCover.value=mix('clouds')
   u.cloudTier.value=level
   advanceFront(u.frontOffset,dt*.001,u.wind.value)
   u.time.value=t*.001
   tint(u.top.value,'sky');tint(u.horizon.value,'haze');tint(key.color,'sun')
   u.beam.value.copy(key.color)
   if(phase?.dir)direction(phase.dir,solar)
   else if(dayMix<1)solar.copy(presetSun(phase.from)).lerp(presetSun(desired),dayMix).normalize()
   else solar.copy(presetSun(desired))
   if(blend<1&&previousDirection.lengthSq()>.5)solar.lerp(previousDirection,1-f).normalize()
   dir.copy(solar)
   key.intensity=mix('light')+lightning*1.9
   hemi.intensity=mix('fill')+lightning
   hemi.color.setHex(0xd5e8ff).lerp(background.setHex(0x8daaff),night)
   tint(hemi.groundColor,'ground')
   if(rim){rim.color.setHex(0xbfd7ff);rim.intensity=.43+.27*night;rim.position.copy(dir).multiplyScalar(-1);rim.position.y=.31}
   if(bounce){bounce.color.setHex(0xffd6bd);bounce.intensity=.19;bounce.position.set(.36,.36,.83)}
   sky.position.copy(camera)
   fog.density=mix('density');fog.color.copy(u.horizon.value)
   const interval=[1000,440,156,74,42,23][level]
   if(t<time||t-lastShadow>=interval||previous!==desired||time===-1){
     // Snap the shadow camera in light space, keeping the texel grid on the street.
     const pitch=2*key.shadow.camera.right/Math.max(1,key.shadow.mapSize.x)
     const right=new T.Vector3(dir.z,0,-dir.x).normalize(),up=new T.Vector3().crossVectors(dir,right)
     shadowOrigin.position.set(camera.x,0,camera.z)
     for(const axis of [right,up]){
       const d=shadowOrigin.position.dot(axis)
       shadowOrigin.position.addScaledVector(axis,Math.round(d/pitch)*pitch-d)
     }
     key.position.copy(dir).multiplyScalar(108).add(shadowOrigin.position)
     if(level)key.shadow.needsUpdate=true
     previous=desired;lastShadow=t
   }
   const sheltered=camera.y<2.31&&city.urban?.shops.some(o=>
     Math.abs(o.at[0]-camera.x)<6.22&&Math.abs(o.at[1]+camera.z)<5.1)
   rain.visible=rainfall>.012&&!sheltered
   if(rain.visible){
     clock.value=t*.023;rain.material.opacity=rainfall*.34
     rain.position.copy(camera)
   }
   time=t
 }
 return {update,u,sky,get level(){return level},get condition(){return previous},dirty(){key.shadow.needsUpdate=true},
  destroy(){u.mist.value.dispose();key.shadow.map?.dispose();key.shadow.map=null;key.castShadow=false;key.shadow.autoUpdate=true;renderer.shadowMap.enabled=false}}
}
