import {
  Mesh, MeshBasicMaterial, PerspectiveCamera, PlaneGeometry, Scene, Vector3, WebGLRenderer, MathUtils,
} from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { ArrowUp, ChevronUp, CloudSun, Pause, Radio, Scan, Waves, Smile, Zap, Crosshair, RotateCw, Shield, ArrowDown } from 'lucide'
import { asset } from '../assets.js'
import { createArcade } from './arcade.js'
import { emotes } from './gestures.js'
import { createCoast } from './coast.js'
import { controls, follow } from './controls.js'
import { expedition } from './expedition.js'
import { pipeline } from './pipeline.js'
import { createPlayer } from './player.js'
import { createWater } from './water.js'
import { createWeather } from './weather.js'

const conditions = ['Auto', 'Clear', 'Rain', 'Night']
const step = 1 / 60
const set = (el, value) => { if (el.textContent !== value) el.textContent = value }

function display(root, icon, pause) {
  root.className = 'tide'
  root.innerHTML = `<canvas aria-label="Tidebreak • drag to look around"></canvas>
    <div class="mission">
      <button class="square" aria-label="Pause">${icon(Pause)}</button>
      <div><small>Tidebreak &nbsp; / &nbsp; <span>0 of 3</span></small><strong>Link shore relay</strong></div>
      <button class="condition" aria-label="Change weather">${icon(CloudSun)}<span>Auto</span></button>
    </div>
    <div class="bearing">${icon(ArrowUp,19)} <b></b></div>
    <div class="readout"><span>VOLT</span> <b></b></div>
    <div class="pad" aria-label="Move"><i></i></div>
    <div class="actions">
      <button data-key="KeyZ" aria-label="Prone">${icon(ArrowDown)}</button>
      <button data-key="KeyQ" aria-label="Survey pulse">${icon(Scan)}</button>
      <button data-key="KeyC" aria-label="Crouch or dive">${icon(Waves)}</button>
      <button data-key="Space" aria-label="Jump or climb">${icon(ChevronUp, 30)}</button>
    </div>
    <div class="pulse-tools">
      <button data-key="KeyG" aria-label="Emotes" title="Emotes (G)">${icon(Smile,20)}<kbd>G</kbd></button>
      <button data-key="KeyF" aria-label="Toggle pulse" title="Toggle pulse (F)">${icon(Zap,20)}<kbd>F</kbd></button>
      <button data-key="KeyR" aria-label="Reload" title="Reload (R)" hidden>${icon(RotateCw,17)}<span></span></button>
    </div>
    <div class="triggers" hidden>
      <button data-key="KeyX" aria-label="Focus">${icon(Crosshair,20)}</button>
      <button data-key="KeyV" aria-label="Tag">${icon(Zap,24)}</button>
    </div>
    <div class="vitals">${icon(Shield,16)}<b>100</b></div>
    <div class="reticle" hidden></div><div class="impact"></div>
    <div class="emotes" role="group" aria-label="Emotes" hidden>
      ${emotes.map((name,i) => `<button style="--step:${i}" data-key="Digit${i+1}"><kbd>${i+1}</kbd>${name}</button>`).join('')}
      <button aria-label="Close emotes" data-key="KeyG">${icon(Smile,24)}</button>
    </div>
    <div class="guide"></div>
    <button class="link" data-key="KeyE" hidden>${icon(Radio,20)}<kbd>E</kbd><span></span></button>`
  const get = s => root.querySelector(s)
  get('.square').onclick = pause
  const label = get('.mission strong'), count = get('.mission small span')
  const state = get('.readout b'), action = get('.link'), prompt = get('.link span')
  const bearing = get('.bearing'), arrow = get('.bearing svg'), distance = get('.bearing b')
  const guide = get('.guide')
  const charge = get('[data-key=KeyR]'), pulse = get('[data-key=KeyF]')
  const energy = get('.vitals b'), reticle = get('.reticle'), hit = get('.impact')
  const triggers = get('.triggers'), rounds = charge.querySelector('span')
  const touch = matchMedia('(any-pointer:coarse)').matches
  return {
    canvas: get('canvas'), condition: get('.condition'),
    update(task, player, input, time, game) {
      const site = task.destination
      if (!site) return
      set(label, 'Link ' + site.name.toLowerCase())
      set(count, task.index + ' of 3')
      set(state, game.down ? 'Rebooting' : game.emote || player.state)
      set(energy, game.health.toString())
      hit.style.opacity = game.down ? .95 : game.hurt * 2
      pulse.classList.toggle('selected',game.equipped)
      pulse.setAttribute('aria-pressed', String(game.equipped))
      triggers.hidden = reticle.hidden = charge.hidden = !game.visible
      reticle.classList.toggle('tagged',game.hit > 0)
      set(rounds, game.reload ? 'Charging' : game.charge ? game.charge + ' / 12' : 'Reload')
      action.hidden = !task.prompt
      set(prompt, task.prompt)
      const x = site.p.x - player.position.x, z = site.p.z - player.position.z
      bearing.hidden = !!task.prompt && !task.riding
      arrow.style.transform = `rotate(${input.yaw - Math.atan2(x,z)}rad)`
      set(distance, Math.ceil(Math.hypot(x, z)) + ' m')
      const tips = touch ? 'Move with the left pad • Drag to look' :
        'WASD move   ·   Shift sprint   ·   Space jump   ·   Drag to look'
      let text = time < 9 ? tips : ''
      if (task.index === 1) text = touch ? 'Reach the end of the pier' : 'Reach the pier • Jump at an edge to climb'
      if (task.index === 2) text = touch ? 'Swim to the relay • Hold ≋ to dive' : 'Swim to the relay • Hold C to dive'
      if (task.riding) text = touch ? 'Steer with the left pad' : 'WASD steer   ·   Q survey pulse'
      if (!touch && game.visible) text = game.charge ? 'Hold X to focus   ·   V to tag   ·   R to reload' : 'R to recharge'
      if (game.down) text = 'Shield depleted • Rebooting'
      set(guide, task.prompt ? '' : text)
    },
  }
}

