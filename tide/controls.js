import { Box3, MathUtils, Ray, Vector3 } from 'three'

import { emotes, remap } from './settings.js'

const keys = new Set([
  'KeyW', 'KeyS', 'KeyA', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight',
  'KeyZ', 'KeyF', 'KeyR', 'KeyG', 'KeyV', 'KeyX', ...emotes.map((_,i) => 'Digit' + (i+1)),
  'KeyC', 'Space', 'KeyE', 'KeyQ', 'ShiftLeft', 'ShiftRight', 'ControlLeft', 'ControlRight',
])

// Keyboard, analog stick and orbit pointers have separate lifetimes so that
// a second finger can jump or look around without taking over movement.
export function controls(root, canvas, signal, state) {
  const sensitivity = state.sensitivity / 100
  const held = new Set()
  const stick = root.querySelector('.pad')
  const cursor = stick.firstElementChild
  const wheel = root.querySelector('.emotes')
  const buttons = new Map()
  let stickId, cameraId, center, prevX, prevY, dx = 0, dz = 0
  const input = {
    fov: state.fov, x: 0, z: 0, yaw: Math.PI, pitch: 0.21, range: 3.55,
    prone: false, aim: false, trigger: false, equip: false, emote: '', reload: false,
    jump: false, interact: false, pulse: false, strafe: false,
  }
  function press(code) {
    if (code === 'Space') input.jump = true
    if (code === 'KeyE') input.interact = true
    if (code === 'KeyQ') input.pulse = true
    if (code === 'KeyF') input.equip = true
    if (code === 'KeyR') input.reload = true
    if (code === 'KeyG') wheel.hidden = !wheel.hidden
    if (code.startsWith('Digit')) {
      input.emote = state.emotes[Number(code.slice(-1))-1]
      wheel.hidden = true
    }
  }
  let firing = false, aiming = false, padMask = 0, tap = false
  function clear() {
    held.clear()
    input.emote = ''
    input.equip = input.prone = input.reload = input.aim = input.trigger = false
    firing = aiming = tap = false
    wheel.hidden = true
    padMask = 0
    buttons.clear()
    stickId = cameraId = null
    dx = dz = 0
    cursor.style.transform = ''
    input.strafe = input.jump = input.interact = input.pulse = false
  }
  window.addEventListener('blur', clear, { signal })
  window.addEventListener('keydown', e => {
    if (!keys.has(e.code) || e.metaKey || e.altKey || document.querySelector('dialog[open]')) return
    e.preventDefault()
    const code = remap(e.code,state)
    if (!e.repeat) press(code)
    held.add(code)
  }, { signal })
  window.addEventListener('keyup', e => held.delete(remap(e.code,state)), { signal })
  for (const button of root.querySelectorAll('[data-key]')) {
    button.onpointerdown = e => {
      button.setPointerCapture(e.pointerId)
      buttons.set(e.pointerId, button.dataset.key)
      press(button.dataset.key)
    }
    button.onlostpointercapture = e => buttons.delete(e.pointerId)
    button.onclick = e => { if (e.detail === 0) press(button.dataset.key) }
  }
  stick.onpointerdown = e => {
    if (stickId != null) return
    stick.setPointerCapture(e.pointerId)
    stickId = e.pointerId
    const r = stick.getBoundingClientRect()
    center = { x: r.left + r.width / 2, y: r.top + r.height / 2, radius: r.width * 0.37 }
    stick.onpointermove(e)
  }
  stick.onpointermove = e => {
    if (stickId !== e.pointerId) return
    const x = e.clientX - center.x, y = center.y - e.clientY
    const length = Math.hypot(x, y)
    dx = length < 5 ? 0 : x / Math.max(length, center.radius)
    dz = length < 5 ? 0 : y / Math.max(length, center.radius)
    cursor.style.transform = `translate(${dx * center.radius}px,${-dz * center.radius}px)`
  }
  stick.onlostpointercapture = () => {
    dx = dz = 0
    stickId = null
    cursor.style.transform = ''
  }
  canvas.oncontextmenu = e => e.preventDefault()
  canvas.onpointerdown = e => {
    if (cameraId != null) return
    cameraId = e.pointerId
    canvas.setPointerCapture(cameraId)
    aiming = e.button === 2
    firing = e.button === 0 && e.pointerType === 'mouse' &&
      root.querySelector('[data-key=KeyF]').getAttribute('aria-pressed') === 'true'
    if (firing) tap = true
    prevX = e.clientX
    prevY = e.clientY
  }
  canvas.onpointermove = e => {
    if (e.pointerId !== cameraId) return
    const scale = sensitivity * (e.pointerType === 'touch' ? 5 : 3.5) / Math.min(innerWidth, innerHeight)
    input.yaw -= (e.clientX - prevX) * scale
    input.pitch = MathUtils.clamp(input.pitch + (e.clientY - prevY) * scale, -0.44, 1.08)
    prevX = e.clientX
    prevY = e.clientY
  }
  canvas.onlostpointercapture = () => {
    cameraId = null
    firing = aiming = false
  }
  canvas.onwheel = e => {
    input.range = MathUtils.clamp(input.range + e.deltaY * 0.003, 1.8, 6.5)
  }
  const padActions = ['Space','KeyC','KeyE','KeyF','KeyG','KeyR']
  const axis = v => Math.abs(v) < .16 ? 0 : Math.sign(v)*(Math.abs(v)-.16)/.84
  function read(dt) {
    const pad = navigator.getGamepads?.()[0]
    let mask = 0, px = 0, pz = 0
    if (pad?.mapping === 'standard') {
      px = axis(pad.axes[0])
      pz = -axis(pad.axes[1])
      input.yaw -= axis(pad.axes[2])*dt*3*sensitivity
      input.pitch = MathUtils.clamp(input.pitch+axis(pad.axes[3])*dt*2*sensitivity, -.44, 1.08)
      pad.buttons.forEach((b,i) => { if (b.pressed) mask |= 1 << i })
      padActions.forEach((action,i) => {
        if (mask & ~padMask & (1 << i)) press(action)
      })
    }
    padMask = mask
    const x = px + dx + (held.has('KeyD') || held.has('ArrowRight')) -
      (held.has('KeyA') || held.has('ArrowLeft'))
    const z = pz + dz + (held.has('KeyW') || held.has('ArrowUp')) -
      (held.has('KeyS') || held.has('ArrowDown'))
    const s = Math.sin(input.yaw), c = Math.cos(input.yaw)
    const length = Math.max(1, Math.hypot(x, z))
    input.x = (z * s - x * c) / length
    input.z = (z * c + x * s) / length
    input.walk = held.has('ControlLeft') || held.has('ControlRight')
    input.sprint = held.has('ShiftLeft') || held.has('ShiftRight') || dx * dx + dz * dz > 0.9
    input.crouch = held.has('KeyC') || !!(mask & 2)
    input.prone = held.has('KeyZ')
    input.aim = aiming || held.has('KeyX') || !!(mask & 64)
    input.trigger = firing || tap || held.has('KeyV') || !!(mask & 128)
    if (mask & 512) input.sprint = true
    for (const code of buttons.values()) {
      if (code === 'KeyC') input.crouch = true
      if (code === 'KeyV') input.trigger = true
      if (code === 'KeyX') input.aim = true
      if (code === 'KeyZ') input.prone = true
    }
    return input
  }
  function consume() {
    tap = input.jump = input.interact = input.pulse = input.reload = input.equip = false
    input.emote = ''
  }
  return { input, clear, read, consume }
}

