import * as T from 'three'

// The first-person scene uses a separate lens, but shares the world's sunlight,
// hemispherical fill and prefiltered district panoramas with the main pass.
export function environment() {
  const uniforms = {
    skyTint: {value:new T.Color(0xc2d3ed)},
    bounceTint: {value:new T.Color(0x605550)},
    fieldBasis: {value:new T.Matrix3()},
    districtDay: {value:null}, districtNight: {value:null},
    dusk: {value:0}, probeStrength: {value:0}
  }
  const direction = new T.Vector3()
  const inverse = new T.Quaternion()
  function update(hand, scene, terrain, camera, light, quality) {
    const [fill,sun,rim] = hand.children
    const u = uniforms
    u.probeStrength.value = 0
    if (light) {
      // Camera samples contain only aggregate luminance and colour. Aim and
      // projection are independent of the exposure and light estimate.
      u.fieldBasis.value.identity()
      const b = light.brightness
      fill.color.setRGB(1 + light.warmth*.38,1,1 - light.warmth*.38)
      fill.groundColor.setRGB(.55,.51,.49)
      fill.intensity = 1.34*b
      sun.intensity = 2.67*b
      sun.position.set(light.x,light.y,.73).normalize().multiplyScalar(2.25)
      sun.color.setRGB(1 + light.warmth*.49,1,1 - light.warmth*.49)
      rim.intensity = 1.12*b
      rim.color.copy(fill.color)
      u.skyTint.value.copy(fill.color).multiplyScalar(light.sky)
      u.bounceTint.value.copy(fill.groundColor).multiplyScalar(light.ground)
      const [hemi,key] = scene.children
      hemi.color.copy(fill.color)
      hemi.intensity = fill.intensity
      key.color.copy(sun.color)
      key.intensity = sun.intensity
      key.position.copy(sun.position).applyQuaternion(camera.quaternion)
      return
    }
    if (!terrain?.climate) return
    const sky = terrain.climate.u
    const [hemi,key] = scene.children
    fill.intensity = hemi.intensity
    fill.color.copy(hemi.color)
    fill.groundColor.copy(hemi.groundColor)
    inverse.copy(camera.quaternion).invert()
    direction.copy(sky.sun.value).applyQuaternion(inverse)
    sun.position.copy(direction)
    sun.color.copy(key.color)
    sun.intensity = key.intensity
    rim.position.copy(direction).negate()
    rim.position.y += .34
    rim.color.copy(hemi.color)
    rim.intensity = .56
    u.skyTint.value.copy(sky.horizon.value).lerp(sky.top.value,.46)
    u.bounceTint.value.copy(hemi.groundColor).multiplyScalar(.43)
    u.fieldBasis.value.setFromMatrix4(camera.matrixWorld)
    const probe = terrain.lighting?.uniforms
    u.dusk.value = sky.night.value
    u.districtDay.value = probe?.districtDay.value || null
    u.districtNight.value = probe?.districtNight.value || null
    if (quality.reflections && !quality.economical && probe)
      u.probeStrength.value = probe.probeMix.value
  }
  function bind(root) {
    root.traverse(mesh=>{
      const mat = mesh.material
      if (!mat?.isMeshStandardMaterial || !mat.vertexColors) return
      mat.customProgramCacheKey = ()=>'field-alloy-v1'
      mat.onBeforeCompile = shader=>{
        Object.assign(shader.uniforms, uniforms)
        shader.fragmentShader = `
          uniform mat3 fieldBasis;
          uniform vec3 skyTint, bounceTint;
          uniform sampler2D districtDay, districtNight;
          uniform float dusk, probeStrength;
        ` + shader.fragmentShader.replace('#include <opaque_fragment>', `
          vec3 V = normalize(vViewPosition);
          vec3 R = fieldBasis * reflect(-V,normal);
          float rim = pow(1.0-saturate(dot(normal,V)), 4.);
          vec3 ambient = mix(bounceTint,skyTint,smoothstep(-.34,.48,R.y));
          if (probeStrength>.002) {
            vec2 st=vec2(.5+atan(R.x,-R.z)*.15915494,.5+asin(clamp(R.y,-1.,1.))*.31830989);
            float blur=roughnessFactor*3.4;
            vec3 city=mix(texture2D(districtDay,st,blur).rgb,texture2D(districtNight,st,blur).rgb,dusk);
            ambient=mix(ambient,city*(1.35+.74*dusk),probeStrength*.83);
          }
          vec3 f0=mix(vec3(.046),diffuseColor.rgb,metalnessFactor);
          vec3 fresnel=mix(f0,vec3(1.),rim);
          outgoingLight+=ambient*fresnel*(1.-roughnessFactor*.63);
          // Compress bright reflections locally. Preserve dark engraving
          // and the legibility of luminous trims without a fullscreen pass.
          vec3 excess=max(outgoingLight-.63,vec3(0.));
          outgoingLight-=excess*excess/(excess+.37);
          #include <opaque_fragment>`)
      }
    })
  }
  return {bind,update}
}
