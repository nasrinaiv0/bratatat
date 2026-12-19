// Loom is authored in the same units as the seven camera frames. Bind the
// player's gloves to their sockets before applying the common lens transform.
import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js'
import {clone as cloneRig} from 'three/addons/utils/SkeletonUtils.js'
import {asset} from '../../assets.js'

const fitNames=['Index','Middle','Ring','Little','Thumb']
const restAxis=new T.Vector3(-1,0,0)
let loading
export async function decodeGlove(bytes){
 const loader=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
 const {scene}=await loader.parseAsync(bytes,'')
 scene.updateMatrixWorld(true)
 const mesh=scene.getObjectByName('LoomShell')
 const lite=scene.getObjectByName('LoomLite')
 if(!mesh?.isSkinnedMesh||!lite?.isSkinnedMesh||mesh.skeleton.bones.length!==17)
   throw Error('Missing glove joints')
 // Quantization is in the inverse bind matrices. Project in the recovered
 // rest pose once, so that the weave sticks to the skin during articulation.
 const geo=mesh.geometry,{position,normal}=geo.attributes
 const uv=new Float32Array(2*position.count),pos=new T.Vector3()
 for(let i=0;i<position.count;i++){
   mesh.getVertexPosition(i,pos)
   uv[i*2]=(Math.abs(normal.getX(i))>.71?pos.z:pos.x)/48
   uv[i*2+1]=(Math.abs(normal.getY(i))>.71?pos.z:pos.y)/48
 }
 geo.setAttribute('uv',new T.BufferAttribute(uv,2))
 return scene
}

export function prepareGlove(){
 if(!loading)loading=fetch(asset('camera-glove','glb')).then(res=>{
   if(!res.ok)throw Error('Glove unavailable')
   return res.arrayBuffer()
 }).then(decodeGlove).catch(()=>{loading=null})
 return loading
}

// A tile of alternating warp and weft. The small normal map and the sheen
// lobe replace individual threads in the close rig. Mips prevent shimmer.
function weave(){
 const w=128,field=new Float32Array(w*w),texels=new Uint8Array(w*w*4)
 let seed=571
 for(let y=0;y<w;y++)for(let x=0;x<w;x++){
   seed=Math.imul(seed,1664525)+1013904223|0
   const u=(x+.5)*Math.PI/4,v=(y+.5)*Math.PI/4
   const over=Math.sin(u)*Math.sin(v)
   const a=Math.cos(2*u),b=Math.cos(2*v)
   field[x+y*w]=.32*(a+b)+.47*(a-b)*over+seed*7e-11
 }
 for(let y=0;y<w;y++)for(let x=0;x<w;x++){
   const p=4*(x+w*y)
   const u=field[((x+1)%w)+w*y]-field[((x+w-1)%w)+w*y]
   const v=field[x+w*((y+1)%w)]-field[x+w*((y+w-1)%w)]
   const k=127.5/Math.hypot(u,v,1)
   texels[p]=127.5-u*k;texels[p+1]=127.5-v*k;texels[p+2]=127.5+k;texels[p+3]=255
 }
 const tex=new T.DataTexture(texels,w,w)
 tex.minFilter=T.LinearMipmapLinearFilter;tex.magFilter=T.LinearFilter
 tex.wrapS=tex.wrapT=T.RepeatWrapping
 tex.generateMipmaps=tex.needsUpdate=true
 return tex
}

function textile(detail,aurora){
 const style={vertexColors:true,color:aurora?0x9cefea:0xffffff}
 return detail?new T.MeshPhysicalMaterial({...style,metalness:.035,roughness:.82,
   normalMap:weave(),normalScale:new T.Vector2(.36,.36),
   sheen:.39,sheenColor:0x6f7c7c,sheenRoughness:.78}):
   new T.MeshPhongMaterial({...style,shininess:9,specular:0x24282a})
}

