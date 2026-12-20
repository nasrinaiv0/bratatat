import {
  DirectionalLight, HemisphereLight, Mesh, OrthographicCamera,
  CanvasTexture, Float32BufferAttribute, RepeatWrapping, MathUtils,
  Scene, WebGLRenderer, SRGBColorSpace, TextureLoader, ACESFilmicToneMapping, AdditiveBlending,
} from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { asset } from '../assets.js'
import { group, materials } from './parts.js'
import { mechs, poseFor, tintProp } from './roster.js'
import { suitTextures } from './operators.js'

// Mottled finish and small scratches shared across the hard surfaces.
function patina() {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 256
  const ctx = canvas.getContext('2d')
  const pixels = ctx.createImageData(256, 256)
  const random = MathUtils.seededRandom
  random(42)
  for (let i = 0; i < pixels.data.length; i += 4) {
    pixels.data.fill(165 + 90 * random(), i, i + 3)
    pixels.data[i + 3] = 255
  }
  ctx.putImageData(pixels, 0, 0)
  for (let i = 0; i < 150; i++) {
    const x = random() * 256, y = random() * 256
    ctx.strokeStyle = i % 3 ? '#1119' : '#fffe'
    ctx.beginPath()
    ctx.moveTo(x, y)
    ctx.lineTo(x + random() * 24 - 12, y + random() * 16)
    ctx.stroke()
  }
  const map = new CanvasTexture(canvas)
  map.wrapS = map.wrapT = RepeatWrapping
  return map
}

// Two broad studio panels reflected in the hard surfaces. Feed their
// radiance into the standard PBR BRDF without a cubemap or extra pass.
function studioPanels(shader) {
  shader.fragmentShader = shader.fragmentShader.replace('#include <normal_fragment_maps>', `
    #include <normal_fragment_maps>
    // Reuse the patina in the roughness channel for fine surface relief.
    float grain = roughnessFactor / max(.001, roughness);
    normal = normalize(normal - .16 * vec3(dFdx(grain), dFdy(grain), 0.));
  `).replace('#include <lights_fragment_maps>', `
    #include <lights_fragment_maps>
    vec3 ray = reflect(-geometryViewDir, geometryNormal);
    float softness = material.roughness * material.roughness;
    float spread = .06 + softness;
    float leftPanel = dot(ray, vec3(-.74, .42, .52));
    float rightPanel = dot(ray, vec3(.89, .09, -.45));
    radiance += (1. - softness) * (
      vec3(1.22, 1.16, 1.08) * smoothstep(.96 - spread, .96, leftPanel)
      + vec3(.72, 1.21, 1.65) * smoothstep(.98 - spread, .98, rightPanel)
    );
    radiance += vec3(.22, .24, .28) * smoothstep(-.35, .25, ray.y);
  `)
}

// Bake the fixed pose once. Draw one mesh per finish instead of issuing
// hundreds of draw calls on every drag.
function model(pose, map) {
  pose.updateMatrixWorld()
  const batches = new Map()
  pose.traverse((part) => {
    if (!part.isMesh) return
    const { geometry, material, matrixWorld } = part
    if (!material.map || material.map === map) geometry.deleteAttribute('uv')
    geometry.applyMatrix4(matrixWorld)
    // Keep the outside facing out when baking mirrored armor.
    if (!geometry.index) {
      geometry.setIndex(Array.from({ length: geometry.attributes.position.count }, (_, i) => i))
    }
    if (matrixWorld.determinant() < 0) geometry.index.array.reverse()
    if (!batches.has(material)) batches.set(material, [])
    batches.get(material).push(geometry)
  })
  const result = group()
  for (const [material, parts] of batches) {
    const geometry = mergeGeometries(parts)
    if (material.map === map) {
      const p = geometry.attributes.position
      const uv = new Float32BufferAttribute(new Float32Array(p.count * 2), 2)
      for (let i = 0; i < p.count; i++)
        uv.setXY(i, (p.getX(i) + p.getZ(i) * 0.6) / 36, (p.getY(i) - p.getZ(i) * 0.7) / 36)
      geometry.setAttribute('uv', uv)
    }
    if (material.vertexColors && material.blending === AdditiveBlending) {
      // The grayscale halo attribute is a radial fade. Apply it to alpha
      // so tone mapping and gamma conversion don't harden its outer edge.
      material.onBeforeCompile = shader => {
        shader.fragmentShader = shader.fragmentShader.replace('#include <color_fragment>', `
          diffuseColor.rgb += vec3(.12 * pow(vColor.r, 8.));
          diffuseColor.a *= smoothstep(0., 1., vColor.r);
        `)
      }
    }
    const mesh = new Mesh(geometry, material)
    mesh.castShadow = mesh.receiveShadow = !material.transparent
    result.add(mesh)
  }
  return result
}