// Retract immediately at a wall, then ease the camera back to arm's length.
// Keep the near plane above slopes even when orbiting from below the player.
export function follow(camera, ground, boxes) {
  const pivot = new Vector3(), target = new Vector3(), hit = new Vector3()
  const ray = new Ray()
  const obstacles = boxes.map(box => new Box3(
    new Vector3(box.minX, box.minY, box.minZ),
    new Vector3(box.maxX, box.maxY, box.maxZ),
  ).expandByScalar(0.18))
  let distance = 0
  return (player, view, dt, riding) => {
    const { yaw, pitch, range } = view
    const sin = Math.sin(yaw), cos = Math.cos(yaw)
    const dive = player.state === 'dive'
    target.copy(player.position)
    target.y += riding ? 1.6 : player.eyeHeight * 0.73
    if (player.swimming && !dive) target.y = Math.max(0.14, target.y)
    const focus = view.focus
    // Offset the reticle past the shoulder so the relay stays in view.
    const side = riding || player.swimming ? 0 : focus ? .57 : .39
    const sx = target.x - cos * side, sz = target.z + sin * side
    if (!obstacles.some(b => sx > b.min.x && sx < b.max.x && sz > b.min.z &&
        sz < b.max.z && target.y < b.max.y)) {
      target.x = sx
      target.z = sz
    }
    const fov = MathUtils.damp(camera.fov,focus ? (view.fov ?? 53)*.75 : (view.fov ?? 53),14,dt)
    if (Math.abs(camera.fov-fov) > .01) {
      camera.fov = fov
      camera.updateProjectionMatrix()
    }
    pivot.lerp(target, distance ? 1 - Math.exp(-dt * 20) : 1)
    ray.origin.copy(pivot)
    ray.direction.set(-sin * Math.cos(pitch), Math.sin(pitch), -cos * Math.cos(pitch))
    let desired = riding ? 6.4 : focus ? 2.25 : range + (player.state === 'sprint' ? 0.42 : 0)
    for (const box of obstacles) {
      if (ray.intersectBox(box, hit)) desired = Math.min(desired, hit.distanceTo(pivot))
    }
    desired = Math.max(desired, 0.42)
    distance = distance && desired > distance ? MathUtils.damp(distance, desired, 5, dt) : desired
    ray.at(distance, camera.position)
    const p = camera.position
    p.y = Math.max(p.y, ground(p.x, p.z) + 0.24)
    if (!dive) p.y = Math.max(0.26, p.y)
    else if (pivot.y < -0.35) p.y = Math.min(-0.12, p.y)
    camera.lookAt(pivot)
    camera.updateMatrixWorld()
  }
}
