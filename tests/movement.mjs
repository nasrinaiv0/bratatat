import assert from 'node:assert/strict'
import {
  createMovement, stepMovement, SPEED, SPRINT_SPEED,
  GRAVITY, JUMP_SPEED, LIMIT_X, LIMIT_Z,
} from '../arcade/movement.js'

function near(actual, expected) {
  assert.ok(Math.abs(actual - expected) < 1e-8, `${actual} ≠ ${expected}`)
}

assert.ok(SPRINT_SPEED > SPEED && SPEED > 0)
for (const hz of [30, 60, 120]) {
  // Compare the same elapsed time at three frame rates.
  function move(player, seconds, dx, dz, sprint = false) {
    for (let i = 0; i < Math.round(seconds * hz); i++)
      stepMovement(player, dx, dz, sprint, false, 1 / hz)
  }
  const player = createMovement()
  move(player, 0.2, 1, 0)
  near(player.x, SPEED * 0.2)
  move(player, 0.2, 0, -1, true)
  near(player.z, -SPRINT_SPEED * 0.2)
  move(player, 0.2, -0.5, 0)
  near(player.x, SPEED * 0.1)

  const diagonal = createMovement()
  move(diagonal, 0.2, -1, 1)
  near(diagonal.x, -SPEED * 0.2 / Math.SQRT2)
  near(diagonal.z, -diagonal.x)
  for (const sign of [-1, 1]) {
    move(player, 4, sign, -sign, true)
    near(player.x, sign * LIMIT_X)
    near(player.z, -sign * LIMIT_Z)
  }

  const jumper = createMovement()
  const flightFrames = Math.round(2 * JUMP_SPEED / GRAVITY * hz)
  for (let i = 0; i < flightFrames; i++) {
    // Request a second jump in midair. The original arc must be unchanged.
    stepMovement(jumper, 0, 0, false, i === 0 || i === hz / 5, 1 / hz)
    const t = (i + 1) / hz
    near(jumper.y, Math.max(0, JUMP_SPEED * t - GRAVITY * t * t / 2))
  }
  assert.equal(jumper.y, 0)
  assert.equal(jumper.vy, 0)
  stepMovement(jumper, 0, 0, false, true, 1 / hz)
  assert.ok(jumper.y > 0, 'A new jump should work after landing')
}
console.log('Movement speed, diagonal travel, boundaries and jumps passed at 30, 60 and 120 Hz')