function createViewer() {
  const canvas = document.createElement('canvas')
  const context = canvas.getContext('webgl2', { alpha: true, antialias: true })
  if (!context) return null
  const renderer = new WebGLRenderer({ canvas, context, alpha: true })
  renderer.toneMapping = ACESFilmicToneMapping
  renderer.toneMappingExposure = .96
  const scene = new Scene()
  const camera = new OrthographicCamera(-100, 100, 100, -100, 1, 800)
  camera.position.set(0, 124, 430)
  camera.lookAt(0, 90, 0)
  const map = patina()
  const shared = new Set(Object.values(materials))
  for (const material of shared) {
    if (!material.emissive.getHex()) {
      material.map = material.roughnessMap = map
      material.onBeforeCompile = studioPanels
    }
  }
  const textures = new Map()
  const loader = new TextureLoader()
  let selection, character
  scene.add(new HemisphereLight(0xe7f3ff, 0xc8aea3, 1.1))
  function light(color, power, x, y, z) {
    const lamp = new DirectionalLight(color, power)
    lamp.position.set(x * 40, 90 + y * 40, z * 40)
    lamp.target.position.y = 90
    scene.add(lamp, lamp.target)
    return lamp
  }
  const key = light(0xfff2e5, 3.4, -4, 5, 5)
  renderer.shadowMap.enabled = key.castShadow = true
  Object.assign(key.shadow.camera, { left: -90, right: 90, top: 110, bottom: -110 })
  key.shadow.mapSize.set(1024, 1024)
  key.shadow.normalBias = 0.22
  key.shadow.radius = 2
  light(0xcbdfff, 1.25, 4, 1, 3)
  light(0x8fd4ff, 6, 3, 3, -4)
  light(0xffbc91, 3.2, -3, 1, -4)

  let angle = 0, drag, frame, landscapeLocked
  function draw() {
    frame = null
    if (!character || !canvas.clientWidth || !canvas.clientHeight) return
    character.rotation.y = angle * Math.PI / 180
    renderer.render(scene, camera)
    canvas.setAttribute('aria-busy', 'false')
  }
  function rotate(degrees) {
    angle = (degrees % 360 + 360) % 360
    canvas.setAttribute('aria-valuenow', Math.floor(angle))
    if (frame == null) frame = requestAnimationFrame(draw)
  }
  function resize() {
    const w = canvas.clientWidth, h = canvas.clientHeight
    if (!w || !h) {
      // A match hides the lobby. Release its large multisample buffers
      // without discarding the selected model or its rotation.
      if (canvas.width > 2 || canvas.height > 2) renderer.setSize(1, 1, false)
      return
    }
    // The widest arm reaches 83 units from the pivot at full rotation.
    const scale = Math.min(w / 174, h / 194)
    canvas.parentElement.style.setProperty('--unit', scale + 'px')
    camera.right = w / (2 * scale)
    camera.left = -camera.right
    camera.top = h / (2 * scale)
    camera.bottom = -camera.top
    camera.updateProjectionMatrix()
    // Cap MSAA buffer size on dense phones and large desktops.
    const ratio = Math.min(devicePixelRatio, w < 500 ? 1.5 : 2, Math.sqrt(1600000 / (w * h)))
    if (ratio !== renderer.getPixelRatio()) renderer.setPixelRatio(ratio)
    if (canvas.width !== Math.floor(w * ratio) || canvas.height !== Math.floor(h * ratio))
      renderer.setSize(w, h, false)
    rotate(angle)
  }
  new ResizeObserver(resize).observe(canvas)
  canvas.addEventListener('webglcontextrestored', draw)
  canvas.tabIndex = 0
  canvas.setAttribute('role', 'slider')
  canvas.setAttribute('aria-valuemin', 0)
  canvas.setAttribute('aria-valuemax', 359)
  canvas.onkeydown = (e) => {
    const keys = {
      ArrowLeft: angle - 15, ArrowRight: angle + 15,
      ArrowDown: angle - 15, ArrowUp: angle + 15, Home: 0, End: 359,
    }
    if (!Object.hasOwn(keys, e.key)) return
    e.stopPropagation()
    e.preventDefault()
    rotate(keys[e.key])
  }
  canvas.onpointerdown = (e) => {
    if (!e.isPrimary || e.button !== 0) return
    canvas.setPointerCapture(e.pointerId)
    // The city lobby rotates its entire playing surface on portrait phones.
    const axis = landscapeLocked && innerHeight > innerWidth ? 'clientY' : 'clientX'
    drag = { axis, start: e[axis], angle, id: e.pointerId }
  }
  canvas.onpointermove = (e) => {
    if (drag?.id === e.pointerId)
      rotate(drag.angle + (e[drag.axis] - drag.start) * 360 / Math.min(480, canvas.clientWidth))
  }
  canvas.onlostpointercapture = () => { drag = null }

  // Wait for both views before the first draw. Reuse a sheet if the
  // next operator needs it, and discard uploads for superseded requests.
  async function select(name) {
    const current = selection = { name }
    canvas.setAttribute('aria-label', 'Rotate ' + name + ' in degrees')
    canvas.setAttribute('aria-busy', 'true')
    angle = 0
    if (character) {
      scene.remove(character)
      character.children.forEach(({ geometry, material }) => {
        geometry.dispose()
        if (!shared.has(material)) material.dispose()
      })
      character = null
    }
    const files = suitTextures(name)
    for (const [file, request] of textures) {
      if (files.includes(file)) continue
      textures.delete(file)
      request.then(texture => texture?.dispose())
    }
    for (const file of files) {
      if (textures.has(file)) continue
      const request = loader.loadAsync(asset(file)).then(texture => {
        texture.colorSpace = SRGBColorSpace
        texture.anisotropy = Math.min(2, renderer.capabilities.getMaxAnisotropy())
        return texture
      }).catch(() => null)
      textures.set(file, request)
    }
    const maps = await Promise.all(files.map(file => textures.get(file)))
    if (current !== selection) return
    character = model(poseFor(name, maps), map)
    scene.add(character)
    rotate(angle)
  }

  return (display, name, gun, locked) => {
    landscapeLocked = locked
    drag = null
    if (selection?.name !== name) select(name)
    tintProp(name, gun)
    display.classList.add('turntable')
    display.classList.toggle('mech', mechs.includes(name))
    display.prepend(canvas)
    resize()
  }
}

// Reuse the same canvas and GPU resources across lobby and loadout changes.
let viewer
export function showCharacter(display, name, gun, landscapeLocked = false) {
  if (viewer === undefined) viewer = createViewer()
  if (!viewer) return false
  viewer(display, name, gun, landscapeLocked)
  return true
}
