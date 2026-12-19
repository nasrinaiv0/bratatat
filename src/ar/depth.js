import * as T from 'three'

// A low-frequency, device-local clearance grid. Each byte is the measured
// distance along the camera's forward axis in 5 cm steps, zero = unknown.
// No frame, surface, depth grid or warning goes into a room message.
const width=24,height=14

export function depthReader(){
 let last=-Infinity,near=0,grid
 function read(samples,at){
   if(!Number.isFinite(at)||at<=last||!Array.isArray(samples)||samples.length!==width*height)return false
   for(const n of samples)if(!Number.isInteger(n)||n!==0&&(n<3||n>250))return false
   if(at-last>=330)near=0
   last=at
   grid=Uint8Array.from(samples)
   let close=0
   for(let y=5;y<=8;y++)for(let x=10;x<=13;x++){
     const d=grid[y*width+x]
     if(d>0&&d<=12)close++
   }
   near=close>=4?Math.min(2,near+1):0
   return true
 }
 return {read,grid:at=>at-last<330?grid:undefined,blocked:at=>near===2&&at-last<330,
  clear(){grid?.fill(0);grid=null;last=-Infinity;near=0}}
}

// Visual occlusion only. A conservative margin keeps objects resting on a
// measured plane visible, including around uncertain boundaries. The virtual
// HUD, reticle and viewmodel are rendered separately with a clear depth buffer.
export function depthMask(scene){
 const texture=new T.DataTexture(new Uint8Array(width*height),width,height,T.RedFormat)
 texture.minFilter=texture.magFilter=T.NearestFilter
 const uniforms={ranges:{value:texture},zoom:{value:1},near:{value:.041},far:{value:870}}
 const material=new T.ShaderMaterial({
   uniforms,colorWrite:false,depthWrite:true,depthTest:true,depthFunc:T.AlwaysDepth,
   vertexShader:`varying vec2 screen;
    void main(){screen=vec2(uv.x,1.-uv.y);gl_Position=vec4(position.xy,0.,1.);}`,
   fragmentShader:`varying vec2 screen;
    uniform sampler2D ranges;
    uniform float zoom,near,far;
    void main(){
      vec2 p=(screen-.5)/zoom+.5;
      float z=texture2D(ranges,p).r*12.75;
      if(z<.1)discard;
      z=z*1.065+.16;
      gl_FragDepth=far*(z-near)/((far-near)*z);
    }`
 })
 const mesh=new T.Mesh(new T.PlaneGeometry(2,2),material)
 mesh.name='Local surface depth'
 mesh.renderOrder=-9999
 mesh.frustumCulled=false
 mesh.visible=false
 scene.add(mesh)
 let previous
 const update=(samples,cam,zoom)=>{
   mesh.visible=!!samples
   if(samples&&previous!==samples){
     texture.image.data.set(samples)
     texture.needsUpdate=true
   }
   if(!samples&&previous)texture.image.data.fill(0)
   previous=samples
   uniforms.zoom.value=zoom
   uniforms.near.value=cam.near;uniforms.far.value=cam.far
 }
 update.dispose=()=>{
   previous=undefined;texture.image.data.fill(0)
   scene.remove(mesh);texture.dispose();mesh.geometry.dispose();material.dispose()
 }
 return update
}
