import {signalSites} from '../traffic/routes.js'
import {markSurface,objectSkin} from '../rendering/objects.js'
import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {glb,release,unpack} from './stream.js'

export async function prototypes(file){
 const source=await glb('shared/'+file+'.glb')
 source.updateMatrixWorld(true)
 const dict={}
 for(const node of source.children){
   const parts=[]
   node.traverse(obj=>{if(obj.isMesh)parts.push(markSurface(unpack(obj),obj.material))})
   if(parts.length){
     dict[node.name]=mergeGeometries(parts)
     for(const g of parts)g.dispose()
   }
 }
 release(source)
 return dict
}
const transform=new T.Object3D()
export function instance(batch,index,x,y,z,a,s=1,sY=s,sZ=s,spin=0){
 transform.position.set(x,y,-z)
 transform.scale.set(s,sY,sZ)
 transform.rotation.set(spin,a,0,'YXZ')
 transform.updateMatrix()
 batch.setMatrixAt(index,transform.matrix)
}

export function halos(root,n){
 const geo=new T.PlaneGeometry(1,1)
 geo.rotateX(-Math.PI/2)
 const material=new T.ShaderMaterial({
  transparent:true,depthWrite:false,
  vertexShader:`varying vec2 coords;varying vec3 tint;
  void main(){
    coords=uv*2.-1.;
    tint=instanceColor;
    gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);
  }`,
  fragmentShader:`varying vec2 coords;varying vec3 tint;
  void main(){
   float strength=1.-smoothstep(.04,1.,length(coords));
   gl_FragColor=vec4(tint,strength*strength*.74);
   #include <colorspace_fragment>
  }`
 })
 const mesh=new T.InstancedMesh(geo,material,n)
 mesh.frustumCulled=false
 mesh.renderOrder=-2
 mesh.count=0
 const tint=new T.Color()
 mesh.setColorAt(0,tint)
 root.add(mesh)
 return {
   clear(){mesh.count=0},
   draw(x,y,z,a,w,d,color=0x101521){
     if(mesh.count>=n)return
     instance(mesh,mesh.count,x,y,z,a,w,1,d)
     mesh.setColorAt(mesh.count++,tint.set(color))
   },
   finish(){mesh.instanceMatrix.needsUpdate=mesh.instanceColor.needsUpdate=true}
 }
}

// Bend the upper canopy only. The shadow pass uses identical displacement.
function canopyShader(material,lighting,pulse,slip,simple){
 const prepare=material.onBeforeCompile
 material.customProgramCacheKey=()=>'wind-and-impact-'+material.type
 material.onBeforeCompile=s=>{
   prepare.call(material,s)
   Object.assign(s.uniforms,{gust:lighting.u.wind,treeTime:lighting.u.time,shock:pulse,slip})
   s.vertexShader='uniform float treeTime,gust; uniform vec4 shock,slip;\n'+s.vertexShader.replace('#include <begin_vertex>',`
    vec3 transformed=position;
    vec2 at=instanceMatrix[3].xz;
    float leaf=smoothstep(1.7,5.8,position.y);
    if(instanceMatrix[3].y>.01)leaf=.22*smoothstep(.0,.54,position.y);
    if(position.y<0.)leaf=.34*min(1.,-position.y);
    // Wind travels across blocks in world space. Delay the branch response
    // by height and let crowns move together as a gust front passes.
    float fetch=dot(at,vec2(.176,.095));
    float wave=treeTime*1.79-fetch-position.y*.092;
    float front=sin(.674*treeTime-.381*fetch)+.54*sin(1.43*wave+.365*fetch);
    float strength=gust*(.73+.35*front);
    vec3 branch=mat3(instanceMatrix)*position;
    vec2 radial=at-shock.xy;
    float dist=length(radial);
    float age=treeTime-shock.z-dist*.043;
    float shake=step(0.,age)*exp(-max(0.,age)*3.4)*sin(age*13.)*shock.w*(1.-smoothstep(0.,31.,dist));
    vec2 push=vec2(.42+.19*sin(wave)+.089*sin(wave*2.3+branch.x),.171+.131*cos(wave))*.68*strength;
    float reach=clamp(length(branch.xz)*.36,0.,1.);
    float bend=sin(wave*1.4+dot(branch.xz,vec2(-.72,.32)));
    float wavelet=bend*.072*strength*reach;
    push+=vec2(wavelet,wavelet*.713);
    push+=shake*radial/max(.25,dist);
    vec2 wake=at-slip.xy;
    push+=normalize(wake+vec2(.001))*(1.-smoothstep(1.,6.,length(wake)))*slip.z*.51;
    // Transform world-space wind back to local space, independent of planting yaw.
    mat2 toLocal=transpose(mat2(instanceMatrix[0].xz,instanceMatrix[2].xz));
    transformed.xz+=leaf*toLocal*push/max(.23,dot(instanceMatrix[0].xz,instanceMatrix[0].xz));
    transformed.y+=leaf*(wavelet-strength*.072*reach);
    ${simple?'':`
    if(uv.x>5.){
      float phase=floor(uv.x)*2.399+fetch;
      float tip=uv.y*uv.y;
      float eddy=sin(treeTime*6.17+phase)*.62+sin(treeTime*9.31+phase*.73)*.38;
      float flick=tip*eddy*(.01+.036*strength+.014*abs(shake))*min(1.,.34+abs(position.y));
      transformed.y+=flick;
      transformed.xz+=vec2(.73,.41)*flick;
    }`}

    `)
 }
 return material
}

