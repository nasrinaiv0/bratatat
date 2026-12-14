// Deterministic arena rules shared by the canvas simulation and the match server.
// All times are milliseconds since the start of this particular duel.
import { LIMIT_X, LIMIT_Z, GRAVITY, JUMP_SPEED } from './arcade/movement.js'

export const DUEL = {
  duration: 45000, interval: 750, lifetime: 3200, grace: 800,
  capacity: 24, cooldown: 110, recharge: 950, points: 100,
}

const clamp = (v, min, max) => Math.max(min, Math.min(max, v))

export function flightPath(seed, id) {
  const random = n => {
    const r = Math.sin((id + 1) * 39.41 + seed * 13 + n * 6.912) * 41318.126
    return r - Math.floor(r)
  }
  return { x: 0.16 + random(0) * 0.68, y: 0.24 + random(1) * 0.42, phase: random(2) * 6.28 }
}

export function projectDrone(d, elapsed, W, H, shiftX, shiftY, push) {
  const age = Math.min(1, (elapsed - d.born) / d.life)
  const depth = 1 + 0.65 * age
  const zoom = 1 / (1 - push * 0.022 * depth)
  const x =
    (d.x +
      Math.sin(age * (d.swift ? 9 : 5) + d.phase) *
        (d.swift ? 0.145 : d.boss ? 0.21 : 0.075)) *
    W
  const y = (d.y + Math.cos(age * 6 + d.phase) * 0.055) * H
  const r =
    clamp(Math.min(W, H) * 0.11, 46, 120) *
    (0.7 + 0.55 * age) * zoom *
    (d.boss ? 1.85 : d.armored ? 1.15 : d.swift ? 0.87 : 1)
  const projectedX = W / 2 + (x - W / 2 + shiftX * 0.024 * depth) * zoom
  const projectedY = H / 2 + (y - H / 2 + shiftY * 0.067 * depth) * zoom
  d.screenX = clamp(projectedX, r + 8, W - r - 8)
  d.screenY = clamp(projectedY, Math.min(H * 0.33, 80 + r * 0.45), H * 0.74)
  d.r = r
  d.age = age
}

export function closestDrone(drones, x, y, bonus) {
  let best = Infinity, target
  for (const d of drones) {
    const dist = Math.hypot(x - d.screenX, (y - d.screenY) * 1.38)
    if (dist < d.r * 0.95 + 12 + bonus && dist < best) {
      best = dist
      target = d
    }
  }
  return target
}

// Each player gets the same set of targets with independent destruction state.
// Only the server resolves which of the live drones an input selects.
export function duelPlayer(seed) {
  const targets = Array.from({ length: DUEL.duration / DUEL.interval }, (_, id) => ({
    ...flightPath(seed, id), born: id * DUEL.interval, life: DUEL.lifetime,
  }))
  let score = 0, next = 0, charges = DUEL.capacity, last = 0
  const live = []
  return {
    get score() { return score },
    resolve(input, received) {
      const { t, x, y, w, h, shiftX, shiftY, push, charge } = input
      if (!Number.isFinite(t) || t < last || t >= DUEL.duration ||
        received < 0 || received - t > DUEL.grace || t > received + 20) return false
      // The player may recharge during the preceding action’s cooldown.
      if (charge === true) {
        if (charges === DUEL.capacity) return false
        last = t
        next = t + DUEL.recharge
        charges = DUEL.capacity
        return false
      }
      if (t < next || ![x, y, w, h, shiftX, shiftY, push].every(Number.isFinite) ||
        w < 1 || w > 16384 || h < 1 || h > 16384 ||
        x < 0 || x > w || y < 0 || y > h || Math.abs(shiftX) > LIMIT_X * w ||
        shiftY < 0 || shiftY > (JUMP_SPEED ** 2 / (2 * GRAVITY) + 1e-6) * h ||
        Math.abs(push) > LIMIT_Z) return false
      last = t
      next = t + DUEL.cooldown
      if (--charges === 0) {
        next = t + DUEL.recharge
        charges = DUEL.capacity
      }
      live.length = 0
      const first = Math.max(0, Math.floor((t - DUEL.lifetime) / DUEL.interval) + 1)
      for (let i = first; i <= Math.floor(t / DUEL.interval); i++) {
        const d = targets[i]
        if (!d || d.removed) continue
        projectDrone(d, t, w, h, shiftX, shiftY, push)
        live.push(d)
      }
      const target = closestDrone(live, x, y, 0)
      if (!target) return false
      target.removed = true
      score += DUEL.points
      return true
    },
  }
}
