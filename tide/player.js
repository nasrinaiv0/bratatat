import { MathUtils, Vector3 } from 'three'
import { createPose } from './pose.js'

const { clamp, damp, lerp } = MathUtils
const radius = 0.28, proneRadius = 1.05, stepHeight = 0.26
const smooth = (t) => MathUtils.smoothstep(t, 0, 1)
const turn = (from, to) => Math.atan2(Math.sin(to - from), Math.cos(to - from))
const overlaps = (b, x, z, r) => x > b.minX - r && x < b.maxX + r &&
  z > b.minZ - r && z < b.maxZ + r

// Find the near/far faces of a ledge along the approach direction. Only an
// explicit jump can initiate a vault. Walking into a wall won't lift the player.
function ledgeAhead(p, dx, dz, boxes, ground, swim) {
  let target, near = 0.92, far = 0
  for (const b of boxes) {
    if (b.maxY <= p.y + stepHeight || b.minY > p.y + 1.8) continue
    let enter = 0, exit = Infinity
    for (const [pos, dir, min, max] of [
      [p.x, dx, b.minX, b.maxX], [p.z, dz, b.minZ, b.maxZ],
    ]) {
      if (Math.abs(dir) < 1e-5) {
        if (pos < min || pos > max) exit = -1
      } else {
        const a = (min - pos) / dir, c = (max - pos) / dir
        enter = Math.max(enter, Math.min(a, c))
        exit = Math.min(exit, Math.max(a, c))
      }
    }
    if (enter < near && exit > enter) {
      target = b
      near = enter
      far = exit
    }
  }
  if (!target || target.maxY - p.y > (swim ? 2.22 : 1.8)) return null

  const vault = target.maxY - p.y < 1.04
  const across = vault && far - near <= 1.1
  const reach = across ? far + radius + 0.12 : near + Math.min(0.43, (far - near) * 0.5)
  const x = p.x + reach * dx, z = p.z + reach * dz
  if (Math.abs(x) > 24 || z > 22 || z < -25) return null
  const y = across ? ground(x, z) : target.maxY
  if (y > target.maxY + stepHeight || y < p.y - 0.55) return null
  // Reject a blocked landing or another wall in the approach.
  for (const b of boxes) {
    if (b === target) continue
    if (b.maxY > y && overlaps(b, x, z, radius)) return null
    if (b.maxY <= p.y + stepHeight) continue
    for (let t = 0.1; t < reach; t += 0.15) {
      if (overlaps(b, p.x + t * dx, p.z + t * dz, radius)) return null
    }
  }
  return {
    from: p.clone(), to: new Vector3(x, y, z), top: target.maxY,
    duration: vault ? 0.62 : 0.98, time: 0, state: vault ? 'vault' : 'climb',
  }
}

