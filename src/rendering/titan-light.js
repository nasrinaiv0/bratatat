import * as T from 'three'

// Only the articulated opaque panels occlude sunlight. Light strips and the
// core flare must never turn into rectangular shadows on the road.
export function lightTitan(root,core,simple){
 const paint=!simple&&new T.MeshStandardMaterial({vertexColors:true,metalness:.24,roughness:.42})
 if(!simple)paint.onBeforeCompile=s=>{
   s.vertexShader='varying vec3 jointPt;\n'+s.vertexShader.replace('#include <begin_vertex>',`
     #include <begin_vertex>
     jointPt=position;
   `)
   s.fragmentShader=`
    varying vec3 jointPt;
    float patina(vec3 p){
      p=fract(p*.1031);
      p+=dot(p,p.zyx+33.33);
      return fract((p.x+p.y)*p.z);
    }
   `+s.fragmentShader.replace('#include <color_fragment>',`
     #include <color_fragment>
     // Material coordinates stay on each panel even through the stride.
     float nearDetail=1.-smoothstep(.006,.037,length(fwidth(jointPt)));
     float grit=patina(floor(jointPt*83.));
     float scuff=patina(floor(jointPt*vec3(6.,137.,14.)));
     float abrasion=nearDetail*smoothstep(.87,.98,grit*.61+scuff*.39);
     float dirt=smoothstep(.6,.96,patina(floor(jointPt*13.)));
     diffuseColor.rgb*=.91-.15*dirt+nearDetail*(grit-.5)*.16;
     diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.38,.37,.35),abrasion*.68);
   `).replace('#include <roughnessmap_fragment>',`
     #include <roughnessmap_fragment>
     roughnessFactor=clamp(.365+.16*dirt+.1*(grit-.5)*nearDetail-.17*abrasion,.18,.72);
   `)
 }
 root.traverse(o=>{
   if(!o.material?.isMeshPhongMaterial)return
   o.castShadow=o.receiveShadow=true
   if(!simple){o.material.dispose();o.material=paint}
 })
 const contact=new T.Mesh(new T.PlaneGeometry(6.4,4.8),new T.ShaderMaterial({
   transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1,
   uniforms:{swing:{value:0}},
   vertexShader:`varying vec2 foot;
     void main(){foot=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
   fragmentShader:`varying vec2 foot;
     uniform float swing;
     void main(){
       vec2 sole=vec2(abs(foot.x)-1.07,foot.y-sign(foot.x)*swing);
       vec2 edge=max(abs(sole)-vec2(.48,.62),0.);
       float base=exp(-dot(foot,foot)*.42);
       float occlusion=exp(-dot(edge,edge)*7.);
       gl_FragColor=vec4(.009,.012,.021,base*.29+occlusion*.56);
       #include <colorspace_fragment>
     }`
 }))
 contact.rotation.x=-Math.PI/2
 contact.position.set(0,-3.20,.31)
 root.add(contact)
 if(!simple){
   const halo=new T.Mesh(new T.PlaneGeometry(3.7,3.7),new T.ShaderMaterial({
     transparent:true,depthWrite:false,blending:T.AdditiveBlending,
     vertexShader:`varying vec2 uvHalo;
       void main(){
         uvHalo=2.*uv-1.;
         vec4 eye=modelViewMatrix*vec4(0.,0.,.294,1.);
         eye.xy+=position.xy;
         gl_Position=projectionMatrix*eye;
       }`,
     fragmentShader:`varying vec2 uvHalo;
       void main(){
         float r=dot(uvHalo,uvHalo);
         float glow=.36*exp(-r*6.8)+.53*exp(-r*23.);
         gl_FragColor=vec4(1.,.367,.071,glow);
         #include <colorspace_fragment>
       }`
   }))
   halo.frustumCulled=false
   core.add(halo)
 }
 return contact.material.uniforms.swing
}