export function vegetation(city,root,quality,lighting,motion,urban=city.urban){
 let disposed=false
 const list=[],pools=halos(root,urban.poles.length+urban.trees.length+urban.shops.length*2+90)
 let memory
 const material=objectSkin(lighting,quality,'plant')
 const pulse={value:new T.Vector4(0,0,-30,0)}
 const slip={value:new T.Vector4()}
 const sway=motion!==false
 const leaves=sway?canopyShader(objectSkin(lighting,quality,'plant'),lighting,pulse,slip,quality.economical):material
 const depth=sway?canopyShader(new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking,side:T.DoubleSide}),lighting,pulse,slip,quality.economical):null
 prototypes('plants').then(kit=>{
  if(disposed){for(const geo of Object.values(kit))geo.dispose();return}
  memory=kit
  const add=(id,sets,lod,group)=>{
    if(!sets.length)return
    const fixed=group==='lamp'||group==='signal'
    const mesh=new T.InstancedMesh(kit[id],fixed?material:leaves,sets.length)
    if(depth&&!fixed)mesh.customDepthMaterial=depth
    mesh.count=0
    mesh.receiveShadow=true
    // Skip the second pass for distant cards and for small ground cover on
    // entry-level devices. The visible near silhouette still casts a shadow.
    mesh.castShadow=lod!==2&&!(group==='signal'&&lod===1)&&!(group==='bed'&&quality.economical)
    mesh.frustumCulled=false
    root.add(mesh)
    list.push({id,sets,mesh,lod,group})
  }
  add('Lamp',urban.poles,0,'lamp')
  const sites=city.urban?signalSites(city):[]
  for(const lod of [0,1]){
    add(lod?'SignalHeadLow':'SignalHead',sites.map(s=>[s.lampX,s.lampZ,-s.a]),lod,'signal')
    add(lod?'SignalPoleLow':'SignalPole',sites.map(s=>[s.x,s.z,-s.a]),lod,'signal')
  }
  for(const [name,sets] of [['Palm',urban.trees.filter(t=>!t[2])],['RainTree',urban.trees.filter(t=>t[2])]]){
    add(name,sets.filter((_,i)=>i%2===0),0,'tree')
    add(name+'B',sets.filter((_,i)=>i%2===1),0,'tree')
    add(name+'Mid',sets,1,'tree')
    add(name+'Low',sets,2,'tree')
  }
  for(const id of ['Shrub','Grass','Vine'])add(id,urban.planting?.[id]||[],0,'bed')
  lighting.dirty()
 }).catch(e=>console.error('Vegetation failed',e))
 let last=-900,cx=-999,cz=-999,angle=0,oldDetail=-1
 const lamps=new T.Group()
 root.add(lamps)
 for(let i=0;i<2;i++){
   const bulb=new T.PointLight(0xffecad,0,13,1.6)
   lamps.add(bulb)
 }
 function update(p,t,onScreen,yaw,cars){
   if(sway){
     let best=27
     slip.value.z=0
     for(const v of cars||[]){
       const dist=Math.hypot(v.x-p.x,v.z+p.z)
       if(v.v>2&&dist<best){
         best=dist
         slip.value.set(v.x,-v.z,Math.min(1,v.v*.091),0)
       }
     }
   }
   if(!memory)return
   if(t>=last&&t-last<219&&Math.abs(cx-p.x)+Math.abs(cz-p.z)<1&&oldDetail===quality.current.detail&&Math.abs(angle-yaw)<.108)return
   angle=yaw
   cx=p.x;cz=p.z;oldDetail=quality.current.detail
   last=t
   const night=lighting.u.night.value,range=quality.economical?55:115
   const hot=[]
   const near=[0,6,12,19,27,34][oldDetail]
   const mid=[19,26,35,47,58,78][oldDetail]
   pools.clear()
   for(const {sets,mesh,lod,group} of list){
      let i=0
      for(const [x,z,a,s=1,y=0] of sets){
        const dist=Math.hypot(p.x-x,p.z+z)
        const lamp=group==='lamp'
        if(group==='signal'){
          // Cull only behind the viewing cone. Keep a generous margin for
          // the cantilever, reflections and sub-frame camera motion.
          if(lod===(dist<Math.max(11,near*1.36)?0:1)&&(dist<15||onScreen(x,z,12,4)))instance(mesh,i++,x,y,z,a)
          continue
        }
        if(dist>range||group==='tree'&&(dist<near?0:dist<mid?1:2)!==lod)continue
        if(group==='bed'&&dist>mid*(quality.economical?.57:.81))continue
        if(group==='bed'&&oldDetail===0&&dist>6&&s<.7)continue
        if(dist>13&&!onScreen(x,z,8,3.5))continue
        instance(mesh,i++,x,y,z,group==='tree'?x*.48:a,s)
        if(group==='bed')continue
        if(lamp){
          const px=x+1.98*Math.cos(a),pz=z+1.98*Math.sin(a)
          if(night>.12){
            pools.draw(px,.18,pz,a,8.7,8.7,0xffba71)
            hot.push({x:px,z:pz,y:6.86,dist})
          }
          pools.draw(x,city.urban?.181:.051,z,a,1.34,1.34)
        }else pools.draw(x,city.urban?.185:.047,z,0,2.26*s,2.8*s)
      }
      mesh.count=i
      mesh.instanceMatrix.needsUpdate=true
   }
   for(const unit of urban.shops){
     const [x,z]=unit.entry
     pools.draw(x,.201,z,unit.angle,15,4.8,night>.34?unit.accent:0x342a2a)
     const [tx,tz]=unit.terminal
     hot.push({x:tx,z:tz,y:3.72,dist:Math.hypot(p.x-tx,p.z+tz),indoor:true})
   }
   for(const lobby of urban.lobbies||[]){
     const [x,z]=lobby.at
     hot.push({x,z,y:5.3,dist:Math.hypot(x-p.x,z+p.z),indoor:true})
     pools.draw(lobby.entry[0],.192,lobby.entry[1],lobby.angle,12,5,night>.2?0xf8cb99:0x313338)
   }
   if(quality.economical||oldDetail<3)for(const [x,z,w,d,low,h] of urban.walls){
     if(h<1||low>0||w*d<.86||Math.abs(p.x-x)+Math.abs(p.z+z)>49)continue
     pools.draw(x,.181,z,0,w+3.1,d+3.1)
   }
   pools.finish()
   hot.sort((a,b)=>a.dist-b.dist)
   lamps.children.forEach((l,i)=>{
      const next=hot[i]
      l.visible=!quality.economical&&!!next
      if(next){
        l.position.set(next.x,next.y,-next.z)
        l.intensity=next.indoor?22:58*night
      }
   })
 }
 return {update,impact(t,x,z,big){
   if(sway)pulse.value.set(x,-z,t*.001,big?.91:.43)
 },dispose(){disposed=true;depth?.dispose();if(!memory){leaves.dispose();if(material!==leaves)material.dispose()}if(memory)for(const g of Object.values(memory))g.dispose()}}
}
