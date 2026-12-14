import { Box3, MathUtils, Ray, Vector3 } from 'three'

const keys = new Set([
  'KeyW', 'KeyS', 'KeyA', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight',
  'KeyC', 'Space', 'KeyE', 'KeyQ', 'ShiftLeft', 'ShiftRight', 'ControlLeft', 'ControlRight',
])

// Keyboard, analog stick and orbit pointers have separate lifetimes so that
// a second finger can jump or look around without taking over movement.
export function controls(root, canvas, signal) {
  const held = new Set()
  const stick = root.querySelector('.pad')
  const cursor = stick.firstElementChild
  const buttons = new Map()
  let stickId, cameraId, center, prevX, prevY, dx = 0, dz = 0
  const input = {
    x: 0, z: 0, yaw: Math.PI, pitch: 0.21, range: 3.55,
    jump: false, interact: false, pulse: false, strafe: false,
  }
  function press(code) {
    if (code === 'Space') input.jump = true
    if (code === 'KeyE') input.interact = true
    if (code === 'KeyQ') input.pulse = true
  }
  function clear() {
    held.clear()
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
    if (!e.repeat) press(e.code)
    held.add(e.code)
  }, { signal })
  window.addEventListener('keyup', e => held.delete(e.code), { signal })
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
    input.strafe = e.button === 2
    prevX = e.clientX
    prevY = e.clientY
  }
  canvas.onpointermove = e => {
    if (e.pointerId !== cameraId) return
    const scale = (e.pointerType === 'touch' ? 5 : 3.5) / Math.min(innerWidth, innerHeight)
    input.yaw -= (e.clientX - prevX) * scale
    input.pitch = MathUtils.clamp(input.pitch + (e.clientY - prevY) * scale, -0.44, 1.08)
    prevX = e.clientX
    prevY = e.clientY
  }
  canvas.onlostpointercapture = () => {
    cameraId = null
    input.strafe = false
  }
  canvas.onwheel = e => {
    input.range = MathUtils.clamp(input.range + e.deltaY * 0.003, 1.8, 6.5)
  }
  function read() {
    const x = dx + (held.has('KeyD') || held.has('ArrowRight')) -
      (held.has('KeyA') || held.has('ArrowLeft'))
    const z = dz + (held.has('KeyW') || held.has('ArrowUp')) -
      (held.has('KeyS') || held.has('ArrowDown'))
    const s = Math.sin(input.yaw), c = Math.cos(input.yaw)
    const length = Math.max(1, Math.hypot(x, z))
    input.x = (z * s - x * c) / length
    input.z = (z * c + x * s) / length
    input.walk = held.has('ControlLeft') || held.has('ControlRight')
    input.sprint = held.has('ShiftLeft') || held.has('ShiftRight') || dx * dx + dz * dz > 0.9
    input.crouch = held.has('KeyC')
    for (const code of buttons.values()) if (code === 'KeyC') input.crouch = true
    return input
  }
  return { input, clear, read }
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
    pivot.lerp(target, distance ? 1 - Math.exp(-dt * 20) : 1)
    ray.origin.copy(pivot)
    ray.direction.set(-sin * Math.cos(pitch), Math.sin(pitch), -cos * Math.cos(pitch))
    let desired = riding ? 6.4 : range + (player.state === 'sprint' ? 0.42 : 0)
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
