import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {glb,release,unpack} from './stream.js'

export async function prototypes(file){
 const source=await glb('shared/'+file+'.glb')
 source.updateMatrixWorld(true)
 const dict={}
 for(const node of source.children){
   const parts=[]
   node.traverse(obj=>{if(obj.isMesh)parts.push(unpack(obj))})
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
function canopyShader(material,lighting,pulse){
 material.customProgramCacheKey=()=>'wind-and-impact'
 material.onBeforeCompile=s=>{
   Object.assign(s.uniforms,{gust:lighting.u.wind,treeTime:lighting.u.time,shock:pulse})
   s.vertexShader='uniform float treeTime,gust; uniform vec4 shock;\n'+s.vertexShader.replace('#include <begin_vertex>',`
    vec3 transformed=position;
    vec2 at=instanceMatrix[3].xz;
    float leaf=smoothstep(1.7,5.8,position.y);
    float wave=treeTime*2.7+dot(at,vec2(.28,.17));
    vec2 radial=at-shock.xy;
    float dist=length(radial);
    float age=treeTime-shock.z-dist*.043;
    float shake=step(0.,age)*exp(-max(0.,age)*3.4)*sin(age*13.)*shock.w*(1.-smoothstep(0.,31.,dist));
    vec2 push=vec2(.54+.23*sin(wave)+.092*sin(wave*2.3+position.x),.23*cos(wave))*.49*gust;
    push+=shake*radial/max(.25,dist);
    transformed.xz+=leaf*mat2(instanceMatrix[0].xz,instanceMatrix[2].xz)*vec2(push.x,-push.y)*vec2(1.,-1.);
    transformed.y+=leaf*gust*.065*sin(wave+position.z);
    `)
 }
 return material
}

export function vegetation(urban,root,quality,lighting,motion){
 let disposed=false
 const list=[],pools=halos(root,urban.poles.length+urban.trees.length+urban.shops.length*2+90)
 let memory
 const material=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide})
 const pulse={value:new T.Vector4(0,0,-30,0)}
 const sway=motion!==false&&!quality.economical
 const leaves=sway?canopyShader(material.clone(),lighting,pulse):material
 const depth=sway?canopyShader(new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking,side:T.DoubleSide}),lighting,pulse):null
 prototypes('plants').then(kit=>{
  if(disposed){for(const geo of Object.values(kit))geo.dispose();return}
  memory=kit
  for(const [name,sets] of [['Lamp',urban.poles],['Palm',urban.trees.filter(v=>!v[2])],['RainTree',urban.trees.filter(v=>v[2])]]){
    if(!sets.length)continue
    for(const lod of name==='Lamp'?['']:['','Low']){
      const mesh=new T.InstancedMesh(kit[name+lod],name==='Lamp'?material:leaves,sets.length)
      if(depth&&name!=='Lamp')mesh.customDepthMaterial=depth
      mesh.castShadow=true
      mesh.receiveShadow=true
      mesh.frustumCulled=false
      root.add(mesh)
      list.push({name,sets,mesh,lod})
    }
  }
  lighting.dirty()
 }).catch(e=>console.error('Vegetation failed',e))
 let last=-900,cx=-999,cz=-999,angle=0,oldDetail=-1
 const lamps=new T.Group()
 root.add(lamps)
 for(let i=0;i<2;i++){
   const bulb=new T.PointLight(0xffecad,0,13,1.6)
   lamps.add(bulb)
 }
 function update(p,t,onScreen,yaw){
   if(!memory)return
   if(t>=last&&t-last<270&&Math.abs(cx-p.x)+Math.abs(cz-p.z)<1&&oldDetail===quality.current.detail&&Math.abs(angle-yaw)<.22)return
   angle=yaw
   cx=p.x;cz=p.z;oldDetail=quality.current.detail
   last=t
   const night=lighting.u.night.value,range=quality.economical?55:115
   const hot=[]
   const near=oldDetail===0?8:oldDetail===1?14:oldDetail===2?23:36
   pools.clear()
   for(const {name,sets,mesh,lod} of list){
      let i=0
      for(const [x,z,a,s=1] of sets){
        const dist=Math.hypot(p.x-x,p.z+z)
        const lamp=name==='Lamp'
        if(dist>range||!lamp&&(dist>near)!==!!lod)continue
        if(dist>13&&!onScreen(x,z,8,3.5))continue
        instance(mesh,i++,x,0,z,lamp?a:x*.48,s)
        if(lamp){
          const px=x+1.98*Math.cos(a),pz=z+1.98*Math.sin(a)
          if(night>.12){
            pools.draw(px,.18,pz,a,8.7,8.7,0xffba71)
            hot.push({x:px,z:pz,y:6.86,dist})
          }
          pools.draw(x,.181,z,a,1.34,1.34)
        }else pools.draw(x,.185,z,0,2.26*s,2.8*s)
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
 },dispose(){disposed=true;depth?.dispose();if(memory)for(const g of Object.values(memory))g.dispose()}}
}