export function createPlayer(model, ground, boxes = []) {
  const p = new Vector3(), v = new Vector3()
  const player = {
    position: p, velocity: v, feet: [new Vector3(), new Vector3()],
    yaw: Math.PI, eyeHeight: 1.67, grounded: true, swimming: false, state: 'idle',
    update, reset, ride,
  }
  const pose = createPose(model, player, support, stepHeight)
  let ledge, slide, landing, queue, coyote, previousCrouch, clock

  function reset(x = 0, z = 9, yaw = Math.PI) {
    p.set(x, support(x, z, Infinity, radius), z)
    v.set(0, 0, 0)
    player.swimming = p.y < -1.25
    if (player.swimming) p.y = -1.12
    player.grounded = !player.swimming
    previousCrouch = false
    player.state = player.swimming ? 'swim' : 'idle'
    player.yaw = yaw
    ledge = null
    slide = landing = queue = coyote = clock = 0
    pose(0, 0, 0, 0, true)
  }

  function ride(position, yaw, dt = 1 / 60, state = 'ride', progress = 1) {
    const mount = !['mount','ride','dismount'].includes(player.state)
    if (mount) {
      ledge = null
      slide = landing = queue = coyote = 0
      v.set(0, 0, 0)
    } else if (dt > 0) v.subVectors(position, p).divideScalar(dt)
    clock += dt
    player.yaw = yaw
    p.copy(position)
    player.swimming = player.grounded = false
    player.state = state
    pose(dt, clock, 0, progress, mount)
  }

  // Only include platforms below the current step height. This also lets
  // the foot solver follow the top of a box without snapping up nearby walls.
  function support(x, z, ceiling, r = 0) {
    let floor = ground(x, z)
    for (const b of boxes) {
      if (b.maxY <= ceiling && b.maxY > floor && overlaps(b, x, z, r)) floor = b.maxY
    }
    return floor
  }

  function moveAxis(axis, other, dt, min, max, clearance) {
    const velocity = v[axis]
    if (!velocity) return
    let next = clamp(p[axis] + velocity * dt, min, max)
    for (const b of boxes) {
      if (b.maxY <= p.y + (player.grounded ? stepHeight : 0)) continue
      const lo = axis === 'x' ? b.minX : b.minZ
      const hi = axis === 'x' ? b.maxX : b.maxZ
      const cross = axis === 'x' ? b.minZ : b.minX
      const end = axis === 'x' ? b.maxZ : b.maxX
      if (other <= cross - clearance || other >= end + clearance) continue
      if (velocity > 0 && p[axis] <= lo - clearance + 1e-6) next = Math.min(next, lo - clearance)
      if (velocity < 0 && p[axis] >= hi + clearance - 1e-6) next = Math.max(next, hi + clearance)
    }
    v[axis] = (next - p[axis]) / dt
    p[axis] = next
  }

  function traverse(dt) {
    ledge.time += dt
    const t = Math.min(1, ledge.time / ledge.duration)
    const lifting = ledge.state === 'climb'
    const rise = lifting ? 0.61 : 0.34
    // Raise the hips clear of the ledge before crossing its leading face.
    const travel = smooth((t - rise * 0.68) / (0.96 - rise * 0.68))
    const apex = ledge.top + (lifting ? 0.13 : 0.24)
    const height = t < rise ? lerp(ledge.from.y, apex, smooth(t / rise))
      : lerp(apex, ledge.to.y, smooth((t - rise) / (1 - rise)))
    v.copy(p)
    p.lerpVectors(ledge.from, ledge.to, travel)
    p.y = height
    v.subVectors(p, v).divideScalar(dt)
    player.state = ledge.state
    player.grounded = t === 1
    if (player.grounded) {
      landing = 0.19
      player.state = 'land'
      ledge = null
    }
    pose(dt, clock, landing, t)
  }

  function update(dt, input) {
    if (dt <= 0) return
    clock += dt
    if (ledge) return traverse(dt)

    const { x = 0, z = 0 } = input
    const length = Math.hypot(x, z)
    const swim = player.swimming
    const onGround = player.grounded
    // Reserve enough space to turn a horizontal body, including the boots.
    // In tight cover the player can still move out in a crouch.
    const lower = input.prone && onGround
    const prone = lower && !boxes.some(b => b.maxY > p.y + stepHeight &&
      overlaps(b, p.x, p.z, proneRadius - 1e-6))
    const crouch = input.crouch || lower
    const clearance = prone ? proneRadius : radius
    landing = Math.max(0, landing - dt)
    slide = Math.max(0, slide - dt)
    queue = input.jump ? 0.12 : Math.max(0, queue - dt)
    coyote = onGround ? 0.1 : Math.max(0, coyote - dt)
    if (lower) queue = slide = 0
    else if (onGround && crouch && !previousCrouch && Math.hypot(v.x, v.z) > 4.1) slide = 0.62
    previousCrouch = crouch

    if (length || input.strafe) {
      const desired = input.strafe && Number.isFinite(input.yaw) ? input.yaw : Math.atan2(x, z)
      const maxTurn = dt * (slide ? 1.5 : prone ? 2.6 : swim ? 4 : 10)
      player.yaw += clamp(turn(player.yaw, desired), -maxTurn, maxTurn)
    }
    if (queue && (coyote || (swim && p.y > -1.34))) {
      coyote = queue = slide = landing = 0
      if (length > 0.1) ledge = ledgeAhead(p, x / length, z / length, boxes, ground, swim)
      player.grounded = false
      if (ledge) {
        player.swimming = false
        return traverse(dt)
      }
      if (!swim) v.y = 5.65
    }

    const speed = swim ? (input.sprint ? 2.6 : 1.7) : prone ? 0.84 : crouch ? 1.35
      : input.walk ? 1.65 : input.sprint ? 6.25 : 3.55
    const rate = swim ? 5 : onGround ? 14 : 2.5
    if (slide) {
      const brake = Math.exp(-2.2 * dt)
      v.x *= brake
      v.z *= brake
    } else {
      const scale = speed / Math.max(1, length)
      v.x = damp(v.x, x * scale, rate, dt)
      v.z = damp(v.z, z * scale, rate, dt)
    }
    moveAxis('x', p.z, dt, -24, 24, clearance)
    moveAxis('z', p.x, dt, -25, 22, clearance)
    const floor = support(p.x, p.z, p.y + (player.grounded ? stepHeight : 0.001), radius)
    // Hysteresis keeps the gait stable along the shoreline. The spring
    // keeps the face above the waterline unless a dive has been requested.
    player.swimming = swim ? floor < -1.04 : floor < -1.25 && p.y < -0.98
    if (player.swimming) {
      const target = crouch ? Math.max(floor + 0.18, -3.35) : -1.12 + 0.035 * Math.sin(clock * 3)
      v.y = clamp(v.y + ((target - p.y) * 42 - v.y * 12) * dt, -2.5, 2.5)
      p.y = Math.max(floor, p.y + v.y * dt)
      player.grounded = false
      coyote = slide = landing = 0
      player.state = crouch || p.y < -1.38 ? 'dive' : 'swim'
    } else {
      const gravity = 16
      p.y += (v.y - gravity * dt / 2) * dt
      v.y -= gravity * dt
      if (p.y <= floor || (player.grounded && p.y - floor < stepHeight)) {
        if (!onGround && v.y < -2.1) landing = 0.19
        player.grounded = true
        p.y = floor
        v.y = 0
      } else {
        player.grounded = false
        slide = 0
      }
      const actual = Math.hypot(v.x, v.z)
      player.state = !player.grounded ? v.y > 0 ? 'jump' : 'fall'
        : landing > 0 ? 'land' : slide > 0 ? 'slide'
        : prone ? (actual < 0.08 ? 'prone' : 'crawl') : crouch ? 'crouch'
        : actual < 0.12 ? 'idle' : actual < 2 ? 'walk' : actual < 4.5 ? 'run' : 'sprint'
    }
    pose(dt, clock, landing, 0, false, input.pulse || input.interact)
  }
  reset()
  return player
}
