// Local movement, in metres and seconds. The arena is an illustrated view,
// so the player can travel within a bounded patch in front of it.
export const LIMIT_X = 4, LIMIT_Z = 4
export const SPEED = 3, SPRINT_SPEED = 5
export const GRAVITY = 20, JUMP_SPEED = 7

export const createMovement = () => ({ x: 0, z: 0, y: 0, vy: 0 })

export function stepMovement(player, dx, dz, sprint, jump, dt) {
  // Preserve partial stick input, but prevent faster diagonal travel.
  const distance = (sprint ? SPRINT_SPEED : SPEED) * dt / Math.max(1, Math.hypot(dx, dz))
  player.x = Math.max(-LIMIT_X, Math.min(LIMIT_X, player.x + dx * distance))
  player.z = Math.max(-LIMIT_Z, Math.min(LIMIT_Z, player.z + dz * distance))

  if (jump && player.y === 0 && player.vy === 0) player.vy = JUMP_SPEED
  player.y += (player.vy - GRAVITY * dt / 2) * dt
  player.vy -= GRAVITY * dt
  if (player.y <= 1e-8 && player.vy <= 0) player.y = player.vy = 0
}

const movementKeys = new Set([
  'KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowLeft', 'ArrowDown',
  'ArrowRight', 'ShiftLeft', 'ShiftRight', 'KeyJ',
])

export function movementControls(root, signal, locked) {
  const player = createMovement()
  const keys = new Set()
  const stick = root.querySelector('.joystick')
  const thumb = stick.querySelector('i')
  const jump = root.querySelector('.jump')
  let pointer = null, centerX, centerY, radius
  let stickX = 0, stickZ = 0, jumpRequested = false

  function requestJump() {
    if (!locked() && player.y === 0) jumpRequested = true
  }
  window.addEventListener('keydown', (e) => {
    if (!movementKeys.has(e.code) || locked() || e.altKey || e.metaKey || e.ctrlKey) return
    e.preventDefault()
    if (e.repeat) return
    if (e.code === 'KeyJ') requestJump()
    else keys.add(e.code)
  }, { signal })
  window.addEventListener('keyup', (e) => keys.delete(e.code), { signal })

  function drag(e) {
    if (e.pointerId !== pointer) return
    const x = e.clientX - centerX, y = e.clientY - centerY
    const divisor = Math.max(radius, Math.hypot(x, y))
    stickX = x / divisor
    stickZ = -y / divisor
    if (Math.hypot(stickX, stickZ) < 0.1) stickX = stickZ = 0
    thumb.style.transform = `translate(${stickX * radius}px,${-stickZ * radius}px)`
  }
  function releaseStick() {
    if (pointer === null) return
    if (stick.hasPointerCapture(pointer)) stick.releasePointerCapture(pointer)
    pointer = null
    stickX = stickZ = 0
    thumb.style.transform = ''
  }
  stick.onpointerdown = (e) => {
    if (e.button !== 0 || pointer !== null || locked()) return
    const bounds = stick.getBoundingClientRect()
    centerX = bounds.left + bounds.width / 2
    centerY = bounds.top + bounds.height / 2
    radius = bounds.width * 0.35
    pointer = e.pointerId
    stick.setPointerCapture(pointer)
    drag(e)
  }
  stick.onpointermove = drag
  stick.onpointerup = stick.onpointercancel = stick.onlostpointercapture = (e) => {
    if (e.pointerId === pointer) releaseStick()
  }
  jump.onpointerdown = (e) => {
    if (e.button === 0) requestJump()
  }
  // Keyboard and assistive technology activation has no pointerdown.
  jump.onclick = (e) => {
    if (e.detail === 0) requestJump()
  }
  function clear() {
    keys.clear()
    jumpRequested = false
    releaseStick()
  }
  function step(dt) {
    if (locked()) clear()
    const x = stickX + (keys.has('KeyD') || keys.has('ArrowRight')) -
      (keys.has('KeyA') || keys.has('ArrowLeft'))
    const z = stickZ + (keys.has('KeyW') || keys.has('ArrowUp')) -
      (keys.has('KeyS') || keys.has('ArrowDown'))
    const sprint = keys.has('ShiftLeft') || keys.has('ShiftRight') ||
      stickX * stickX + stickZ * stickZ > 0.81
    stepMovement(player, x, z, sprint, jumpRequested, dt)
    jumpRequested = false
  }
  return { player, step, clear }
}
