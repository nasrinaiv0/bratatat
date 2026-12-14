import {
  BufferAttribute, BufferGeometry, DataTexture, DoubleSide, FramebufferTexture,
  LinearFilter, LinearMipmapLinearFilter, Matrix4, Mesh, PerspectiveCamera, Plane,
  PlaneGeometry, Points, RedFormat, RepeatWrapping, ShaderMaterial, UniformsLib,
  UniformsUtils, Vector2, Vector3, Vector4, WebGLRenderTarget,
} from 'three'
import { surfaceVertex, surfaceFragment } from './surface.js'

// One metre of headroom above the tide, nine metres of depth below it.
// No per-frame readback or extra render pass is required for the foam line.
function bathymetry(ground) {
  const size = 256
  const bytes = new Uint8Array(size * size)
  for (let z = 0; z < size; z++)
    for (let x = 0; x < size; x++) {
      const y = ground((x + .5) / 2 - 64, (z + .5) / 2 - 64)
      bytes[x + size*z] = Math.round(Math.min(255, Math.max(0, (1 - y) * 25.5)))
    }
  const texture = new DataTexture(bytes, size, size, RedFormat)
  texture.minFilter = texture.magFilter = LinearFilter
  texture.needsUpdate = true
  return texture
}

// Periodic slope, cellular edges and height in one mipmapped texture.
function detailMap() {
  const n = 128, pixels = new Uint8ClampedArray(n*n*4)
  const hash = (x, y) => {
    const t = Math.sin(x*127.1 + y*311.7)*43758.5453
    return t - Math.floor(t)
  }
  // Integer harmonics wrap without seams. Superpose short waves from
  // several directions so reflections don't reveal the foam cells.
  const harmonics = Array.from({length: 20}, (_, k) => {
    const theta = hash(83,k)*Math.PI*2
    const frequency = 5 + hash(77,k)*14
    const rx = Math.cos(theta), ry = Math.sin(theta)
    return {
      x: Math.round(rx*frequency)*Math.PI*2/n,
      y: Math.round(ry*frequency)*Math.PI*2/n,
      phase: hash(11,k)*Math.PI*2, rx, ry,
    }
  })
  for (let j = 0; j < n; j++) {
    for (let i = 0; i < n; i++) {
      const u = i / 16, v = j / 16
      let first = 9, second = 9, sx = 0, sy = 0
      for (const h of harmonics) {
        const magnitude = Math.cos(i*h.x + j*h.y + h.phase)
        sx += h.rx*magnitude
        sy += h.ry*magnitude
      }
      for (let y = Math.floor(v) - 1; y <= Math.floor(v) + 1; y++) {
        for (let x = Math.floor(u) - 1; x <= Math.floor(u) + 1; x++) {
          const dx = u - x - hash(x & 7, y & 7)
          const dy = v - y - hash(y & 7, (x & 7) + 12)
          const d = dx*dx + dy*dy
          if (d < first) {
            second = first
            first = d
          } else second = Math.min(second, d)
        }
      }
      const p = (j*n + i) * 4
      pixels[p] = 128 + sx*20
      pixels[p + 1] = 128 + sy*20
      pixels[p + 2] = (Math.sqrt(second) - Math.sqrt(first))*340
      pixels[p + 3] = first*330 + hash(i,j)*94
    }
  }
  const texture = new DataTexture(new Uint8Array(pixels.buffer), n, n)
  texture.wrapS = texture.wrapT = RepeatWrapping
  texture.magFilter = LinearFilter
  texture.minFilter = LinearMipmapLinearFilter
  texture.generateMipmaps = true
  texture.needsUpdate = true
  return texture
}

function oceanMesh(level) {
  const n = [60, 108, 148, 192, 216, 244][level]
  const mesh = new PlaneGeometry(2, 2, n, n).rotateX(-Math.PI/2)
  const p = mesh.attributes.position
  // Keep most vertices inside the playable area. Stretch only the outer rim.
  const spread = v => v*38 + Math.sign(v)*Math.max(0, (Math.abs(v)-.8)*5)**3 * 184
  for (let i = 0; i < p.count; i++)
    p.setXYZ(i, spread(p.getX(i)), 0, spread(p.getZ(i)) - 10)
  return mesh
}