function disposeScene(scene) {
  const objects = new Set()
  scene.traverse(object => {
    if (object.isInstancedMesh) objects.add(object)
    if (object.skeleton) objects.add(object.skeleton)
    if (object.geometry) objects.add(object.geometry)
    if (!object.material) return
    objects.add(object.material)
    for (const value of Object.values(object.material)) if (value?.isTexture) objects.add(value)
  })
  for (const resource of objects) {
    resource.dispose()
    if (resource.isTexture) resource.image?.close?.()
  }
}

function equipment(model, level) {
  const near = model.getObjectByName('Volt_LOD0'), far = model.getObjectByName('Volt_LOD1')
  model.getObjectByName('COL_Volt').visible = false
  const finishes = new Map()
  model.traverse(part => {
    if (!part.isMesh) return
    part.castShadow = part.receiveShadow = true
    if (part.material.map) {
      part.material.map.anisotropy = [1, 2, 4, 8, 8, 8][level]
      finishes.set(part.material, part.material.roughness)
    }
  })
  let wet = 0
  return (player, camera, weather, dt) => {
    const distance = camera.position.distanceTo(player.position)
    far.visible = level === 0 || distance > 5.2
    near.visible = !far.visible
    wet = player.swimming ? 1 : Math.max(weather.wet, wet - dt * 0.05)
    for (const [material, dry] of finishes) material.roughness = dry * (1 - wet * 0.55)
  }
}

// A terrain-aligned contact patch for the sand, including on Low.
function contact(scene, ground) {
  const patch = new Mesh(new PlaneGeometry(1.3, 1.04), new MeshBasicMaterial({
    color: 0x171621, transparent: true, depthWrite: false,
  }))
  patch.material.onBeforeCompile = shader => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <opaque_fragment>', `
      diffuseColor.a *= pow(max(0., 1. - length(vUv-.5)*2.), 1.8);
      #include <opaque_fragment>`)
  }
  patch.material.defines = { USE_UV: '' }
  scene.add(patch)
  const normal = new Vector3()
  return player => {
    const {x, y, z} = player.position, floor = ground(x,z)
    patch.visible = floor >= -0.05 && y - floor < 0.6
    if (!patch.visible) return
    patch.position.set(x,floor + 0.022,z)
    normal.set(ground(x-.12,z) - ground(x+.12,z), .24, ground(x,z-.12) - ground(x,z+.12))
    patch.lookAt(normal.add(patch.position))
    patch.material.opacity = 0.7 * Math.max(0, 1 - (y - floor) / 0.6)
  }
}

