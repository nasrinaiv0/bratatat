import assert from 'node:assert/strict'
import { DUEL, duelPlayer, flightPath, projectDrone } from '../duel.js'

const seed = 701
function input(id, t) {
  const d = { ...flightPath(seed, id), born: id * DUEL.interval, life: DUEL.lifetime }
  const view = { w: 1280, h: 720, shiftX: -450, shiftY: 100, push: 2 }
  projectDrone(d, t, view.w, view.h, view.shiftX, view.shiftY, view.push)
  return { t, x: d.screenX, y: d.screenY, ...view }
}

const player = duelPlayer(seed)
const first = input(0, 40)
assert.equal(player.resolve(first, 900), false)
assert.equal(player.resolve(first, 230), true)
assert.equal(player.resolve(input(0, 360), 490), false)
assert.equal(player.score, DUEL.points)
assert.equal(player.resolve(input(1, 850), 460), false)
assert.equal(player.resolve(input(1, 850), 990), true)
player.resolve({ t: 861, charge: true }, 1001)
assert.equal(player.resolve(input(2, 1640), 1700), false)
assert.equal(player.resolve(input(2, 1811), 1950), true)
assert.equal(player.resolve(input(3, 2250), 2400), true)
assert.equal(player.resolve(input(59, 45000), 45200), false)
assert.equal(player.resolve(input(59, 44990), 45200), true)
assert.equal(player.score, 5 * DUEL.points)

// Replaying a complete flight schedule with variable transport times gives
// the same result for each independent player. At most one point per target.
for (const latency of [0, 100, 350, 700]) {
  const round = duelPlayer(seed)
  for (let i = 0; i < 60; i++) {
    const t = i * DUEL.interval + (i % DUEL.capacity === DUEL.capacity - 1 ? 0 : 250)
    assert.ok(round.resolve(input(i, t), t + latency))
  }
  assert.equal(round.score, 6000)
}

const empty = duelPlayer(seed)
for (let i = 0; i < DUEL.capacity; i++) {
  const t = i * DUEL.cooldown
  assert.equal(empty.resolve({ ...input(0, t), x: 0, y: 0 }, t), false)
}
assert.equal(empty.score, 0)
assert.equal(empty.resolve(input(3, 3000), 3100), false)
assert.equal(empty.resolve(input(4, 3500), 3600), true)
console.log('Duel clock, camera projection, cooldown, recharging, uniqueness and scoring passed')