// Mirror the eye across y=0 and replace the near clipping plane with
// that surface, keeping the seabed out of reflected views.
function planarReflection(scene, renderer, camera, size, matrix) {
  const target = new WebGLRenderTarget(size, Math.round(size*.625))
  const eye = new PerspectiveCamera()
  const dir = new Vector3(), plane = new Plane(), clip = new Vector4(), corner = new Vector4()

  function render() {
    camera.getWorldPosition(eye.position)
    eye.position.y = -eye.position.y
    camera.getWorldDirection(dir)
    dir.y = -dir.y
    eye.up.set(0,1,0).transformDirection(camera.matrixWorld)
    eye.up.y = -eye.up.y
    eye.lookAt(dir.add(eye.position))
    eye.far = camera.far
    eye.updateMatrixWorld()
    eye.projectionMatrix.copy(camera.projectionMatrix)
    matrix.multiplyMatrices(eye.projectionMatrix, eye.matrixWorldInverse)
    plane.setComponents(0,1,0,.03).applyMatrix4(eye.matrixWorldInverse)
    clip.set(plane.normal.x, plane.normal.y, plane.normal.z, plane.constant)
    corner.set(Math.sign(clip.x), Math.sign(clip.y),1,1).applyMatrix4(camera.projectionMatrixInverse)
    clip.multiplyScalar(2 / clip.dot(corner))
    const p = eye.projectionMatrix.elements
    p[2] = clip.x
    p[6] = clip.y
    p[10] = clip.z + 1
    p[14] = clip.w
    eye.projectionMatrixInverse.copy(eye.projectionMatrix).invert()

    const output = renderer.getRenderTarget()
    const { autoUpdate, needsUpdate } = renderer.shadowMap
    try {
      renderer.shadowMap.autoUpdate = renderer.shadowMap.needsUpdate = false
      renderer.setRenderTarget(target)
      if (!renderer.autoClear) renderer.clear()
      renderer.render(scene, eye)
    } finally {
      renderer.setRenderTarget(output)
      renderer.shadowMap.autoUpdate = autoUpdate
      renderer.shadowMap.needsUpdate = needsUpdate
    }
  }
  return { render, texture: target.texture, dispose: () => target.dispose() }
}

