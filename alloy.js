import {asset} from './assets.js'
import {packRigid} from './src/rendering/rig-buffer.js'
import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'

// A reproducible, tiling worn-alloy finish. One texture sample carries the
// abrasion, brushed grain and paint breakup. No GPU texture baking required.
function alloyTexture(variant) {
 const n=256,data=new Uint8Array(n*n*4)
 let seed=811
 const rng=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
 for(let y=0;y<n;y++){
   const grain=rng()*12
   for(let x=0;x<n;x++){
     const p=(x+y*n)*4
     const fiber=5*Math.cos(x*.088+y*.44)+grain
     let tint=242+fiber-rng()*24
     if(variant>0&&variant!==42){
       const a=(x+2*y)%64,b=(2*x+256-y)%128
       const relief=[a<5,a<16&&b>74,((x>>>4)+(y>>>4))%2===0,(x%16)**2+(y%16)**2<12,b<7||a<4][variant%5]
       if(relief)tint*=.83
     }
     data[p]=data[p+1]=data[p+2]=Math.min(255,tint)
     data[p+3]=255
   }
 }
 for(let i=0;i<92;i++){
   let x=rng()*n,y=rng()*n
   const length=2+rng()**4*51, slope=(rng()-.5)*.62
   for(let k=0;k<length;k++,x++,y+=slope) {
     const p=((x&255)+(y&255)*n)*4
     data[p]=data[p+1]=data[p+2]=rng()>.32?150+rng()*69:255
   }
 }
 const tex=new T.DataTexture(data,n,n)
 tex.name='Brushed alloy / '+variant
 tex.wrapS=tex.wrapT=T.RepeatWrapping
 tex.minFilter=T.LinearMipmapLinearFilter;tex.magFilter=T.LinearFilter
 tex.generateMipmaps=true;tex.needsUpdate=true
 return tex
}

// The light cards are evaluated analytically so the same highlights work
// offline and on phones without HDR environment maps or post-processing.
function shade(shader){
 shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
   vec3 V=normalize(vViewPosition);
   vec3 R=reflect(-V,normal);
   float grazing=pow(1.0-clamp(dot(normal,V),0.0,1.0),3.0);
   float top=1.0-smoothstep(.03,.41,abs(R.y-.53));
   float strip=1.0-smoothstep(.02,.22,abs(R.y+.59));
   float edge=1.0-smoothstep(.02,.46,abs(R.x+.86));
   float glass=pow(max(dot(R,normalize(vec3(.65,.62,.45))),.0),18.);
   vec3 cards=vec3(.82,.90,1.)*(top*.74+edge*.35)+vec3(1.,.73,.48)*strip*.37+vec3(1.,.91,.76)*glass*.85;
   vec3 coat=mix(vec3(.058),diffuseColor.rgb,.27);
   outgoingLight+=cards*(coat+.19*grazing)+vec3(.42,.54,.66)*grazing*.41;
   #include <opaque_fragment>`)
}

// Merge the casing and light channels independently. Project UVs in model
// space so grain scale stays consistent on panels, curves and bevels.
const packed=new Map()
function fieldTexture(name){
 if(packed.has(name))return packed.get(name)
 const t=new T.TextureLoader().load(asset(name))
 t.wrapS=t.wrapT=T.RepeatWrapping
 t.userData.managedByDistrict=true
 packed.set(name,t)
 return t
}
export function surfaceDetail(model){
 for(const {material:m} of model.children){
  if(!m?.isMeshStandardMaterial)continue
  m.normalMap=fieldTexture('grain')
  m.normalScale.set(.55,.55)
  m.aoMap=m.roughnessMap=m.metalnessMap=fieldTexture('alloy')
  m.roughness=.71
  m.metalness=.81
  m.needsUpdate=true
 }
}
export function finishRig(model,finish=0,monochrome=false,physical=true,coat) {
 const sorted=[[],[]]
 let sort=0
 for(const child of model.children){
   const geo=child.geometry, mat=child.material
   const glow=mat.isMeshBasicMaterial
   const color=mat.color.clone()
   const pos=geo.getAttribute('position'),normal=geo.getAttribute('normal')
   const colors=new Float32Array(pos.count*3),uvs=new Float32Array(pos.count*2)
   for(let i=0;i<pos.count;i++){
     const x=pos.getX(i),y=pos.getY(i),z=pos.getZ(i)
     const nx=normal.getX(i),ny=normal.getY(i),nz=normal.getZ(i)
     const cap=Math.abs(nx)>.68
     uvs[i*2]=(cap?z:x)/114
     uvs[i*2+1]=(Math.abs(ny)>.68?z:y)/114
     // Recessed layers get less sky light than the ceramic outer shell.
     const channel=Math.min(1,Math.abs(z)/42)
     const rim=!glow&&(Math.abs(nz)>.13&&Math.abs(nz)<.92||Math.abs(ny)>.2&&Math.abs(ny)<.8)
     const cavity=glow?1:.65+.35*channel
     const wear=rim?.026:0
     colors[i*3]=Math.min(1,color.r*cavity+wear)
     colors[i*3+1]=Math.min(1,color.g*cavity+wear)
     colors[i*3+2]=Math.min(1,color.b*cavity+wear)
     // Separate coincident trims from the panels under them on mobile depth buffers.
     const d=(sort+1)*.017
     pos.setXYZ(i,x+nx*d,y+ny*d,z+nz*d)
   }
   geo.setAttribute('uv',new T.BufferAttribute(uvs,2))
   geo.setAttribute('color',new T.BufferAttribute(colors,3))
   sorted[glow?1:0].push(geo)
   mat.dispose()
   sort++
 }
 model.clear()
 sorted.forEach((parts,index)=>{
   if(!parts.length)return
   const geo=mergeGeometries(parts,false)
   for(const g of parts)g.dispose()
   const options={vertexColors:true}
   if(!index&&physical)options.map=coat??alloyTexture(finish)
   const mat=index?new T.MeshBasicMaterial(options):physical?
     new T.MeshStandardMaterial({...options,roughness:monochrome?.41:.32,metalness:monochrome?.51:.32}):
     new T.MeshPhongMaterial({...options,shininess:47,specular:0x393945})
   if(!index&&physical)mat.onBeforeCompile=shade
   mat.name=index?'Luminous strips':monochrome?'Graphite':'Anodized alloy'
   const mesh=new T.Mesh(packRigid(geo),mat)
   mesh.name=mat.name
   mesh.castShadow=mesh.receiveShadow=!index
   model.add(mesh)
 })
 return model
}