export async function loadVolt() {
  return (await new GLTFLoader().loadAsync(asset('volt','glb'))).scene
}

export function startTide({ root, model, state, icon, pause, finish, cue }) {
  const level = state.graphics
  const hud = display(root, icon, pause)
  const { canvas } = hud
  const renderer = new WebGLRenderer({ canvas, antialias: level === 1, powerPreference: 'high-performance' })
  renderer.info.autoReset = false
  const controller = new AbortController()
  const scene = new Scene()
  const camera = new PerspectiveCamera(53, 1, 0.065, 260)
  const weather = createWeather(scene, renderer, level)
  const output = pipeline(renderer, camera, level)
  const coast = createCoast(scene, level)
  const water = createWater(scene, renderer, camera, coast.ground, level)
  const game = createArcade(scene,model,camera,coast,water,cue)
  const player = createPlayer(model, coast.ground, coast.boxes)
  const suit = equipment(model, level)
  const shadow = contact(scene, coast.ground)
  const followPlayer = follow(camera, coast.ground, coast.boxes)
  const task = expedition(scene, water, coast, cue)
  const keys = controls(root, canvas, controller.signal)
  scene.add(model)
  hud.condition.onclick = () => {
    weather.mode = (weather.mode + 1) % conditions.length
    set(hud.condition.querySelector('span'), conditions[weather.mode])
  }

  let frame, previous, stopped = false, time = 0, accumulator = 0
  let scale = 1, count = 0, duration = 0
  const budget = [0.51, 0.92, 1.65, 2.56, 3.32, 4.15][level] * 1e6
  function resize() {
    const ratio = Math.min(devicePixelRatio, Math.sqrt(budget / (innerWidth * innerHeight)))
    camera.aspect = innerWidth / innerHeight
    camera.updateProjectionMatrix()
    renderer.setSize(Math.floor(innerWidth * ratio * scale), Math.floor(innerHeight * ratio * scale), false)
  }
  function sample(delta) {
    duration += delta
    if (++count < 18 || duration < 0.6) return
    const fps = count / duration
    const target = level < 2 ? 30 : 60
    const adjusted = MathUtils.clamp(scale + (fps < target * .84 ? -.11 : fps > target * .96 ? .035 : 0), .58, 1)
    canvas.dataset.fps = fps.toFixed(1)
    canvas.dataset.draws = renderer.info.render.calls
    canvas.dataset.triangles = renderer.info.render.triangles
    if (adjusted !== scale) {
      scale = adjusted
      resize()
    }
    count = duration = 0
  }
  function draw(now) {
    if (stopped) return
    const delta = previous == null ? step : Math.max(0, (now - previous) / 1000)
    previous = now
    const dt = Math.min(delta, .15)
    accumulator += dt
    const input = keys.read(dt)
    while (accumulator >= step) {
      time += step
      game.prepare(input,player)
      task.update(step, time, player, input)
      game.update(step,time,player,task,input)
      keys.consume()
      accumulator -= step
    }
    if (task.done) {
      finish(time)
      return
    }
    renderer.info.reset()
    followPlayer(player, input, dt, task.riding)
    weather.update(dt, time, camera, player.position)
    coast.update(dt, time, weather.rain, weather.daylight)
    shadow(player)
    suit(player, camera, weather, dt)
    water.update(dt, time, player, weather.rain, weather.sun, weather.daylight)
    output.render(scene, time, weather.underwater)
    hud.update(task, player, input, time, game)
    if (time > 1) sample(delta)
    frame = requestAnimationFrame(draw)
  }
  root.hidden = false
  window.addEventListener('resize', resize, { signal: controller.signal })
  resize()
  frame = requestAnimationFrame(draw)
  return {
    pause() {
      stopped = true
      keys.clear()
      cancelAnimationFrame(frame)
    },
    resume() {
      previous = undefined
      stopped = false
      frame = requestAnimationFrame(draw)
    },
    destroy() {
      this.pause()
      controller.abort()
      weather.dispose()
      water.dispose()
      output.dispose()
      disposeScene(scene)
      renderer.dispose()
      renderer.forceContextLoss()
      root.hidden = true
      root.className = ''
      root.replaceChildren()
    },
  }
}