// One draw call for all active drops. Initial velocities stay on the GPU.
function spray({seconds, daylight}, count) {
  const geometry = new BufferGeometry()
  const position = new BufferAttribute(new Float32Array(count*3),3)
  const start = new BufferAttribute(new Float32Array(count*4),4)
  geometry.setAttribute('position',position)
  geometry.setAttribute('launch',start)
  const material = new ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: {seconds, daylight},
    vertexShader: `
      attribute vec4 launch;
      uniform float seconds;
      varying float opacity;
      void main(){
        float t = max(0.,seconds - launch.w);
        vec3 p = position + t*launch.xyz;
        p.y -= 4.905*t*t;
        opacity = p.y > position.y ? .82 : 0.;
        gl_Position = projectionMatrix*modelViewMatrix*vec4(p,1.);
        gl_PointSize = clamp(16./max(.1,gl_Position.w),1.4,11.);
      }
    `,
    fragmentShader: `
      varying float opacity;
      uniform float daylight;
      void main(){
        float fade = 1.0-smoothstep(.12,.5,distance(gl_PointCoord,vec2(.5)));
        gl_FragColor = vec4(vec3(.79,.96,1.)*(.12+.88*daylight),opacity*fade);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  })
  const points = new Points(geometry,material)
  points.frustumCulled = false
  let cursor = 0, end = -1
  function emit(x,y,z,t,power) {
    for (let i=0; i<Math.ceil(power*17); i++) {
      const a = Math.random()*2*Math.PI, speed = (.4+Math.random())*power
      position.setXYZ(cursor,x+.18*Math.cos(a),y,z+.18*Math.sin(a))
      start.setXYZW(cursor, Math.cos(a)*speed, (1+Math.random()*2)*power, Math.sin(a)*speed, t)
      cursor = (cursor+1)%count
    }
    position.needsUpdate = start.needsUpdate = true
    end = Math.max(end,t+power*.62)
  }
  return { points, emit, update(t){ points.visible = t < end } }
}

export function createWater(scene, renderer, camera, ground, level) {
  const waves = [
    new Vector4(.27, .87, 1.72, .069),
    new Vector4(-1.05, 1.17, 2.37, .034),
    new Vector4(2.63, 1.41, 3.78, .017),
  ]
  const impulses = Array.from({ length: [5,7,9,12,14,16][level] }, () => new Vector4(0,0,-4,0))
  const mirrorInterval = [0,0,1/20,1/30,1/45,0][level]
  const reflectedView = new Matrix4()
  const mirror = level >= 2
    ? planarReflection(scene,renderer,camera,[0,0,384,640,768,896][level],reflectedView)
    : null
  const uniforms = {
    ...UniformsUtils.merge([UniformsLib.fog,UniformsLib.lights]),
    seconds: { value: 0 }, rain: { value: 0 }, daylight: { value: 1 },
    sun: { value: new Vector3() }, seaBed: { value: bathymetry(ground) },
    detail: { value: detailMap() }, waves: { value: waves }, impulses: { value: impulses },
    mirror: { value: mirror?.texture }, reflectedView: { value: reflectedView },
    useMirror: { value: false }, opaque: { value: null }, useOpaque: { value: false },
    resolution: { value: new Vector2() },
  }
  const defines = { WAKE_COUNT: impulses.length }
  if (mirror) defines.PLANAR = 1
  if (level >= 3) defines.REFRACTION = 1
  const material = new ShaderMaterial({
    name: 'Tropical lagoon', uniforms, defines, side: DoubleSide,
    transparent: true, forceSinglePass: true, lights: true, fog: true,
    vertexShader: surfaceVertex, fragmentShader: surfaceFragment,
  })
  const sea = new Mesh(oceanMesh(level),material)
  const mist = spray(uniforms,level < 2 ? 64 : 128)
  sea.receiveShadow = true
  sea.renderOrder = -2
  scene.add(sea,mist.points)

  // Only sample a *copy* of the linear scene, captured after the opaque pass.
  // The default backbuffer is tone mapped, so use alpha transmission there.
  let opaque
  if (level >= 3) sea.onBeforeRender = () => {
    const target = renderer.getRenderTarget()
    uniforms.useOpaque.value = false
    if (!target || target.samples > 0 || camera.position.y <= 0) return
    const {width,height,texture} = target
    if (!opaque || opaque.image.width !== width || opaque.image.height !== height ||
        opaque.type !== texture.type) {
      opaque?.dispose()
      opaque = new FramebufferTexture(width,height)
      opaque.minFilter = opaque.magFilter = LinearFilter
      opaque.type = texture.type
      uniforms.opaque.value = opaque
      uniforms.resolution.value.set(width,height)
    }
    renderer.copyFramebufferToTexture(opaque)
    uniforms.useOpaque.value = true
  }

  // Let the main pass initialize shadow uniforms before drawing the mirror.
  let mirrorReady = false
  sea.onAfterRender = () => { mirrorReady = true }

  let index = 0, wet = false, nextWake = 0, nextMirror = 0
  function height(x,z,time) {
    let y = 0
    for (const w of waves) y += w.w*Math.sin(w.x*x+w.y*z-time*w.z)
    return y*(1+.65*uniforms.rain.value)
  }

  function splash(x,z,power = 1) {
    const t = uniforms.seconds.value
    power = Math.min(2, Math.max(0,power))
    impulses[index].set(x,z,t,power)
    index = (index+1)%impulses.length
    mist.emit(x,height(x,z,t),z,t,power)
  }

  function update(dt,time,player,rain,sun,daylight) {
    uniforms.seconds.value = time
    uniforms.rain.value = rain
    uniforms.sun.value.copy(sun)
    uniforms.daylight.value = daylight
    const {x,y,z} = player.position
    const waterline = height(x,z,time)
    const contact = y <= waterline + .08 && y > -1.65 && ground(x,z) < waterline
    const speed = Math.hypot(player.velocity.x,player.velocity.z)
    if (wet !== contact) {
      splash(x,z,.55 + Math.abs(player.velocity.y)*.17 + .13*speed)
      wet = contact
      nextWake = time+.13
    } else if (contact && speed>.15 && time >= nextWake) {
      splash(x,z,Math.min(.8,.28+.1*speed))
      nextWake = time + Math.max(.12,.32 / speed)
    }
    mist.update(time)
    if (mirror && mirrorReady) {
      uniforms.useMirror.value = camera.position.y > .08
      if (uniforms.useMirror.value && time >= nextMirror) {
        sea.visible = false
        try {
          mirror.render()
        } finally {
          sea.visible = true
        }
        // Keep fractional frame time so a 60 Hz display can average 45 updates.
        nextMirror = (time - nextMirror < mirrorInterval ? nextMirror : time) + mirrorInterval
      }
    }
  }

  function dispose() {
    for (const item of [sea,mist.points]) {
      item.removeFromParent()
      item.geometry.dispose()
      item.material.dispose()
    }
    opaque?.dispose()
    mirror?.dispose()
    uniforms.seaBed.value.dispose()
    uniforms.detail.value.dispose()
  }

  return { update, splash, height, dispose }
}