function hand(template,geometry,material,left,detail){
 const root=cloneRig(template)
 const skin=root.getObjectByName(detail?'LoomShell':'LoomLite')
 const other=root.getObjectByName(detail?'LoomLite':'LoomShell')
 other.removeFromParent()
 if(other.skeleton!==skin.skeleton)other.skeleton.dispose()
 skin.geometry=geometry
 skin.material=material
 skin.frustumCulled=false
 skin.castShadow=skin.receiveShadow=true
 root.name=left?'Support':'Grip'
 root.updateMatrixWorld(true)
 const joints={}
 for(const bone of skin.skeleton.bones){
   const basis=bone.getWorldQuaternion(new T.Quaternion())
   joints[bone.name]={bone,basis,offset:bone.quaternion.clone().multiply(basis.clone().invert())}
 }
 // Conjugate each local pose increment through its original bone axes. Never
 // integrate the previous frame's rotation, including after cancelled reloads.
 const e=new T.Euler(),rotation=new T.Quaternion(),direction=new T.Vector3()
 const chain=fitNames.map(n=>[joints[n+0],joints[n+1],joints[n+2]])
 const turn=(joint,q)=>joint.bone.quaternion.copy(joint.offset).multiply(q).multiply(joint.basis)
 function bend(i,a,b,c,spread=0,twist=0){
   const bones=chain[i]
   turn(bones[0],rotation.setFromEuler(e.set(twist,a,spread,'ZYX')))
   turn(bones[1],rotation.setFromEuler(e.set(0,b,0)))
   turn(bones[2],rotation.setFromEuler(e.set(0,c,0)))
 }
 function sleeve(x,y,z){
   direction.set(x,y,z)
   root.worldToLocal(direction).normalize()
   turn(joints.Sleeve,rotation.setFromUnitVectors(restAxis,direction))
 }
 if(left)root.scale.z=-1
 return {root,bend,sleeve}
}

// Wrist sockets for each fore-end. The short frame uses a two-hand pistol
// hold. Small changes in grip aperture correspond to the different housings.
const rail=[376,353,384,423,367,113,370]
const span=[1,.92,1,.92,1.09,.81,1.12]
export function articulatedHands(template,detail,aurora=false){
 const group=new T.Group(),material=textile(detail,aurora)
 const geometry=template.getObjectByName(detail?'LoomShell':'LoomLite').geometry.clone()
 const right=hand(template,geometry,material,false,detail)
 const left=hand(template,geometry,material,true,detail)
 const target=new T.Vector3()
 group.add(left.root,right.root)
 group.name='Loom'
 group.userData.tracked=true
 group.userData.fit=(model,base,cycle,ads,kick,cell)=>{
   const {center}=model.userData
   group.scale.copy(model.scale)
   group.quaternion.copy(model.quaternion)
   group.position.copy(center).multiplyScalar(-model.scale.x).applyQuaternion(group.quaternion).add(model.position)
   const {grab,drop,replace,snap}=cycle
   const mini=base===5,pressure=Math.min(1,Math.max(0,kick))
   const squeeze=pressure*.14+.016*ads
   right.root.position.set(112,-203,51)
   right.root.rotation.set(.06,.09,.26+.017*pressure,'YXZ')
   right.bend(0,.25+.26*pressure-.28*grab,1.04+.26*pressure-.91*grab,.72+.12*pressure-.58*grab,-.063+.18*grab)
   right.bend(1,.69+squeeze,1.12,.88,-.044)
   right.bend(2,.78+squeeze,1.21,.93,-.02)
   right.bend(3,.85+squeeze,1.28,.94,.03)
   right.bend(4,.59,.62,.48,.51,-.23)
   const reach=Math.sin(grab*Math.PI)
   const exchange=Math.sin(replace*Math.PI)
   const open=Math.max(.85*reach,exchange)
   left.root.position.set(rail[base],mini?-209:-139,mini?-66:-82*span[base])
   target.copy(cell.position).add(center)
   target.x-=56-14*drop
   target.y+=5+exchange*231+snap*2
   target.z-=48
   left.root.position.lerp(target,grab)
   left.root.position.y-=29*reach
   left.root.position.z-=34*reach
   left.root.rotation.set(
     (mini?-.14:-.51)*(1-grab)-.08*grab+.16*drop,
     .01-.31*drop+.14*reach,
     (mini?.2:-.68)*(1-grab)+(.05-.37*drop)*grab-.024*pressure,'YXZ')
   const close=1-open
   const curl=(mini?.93:.78)+.1*grab+.08*pressure-(span[base]-1)*.45
   left.bend(0,.17+(curl-.17)*close,.14+.87*close,.08+.61*close,.02+.1*open)
   left.bend(1,.22+(curl-.19)*close,.21+.93*close,.09+.69*close,-.004)
   left.bend(2,.29+(curl-.18)*close,.32+.89*close,.17+.66*close,-.06*open)
   left.bend(3,.32+(curl-.16)*close,.36+.98*close,.21+.64*close,.028-.19*open)
   left.bend(4,.2+.11*close+.24*grab,.06+.24*close,.13+.26*close,
     (mini?.43:1.04)-.43*grab+.19*open,-.36)
   // The elbows stay in view space. The wrists remain locked in frame space
   // through roll, ADS, recoil and the moving battery exchange.
   left.sleeve(-.44-.09*grab,-.64,-.39)
   right.sleeve(.47,-.66,-.21)
 }
 return group
}
