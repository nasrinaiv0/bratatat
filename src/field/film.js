import * as T from 'three'
import {createGradeLut} from './grade.js'
import {asset} from '../../assets.js'

// Apply only to the default and unpainted first-person shells. Player skins
// keep their authored colors. The colour conversion is done once per kit.
export function fieldFinish(group,gun){
 if(gun.skin&&gun.tier)return
 group.traverse(mesh=>{
   const mat=mesh.material,colors=mesh.geometry?.attributes.color
   if(!colors||!mat?.vertexColors)return
   const trim=mat.isMeshBasicMaterial
   for(let i=0;i<colors.count;i++){
     const r=colors.getX(i),g=colors.getY(i),b=colors.getZ(i)
     const l=.213*r+.715*g+.072*b
     const alloy=.013+.12*Math.sqrt(l)+.18*l
     const colored=Math.max(r,g,b)-Math.min(r,g,b)>.2
     if(trim){
       // Keep narrow illuminated edges against smoked graphite.
       const side=Math.abs(mesh.geometry.attributes.normal.getZ(i))
       const v=.035+.46*(1-side)**2
       colors.setXYZ(i,v,v*.43,v*.136)
     }
     else if(colored)colors.setXYZ(i,alloy*.6,alloy*.67,alloy*.68)
     else colors.setXYZ(i,alloy*1.05,alloy,alloy*.92)
   }
   colors.needsUpdate=true
   if(trim)return
   if(mat.isMeshStandardMaterial){
     mat.roughness=.78;mat.metalness=.66
   }
 })
}

export function fieldTexture(){
 const map=new T.TextureLoader().load(asset('field-coat'))
 map.wrapS=map.wrapT=T.RepeatWrapping
 map.userData.managedByDistrict=true
 return map
}

// A single post-process for high quality, fully synthetic scenes. Leave the
// camera, interface and lower presets on the direct rendering path.
export function filmPass(){
 const {texture,size}=createGradeLut()
 const screen=new T.Scene(),camera=new T.Camera()
 const uniforms={frame:{value:null},grade:{value:texture},grain:{value:0}}
 const material=new T.ShaderMaterial({
   depthTest:false,depthWrite:false,toneMapped:false,uniforms,
   vertexShader:`
     varying vec2 st;
     void main(){st=position.xy*.5+.5;gl_Position=vec4(position.xy,0.,1.);}
   `,
   fragmentShader:`
     varying vec2 st;
     uniform sampler2D frame;
     uniform highp sampler3D grade;
     uniform float grain;
     void main(){
       vec4 src=texture2D(frame,st);
       vec3 display=sRGBTransferOETF(src).rgb;
       vec3 color=texture(grade,(display*${size-1}.+.5)/${size}.).rgb;
       vec2 edge=(st-.5)*vec2(1.22,1.);
       color*=1.-smoothstep(.075,.68,dot(edge,edge))*.23;
       float dither=fract(52.982*fract(dot(gl_FragCoord.xy+grain,vec2(.06711,.00584))));
       gl_FragColor=vec4(color+(dither-.5)*.009,src.a);
     }
   `
 })
 const geo=new T.BufferGeometry()
 geo.setAttribute('position',new T.Float32BufferAttribute([-1,-1,0,3,-1,0,-1,3,0],3))
 const mesh=new T.Mesh(geo,material)
 mesh.frustumCulled=false;screen.add(mesh)
 let target
 return {
   begin(gl,aa){
     const {width,height}=gl.domElement
     if(!target){
       target=new T.WebGLRenderTarget(width,height,{colorSpace:T.SRGBColorSpace,
         samples:aa?Math.min(2,gl.capabilities.maxSamples):0})
       uniforms.frame.value=target.texture
     }else target.setSize(width,height)
     gl.setRenderTarget(target)
   },
   end(gl,time){
     uniforms.grain.value=Math.floor(time*.025)%127
     gl.setRenderTarget(null)
     gl.render(screen,camera)
   },
   dispose(){target?.dispose();texture.dispose();geo.dispose();material.dispose()}
 }
}
