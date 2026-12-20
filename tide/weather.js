import {
  BackSide, BufferGeometry, Color, DataTexture, DirectionalLight, EquirectangularReflectionMapping,
  Float32BufferAttribute, FogExp2, HemisphereLight, LineBasicMaterial, LineSegments, MathUtils,
  Mesh, PCFShadowMap, RedFormat, RepeatWrapping, ShaderMaterial, SphereGeometry, Vector3,
  LinearFilter, LinearMipmapLinearFilter,
} from 'three'
import { createForecast } from '../src/rendering/forecast.js'

export const conditions = ['Auto', 'Clear', 'Rain', 'Night']
const { clamp, lerp, smoothstep } = MathUtils

// A small wrapping noise field, reused for every octave of the cloud layer.
function cloudNoise() {
  const pixels = new Uint8Array(128 * 128)
  let seed = 3311
  for (let i = 0; i < pixels.length; i++) {
    seed = Math.imul(seed, 1664525) + 1013904223 | 0
    pixels[i] = seed >>> 24
  }
  const map = new DataTexture(pixels, 128, 128, RedFormat)
  map.magFilter = map.minFilter = LinearFilter
  map.wrapS = map.wrapT = RepeatWrapping
  map.needsUpdate = true
  return map
}

function skyDome(sun, horizon, noise) {
  const material = new ShaderMaterial({
    side: BackSide, depthWrite: false,
    uniforms: {
      sun: { value: sun }, cloud: { value: noise }, horizon: { value: horizon },
      day: { value: 1 }, rain: { value: 0 }, time: { value: 0 },
    },
    vertexShader: `
      varying vec3 vDir;
      void main(){
        vDir = position;
        gl_Position = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.);
        gl_Position.z = gl_Position.w;
      }`,
    fragmentShader: `
      uniform vec3 sun, horizon;
      uniform float time, day, rain;
      uniform sampler2D cloud;
      varying vec3 vDir;
      float field(vec2 uv){
        return texture2D(cloud,uv).r * .46 + texture2D(cloud,uv*2.1).r * .29 +
               texture2D(cloud,uv*4.3).r * .16 + texture2D(cloud,uv*8.9).r * .09;
      }
      void main(){
        vec3 dir=normalize(vDir);
        float h=max(dir.y, .0), a=max(dot(dir,sun),.0);
        vec3 zenith=mix(vec3(.003,.009,.035),vec3(.045,.29,.64),day);
        vec3 col=mix(horizon,zenith,pow(smoothstep(.0,.86,h),.36));
        float sky=1.-.89*rain;
        col+=vec3(1.,.72,.42)*sky*(pow(a,8.)*.40+pow(a,110.)*1.65+smoothstep(.99976,.99994,a)*12.);
        float moon=smoothstep(.9997,.99988,dot(dir,-sun));
        vec2 cell=floor(dir.xz*710./(h+.24));
        float stars=step(.998,fract(sin(dot(cell,vec2(45.71,7.23)))*4738.32));
        col+=(1.-day)*(moon+stars*.42)*vec3(.7,.85,1.2)*smoothstep(0.,.28,h);
        vec2 q = .043*dir.xz/(h+.035) + vec2(time*.00017,time*.00032);
        float f = field(q);
        float vapor=smoothstep(.51-.28*rain,.69-.25*rain,f) * smoothstep(.01,.2,h);
        float edge=clamp(.76+1.75*(field(q+sun.xz*.003)-f),.3,1.15);
        vec3 cloudColor=mix(vec3(.038,.048,.085),vec3(1.38,1.25,1.14),day)*edge;
        cloudColor=mix(cloudColor,cloudColor*.40,rain);
        col=mix(col,cloudColor,vapor);
        gl_FragColor=vec4(col,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  })
  const sky = new Mesh(new SphereGeometry(1, 24, 16), material)
  sky.frustumCulled = false
  sky.renderOrder = 100
  return sky
}

// Generate a small gradient sky + warm ground irradiance probe. Three
// prefilters it for roughness once and we vary the intensity with daylight.
function environment() {
  const pixels = new Uint8Array(128 * 64 * 4)
  const c = new Color(), land = new Color(0xab8964), sky = new Color(0x65b8ff)
  for (let y = 0; y < 64; y++) {
    const h = Math.sin((y / 63 - 0.5) * Math.PI)
    c.set(0xffeede).lerp(h < 0 ? land : sky, Math.sqrt(Math.abs(h)))
    for (let x = 0; x < 128; x++) {
      const k = 4 * (y * 128 + x)
      pixels[k] = 255 * c.r
      pixels[k + 1] = 255 * c.g
      pixels[k + 2] = 255 * c.b
      pixels[k + 3] = 255
    }
  }
  const map = new DataTexture(pixels, 128, 64)
  map.mapping = EquirectangularReflectionMapping
  map.generateMipmaps = true
  map.magFilter = LinearFilter
  map.minFilter = LinearMipmapLinearFilter
  map.needsUpdate = true
  return map
}

export function createWeather(scene, renderer, level, seed) {
  const sun = new Vector3(), horizon = new Color()
  const noise = cloudNoise(), sky = skyDome(sun, horizon, noise)
  const uniforms = sky.material.uniforms
  const key = new DirectionalLight(), fill = new HemisphereLight(0xcceaff, 0xcdaf92, 1)
  scene.add(sky, key, key.target, fill)
  renderer.shadowMap.enabled = key.castShadow = level > 0
  renderer.shadowMap.type = PCFShadowMap
  const texels = [0, 512, 1024, 2048, 2560, 3072][level]
  key.shadow.mapSize.set(texels, texels)
  key.shadow.normalBias = 0.024
  key.shadow.bias = -0.00034
  Object.assign(key.shadow.camera, { left: -16, right: 16, top: 16, bottom: -16, near: 0.5, far: 95 })
  key.shadow.camera.updateProjectionMatrix()
  scene.fog = new FogExp2()
  scene.environment = environment()
  const drops = new Float32BufferAttribute(new Float32Array([400, 600, 800, 1000, 1100, 1200][level] * 6), 3)
  const rainField = new LineSegments(
    new BufferGeometry().setAttribute('position', drops),
    new LineBasicMaterial({ color: 0xbaddff, transparent: true, depthWrite: false }),
  )
  for (let i = 0; i < drops.count; i += 2)
    drops.setXYZ(i, Math.random() * 18 - 9, Math.random() * 12 - 5, Math.random() * 18 - 9)
  rainField.frustumCulled = false
  scene.add(rainField)
  const night = new Color(0x172441), noon = new Color(0xc4e4f5)
  const dusk = new Color(0xffbd94), storm = new Color(0x8196ad)
  const forecast = createForecast(conditions.slice(1), seed)
  let phase = forecast(0), altitude = 0.72
  let previousMode = 0, startAltitude, startRain, blend = 1
  const elevation = (name, drift) => name === 'Night' ? -0.62 + drift : 0.66 + drift
  const pale = new Color(0xfff2d6)
  const weather = {
    sun, mode: 0, daylight: 1, rain: 0, wet: 0, underwater: false,
    get condition() { return this.mode ? conditions[this.mode] : phase.to },
    update(dt, time, camera, target) {
      // Keep the forecast on mission time while a manual override is active.
      phase = forecast(time * 1000)
      const drift = this.mode ? 0 : 0.24 * Math.sin(0.80 - time * Math.PI / 180)
      const f = this.mode ? 1 : smoothstep(phase.f, 0, 1)
      const skyHeight = lerp(elevation(phase.from, drift), elevation(this.condition, drift), f)
      const rainfall = lerp(phase.from === 'Rain' ? 1 : 0, this.condition === 'Rain' ? 1 : 0, f)
      if (this.mode !== previousMode) {
        previousMode = this.mode
        startAltitude = altitude
        startRain = this.rain
        blend = 0
      }
      blend = Math.min(1, blend + dt / 2.3)
      const mix = smoothstep(blend, 0, 1)
      altitude = blend === 1 ? skyHeight : lerp(startAltitude, skyHeight, mix)
      const rain = this.rain = blend === 1 ? rainfall : lerp(startRain, rainfall, mix)
      sun.set(.57, altitude, -.69).normalize()
      const light = this.daylight = smoothstep(sun.y, -0.27, 0.27)
      this.wet = clamp(this.wet + dt * (rain * 0.28 - light * 0.042), 0, 1)
      horizon.copy(night).lerp(noon, light).lerp(dusk, (1 - Math.abs(sun.y)) ** 4 * light)
      horizon.lerp(storm, rain * light)
      uniforms.day.value = light
      uniforms.rain.value = rain
      uniforms.time.value = time
      fill.intensity = 0.36 + light * 0.96
      scene.environmentIntensity = 0.15 + 0.7 * light
      // Fade the key at the horizon as its shadow source switches to the moon.
      key.intensity = (0.48 + light * 3.25) * (1 - rain * 0.76) * smoothstep(Math.abs(sun.y), 0, 0.16)
      key.color.set(0x94bdff).lerp(dusk, light).lerp(pale, light * Math.max(0, sun.y))
      key.target.position.copy(target)
      key.position.copy(target).addScaledVector(sun, sun.y < 0 ? -44 : 44)
      this.underwater = camera.position.y < -0.05
      // Below the waterline, distant rays terminate in scattering water.
      // The sky sphere has no scene fog and would leave a white horizon.
      sky.visible = !this.underwater
      scene.background = this.underwater ? scene.fog.color : null
      if (this.underwater) {
        scene.fog.color.set(0x127287).multiplyScalar(0.22 + 0.65 * light)
        scene.fog.density = 0.105
      } else {
        scene.fog.color.copy(horizon)
        scene.fog.density = 0.009 + rain * 0.017
      }
      rainField.visible = rain > 0.03 && !this.underwater
      if (rainField.visible) {
        rainField.position.copy(camera.position)
        rainField.material.opacity = 0.48 * rain
        for (let i = 0; i < drops.count; i += 2) {
          const x = (drops.getX(i) + 9 + dt * 2.6) % 18 - 9
          const y = (drops.getY(i) + 17 - dt * 17) % 12 - 5
          drops.setXYZ(i, x, y, drops.getZ(i))
          drops.setXYZ(i + 1, x - 0.041, y + 0.27, drops.getZ(i))
        }
        drops.needsUpdate = true
      }
    },
    dispose() {
      key.shadow.dispose()
      noise.dispose()
      scene.environment.dispose()
    },
  }
  return weather
}
