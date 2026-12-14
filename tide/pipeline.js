import {
  ACESFilmicToneMapping, DepthTexture, HalfFloatType, LinearMipmapLinearFilter,
  Matrix4, Mesh, MeshBasicMaterial, OrthographicCamera, PlaneGeometry, ShaderMaterial,
  Vector2, WebGLRenderTarget,
} from 'three'

// High and above resolve bloom and contact occlusion from the linear HDR
// color pyramid and depth buffer. Lower presets render directly to the screen.
export function pipeline(renderer, camera, level) {
  renderer.toneMapping = ACESFilmicToneMapping
  renderer.toneMappingExposure = 1.05
  if (level < 2 || !renderer.extensions.has('EXT_color_buffer_float')) {
    return {
      render(scene) { renderer.render(scene, camera) },
      dispose() {},
    }
  }
  const color = new WebGLRenderTarget(1, 1, {
    type: HalfFloatType, depthTexture: new DepthTexture(1, 1),
    minFilter: LinearMipmapLinearFilter, generateMipmaps: true,
  })
  // Cinematic alternates the history buffers so the current frame never
  // samples the texture it is writing to. Store eye depth in alpha.
  const history = level === 5 ? [0, 1].map(() =>
    new WebGLRenderTarget(1, 1, { type: HalfFloatType, depthBuffer: false })) : null
  const uniforms = {
    image: { value: color.texture }, depthMap: { value: color.depthTexture },
    texel: { value: new Vector2() }, seconds: { value: 0 }, underwater: { value: 0 },
    clipRange: { value: new Vector2(camera.near, camera.far) },
    prevFrame: { value: null }, prevView: { value: new Matrix4() },
    currentInverse: { value: new Matrix4() }, valid: { value: false },
  }
  const material = new ShaderMaterial({
    depthWrite: false, depthTest: false,
    defines: history ? { TEMPORAL: 1 } : {},
    uniforms,
    vertexShader: `
      varying vec2 uv0;
      void main(){ uv0=uv; gl_Position=vec4(position.xy,0.,1.); }
    `,
    fragmentShader: `
      uniform sampler2D image, depthMap;
      uniform vec2 texel, clipRange;
      uniform float seconds, underwater;
      varying vec2 uv0;
      #ifdef TEMPORAL
        uniform sampler2D prevFrame;
        uniform mat4 currentInverse, prevView;
        uniform bool valid;
      #endif
      float linearDepth(vec2 pos){
        return clipRange.x / (1. - (1.-clipRange.x/clipRange.y)*texture2D(depthMap,pos).x);
      }
      float obscure(vec2 uv,vec2 offset,float z){
        float delta=z-linearDepth(uv+offset);
        return smoothstep(.012,.22,delta)*(1.-smoothstep(.26,.72,delta));
      }
      void main(){
        vec2 uv=uv0+underwater*.0028*sin(uv0.yx*19.+seconds*vec2(2.,3.));
        vec3 direct=texture2D(image,uv).rgb;
        float z=linearDepth(uv);
        vec2 stepUV=texel*clamp(26./z,1.,11.);
        float ao=obscure(uv,stepUV,z)+obscure(uv,-stepUV,z);
        stepUV.x*=-1.;
        ao+=obscure(uv,stepUV,z)+obscure(uv,-stepUV,z);
        vec3 blue=textureLod(image,uv,3.).rgb;
        vec3 wide=textureLod(image,uv,5.).rgb;
        vec3 halo=max(vec3(0.),blue*.58+wide*.42-.78);
        vec3 col=direct*(1.-.082*ao) + min(vec3(.6),halo*.20);
        col*=1.-.34*dot(uv-.5,uv-.5);
        #ifdef TEMPORAL
          if(valid){
            vec4 world=currentInverse*vec4(uv*2.-1.,texture2D(depthMap,uv).x*2.-1.,1.);
            vec4 clip=prevView*(world/world.w);
            vec2 prevUV=clip.xy/clip.w*.5+.5;
            if(clip.w>0. && all(lessThan(abs(prevUV-.5),vec2(.5)))){
              vec4 old=texture2D(prevFrame,prevUV);
              vec3 radius=abs(direct-textureLod(image,uv,1.).rgb)+.018;
              float trust=1.-smoothstep(.015,.09,abs(old.a-clip.w)/clip.w);
              col=mix(col,clamp(old.rgb,col-radius,col+radius),trust*.68);
            }
          }
          gl_FragColor=vec4(col,z);
        #else
          gl_FragColor=vec4(col,1.);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        #endif
      }`,
  })
  const quad = new Mesh(new PlaneGeometry(2, 2), material)
  quad.frustumCulled = false
  const present = history && new MeshBasicMaterial({ depthTest: false, depthWrite: false })
  const ortho = new OrthographicCamera()
  const dims = new Vector2()
  const samples = [[-0.375, -0.125], [0.125, -0.375], [0.375, 0.125], [-0.125, 0.375]]
  let frame = 0
  return {
    render(scene, time, underwater) {
      const { x: w, y: h } = renderer.getDrawingBufferSize(dims)
      if (w !== color.width || h !== color.height) {
        color.setSize(w, h)
        history?.forEach(target => target.setSize(w, h))
        uniforms.texel.value.set(1 / w, 1 / h)
        uniforms.valid.value = false
        uniforms.prevFrame.value = null
      }
      if (history) camera.setViewOffset(w, h, ...samples[frame % 4], w, h)
      renderer.setRenderTarget(color)
      renderer.render(scene, camera)
      const output = history ? history[frame++ % 2] : null
      renderer.setRenderTarget(output)
      uniforms.seconds.value = time
      uniforms.underwater.value = Number(underwater)
      if (history) uniforms.currentInverse.value.multiplyMatrices(camera.matrixWorld, camera.projectionMatrixInverse)
      renderer.render(quad, ortho)
      if (history) {
        uniforms.prevFrame.value = present.map = output.texture
        uniforms.prevView.value.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)
        uniforms.valid.value = true
        camera.clearViewOffset()
        renderer.setRenderTarget(null)
        quad.material = present
        renderer.render(quad, ortho)
        quad.material = material
      }
    },
    dispose() {
      material.dispose()
      present?.dispose()
      quad.geometry.dispose()
      color.dispose()
      history?.forEach(target => target.dispose())
    },
  }
}
