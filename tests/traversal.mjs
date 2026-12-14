import assert from 'node:assert/strict'
import { PerspectiveCamera, Quaternion, Scene, Vector3 } from 'three'
import { createCoast } from '../tide/coast.js'
import { createPlayer } from '../tide/player.js'
import { follow } from '../tide/controls.js'
import { expedition } from '../tide/expedition.js'
import { loadRig, recordTakes } from '../tools/blender/motion.mjs'

function near(actual, wanted, tolerance = 1e-6) {
  assert.ok(Math.abs(actual - wanted) < tolerance, `${actual} ≠ ${wanted}`)
}

function step(actor, frames, input = {}) {
  for (let i = 0; i < frames; i++) actor.update(1 / 60, input)
}

const flat = () => 0
const forward = { z: -1 }
const sprint = { ...forward, sprint: true }
for (const hz of [30, 60, 120]) {
  const actor = createPlayer(null, flat)
  const states = new Set()
  for (let i = 0; i < hz; i++) {
    // A second mid-air jump must leave the ballistic arc unchanged.
    actor.update(1 / hz, { jump: i === 0 || i === hz / 5 })
    const t = (i + 1) / hz
    near(actor.position.y, Math.max(0, 5.65 * t - 8 * t * t))
    states.add(actor.state)
  }
  assert.deepEqual([...states], ['jump', 'fall', 'land', 'idle'])
  assert.equal(actor.grounded, true)
  for (const [state, input, speed] of [
    ['walk', { walk: true }, 1.65], ['run', {}, 3.55], ['sprint', { sprint: true }, 6.25],
  ]) {
    for (let i = 0; i < hz; i++) actor.update(1 / hz, { x: 1, z: 1, ...input })
    assert.equal(actor.state, state)
    near(actor.velocity.length(), speed, 1e-5)
  }
}

const runner = createPlayer(null, flat)
step(runner, 60, sprint)
step(runner, 1, { crouch: true })
assert.equal(runner.state, 'slide')
const entrySpeed = runner.velocity.length()
step(runner, 20, { crouch: true })
assert.ok(runner.velocity.length() < entrySpeed && runner.velocity.z < 0)
step(runner, 35, { crouch: true })
assert.equal(runner.state, 'crouch')
assert.ok(runner.eyeHeight < 1.4)
step(runner, 60, { x: 1, strafe: true, yaw: Math.PI })
near(runner.yaw, Math.PI)
assert.ok(runner.velocity.x > 3)
step(runner, 1, { x: -1 })
assert.ok(runner.yaw > Math.PI && runner.yaw - Math.PI <= 10 / 60 + 1e-6)
for (const sign of [1, -1]) {
  step(runner, 750, { x: sign, z: -sign, sprint: true })
  near(runner.position.x, 24 * sign)
  near(runner.position.z, sign > 0 ? -25 : 22)
}

// Going prone takes priority over all standing inputs. A horizontal body
// needs clearance ahead and behind to turn at a wall.
const cover = { minX: -1, maxX: 1, minY: 0, maxY: 1.4, minZ: 5, maxZ: 6 }
const scout = createPlayer(null, flat, [cover])
const prone = { prone: true }
const crawl = { ...sprint, ...prone, crouch: true }
step(scout, 60, { ...crawl, jump: true })
assert.equal(scout.state, 'crawl')
assert.ok(scout.grounded)
near(scout.velocity.length(), .84, 1e-5)
step(scout, 125, crawl)
assert.equal(scout.state, 'prone')
assert.ok(scout.position.z >= cover.maxZ + 1)
step(scout, 30, forward)
step(scout, 30, prone)
assert.equal(scout.state, 'crouch')
scout.reset()
step(scout, 25, prone)
assert.equal(scout.state, 'prone')
step(scout, 40)
assert.ok(scout.eyeHeight > 1.6 && scout.state === 'idle')
step(scout, 1, { jump: true })
step(scout, 8, prone)
assert.equal(scout.state, 'jump')
const swimmer = createPlayer(null, () => -4)
step(swimmer, 25, prone)
assert.equal(swimmer.state, 'swim')

// Exercise the actual coastal collision boxes, including the swim-to-pier exit.
const { ground, boxes } = createCoast(new Scene(), 0)
const actor = createPlayer(null, ground, boxes)
actor.reset(-5.5, 7.5)
step(actor, 90, forward)
assert.ok(actor.position.z >= 6.825 + .28 - 1e-6)
assert.equal(actor.grounded, true)
for (const [x, z, direction, action] of [
  [-5.5, 7.5, -1, 'vault'], [-8, 9.1, -1, 'climb'], [7, -11.6, 1, 'climb'],
]) {
  actor.reset(x, z)
  const states = new Set()
  for (let i = 0; i < 80; i++) {
    const previous = actor.position.clone()
    actor.update(1 / 60, i === 0 ? { jump: true, z: direction } : {})
    assert.ok(actor.position.distanceTo(previous) < .16, action + ' must move continuously')
    states.add(actor.state)
  }
  assert.deepEqual([...states], [action, 'land', 'idle'])
  assert.ok(actor.grounded && !actor.swimming)
  if (action === 'vault') {
    assert.ok(actor.position.z < 5.975)
    near(actor.position.y, ground(x, actor.position.z))
  } else near(actor.position.y, direction > 0 ? .8 : ground(-8, 8) + 1.45)
}

actor.reset()
step(actor, 235, sprint)
assert.ok(actor.swimming && !actor.grounded)
step(actor, 120, { crouch: true })
assert.equal(actor.state, 'dive')
near(actor.position.y, -3.35, .01)
step(actor, 120)
assert.equal(actor.state, 'swim')
near(actor.position.y, -1.12, .05)
step(actor, 360, { z: 1, sprint: true })
assert.ok(actor.grounded && !actor.swimming)
const deck = new Vector3(2, .33, -3)
actor.ride(deck, .8)
assert.equal(actor.state, 'ride')
assert.equal(actor.velocity.length(), 0)
actor.ride(deck.add(new Vector3(.1, 0, 0)), 1.2)
near(actor.velocity.x, 6)
near(actor.yaw, 1.2)
near(actor.position.distanceTo(deck), 0)

// Follow camera must pull in before the tall crate and ease back out.
actor.reset(-8, 9.7)
const camera = new PerspectiveCamera()
const track = follow(camera, ground, boxes)
track(actor, { yaw: 0, pitch: 0, range: 4 }, 1 / 60)
assert.ok(camera.position.z >= 8.725 && camera.position.z < actor.position.z)
track(actor, { yaw: Math.PI, pitch: 0, range: 4 }, 1 / 60)
assert.ok(camera.position.z > actor.position.z && camera.position.z < actor.position.z + 3)

// Exercise relay progression, skimmer mounting, buoyancy, wake and dismount.
// A fixed water elevation isolates vehicle dynamics from shader time.
const splashes = []
const water = { height: () => .08, splash: (...args) => splashes.push(args) }
const mission = expedition(new Scene(), water, { ground, boxes }, () => {})
let time = 0
function tick(input) {
  time += 1 / 60
  mission.update(1 / 60, time, actor, { x: 0, z: 0, ...input })
}
actor.reset(3.82, -5.8)
tick({ interact: true })
assert.ok(mission.riding && actor.state === 'mount')
for (let i = 0; i < 35; i++) {
  const from = actor.position.clone()
  tick({})
  assert.ok(actor.position.distanceTo(from) < .13)
}
assert.equal(actor.state, 'ride')
for (let i = 0; i < 80; i++) tick(forward)
assert.ok(actor.position.z < -9 && splashes.length > 0)
near(actor.position.y, .08 + .33, .002)
tick({ interact: true })
assert.equal(actor.state,'dismount')
for (let i = 0; i < 35; i++) tick({})
assert.ok(!mission.riding && actor.swimming)
for (let i = 0; i < 3; i++) {
  const { x, z } = mission.destination.p
  actor.reset(x, z)
  if (i === 2) {
    tick({ interact: true })
    assert.equal(mission.index, i, 'Submerged relay requires a dive')
    for (let j = 0; j < 100; j++) tick({ crouch: true })
  }
  tick({ interact: true })
  assert.equal(mission.index, i + 1)
}
assert.ok(mission.done)
console.log('Traversal physics passed at 30, 60 and 120 Hz. Coast, camera and expedition passed at 60 Hz.')

const model = loadRig()
const bones = []
model.traverse(node => { if (node.isBone) bones.push(node) })
assert.equal(bones.length, 19)
const joint = name => model.getObjectByName(name)
const position = name => joint(name).getWorldPosition(new Vector3())
near(position('Hips').y, 1)
near(position('Head').y, 1.59)
near(position('FootL').y, .132)
const rest = bones.map(b => ({ rotation: b.quaternion.clone(), origin: b.position.clone() }))

// Test solved joint positions, not just the animated foot targets.
const slope = (x, z) => .08 * z + .045 * x
const walker = createPlayer(model, slope)
const planted = [0, 0]
for (let i = 0; i < 180; i++) {
  const previous = walker.feet.map(foot => foot.clone())
  step(walker, 1, { z: -1, walk: true })
  walker.feet.forEach((foot, side) => {
    if (i < 30 || foot.distanceTo(previous[side]) > 1e-6) return
    near(foot.y, slope(foot.x, foot.z))
    const ankle = position(side ? 'FootR' : 'FootL')
    ankle.y -= .132
    near(ankle.distanceTo(foot), 0, .01)
    planted[side]++
  })
}
assert.ok(planted.every(count => count > 35))
walker.reset()
const hand = position('HandR')
step(walker, 1, { interact: true })
step(walker, 10)
assert.ok(position('HandR').distanceTo(hand) > .25)
step(walker, 40)
near(position('HandR').distanceTo(hand), 0, .04)

// Lower smoothly and keep the limbs over a sloped surface. Opposite knees
// must take turns coming forward during the low gait.
walker.reset()
for (let i = 0; i < 40; i++) {
  const before = walker.eyeHeight
  step(walker, 1, prone)
  assert.ok(Math.abs(walker.eyeHeight - before) < .09)
}
assert.ok(walker.eyeHeight < .5)
assert.ok(position('Head').z < walker.position.z - .5)
assert.ok(position('FootL').z > walker.position.z + .75)
const kneeLead = []
for (let i = 0; i < 120; i++) {
  step(walker, 1, crawl)
  kneeLead.push(position('ShinL').z - position('ShinR').z)
  for (const name of ['HandL', 'HandR', 'ShinL', 'ShinR', 'ToeL', 'ToeR']) {
    const { x, y, z } = position(name)
    assert.ok(y > slope(x, z), name + ' above the ground')
  }
}
assert.ok(Math.min(...kneeLead) < -.08 && Math.max(...kneeLead) > .08)

const takes = recordTakes()
assert.ok(Object.keys(takes).length >= 5)
const states = new Set()
for (const samples of Object.values(takes)) {
  assert.ok(samples.length >= 30)
  for (const { rotations, offset, state } of samples) {
    states.add(state)
    assert.equal(offset.length, 3)
    assert.ok(offset.every(Number.isFinite))
    assert.equal(Object.keys(rotations).length, bones.length)
    for (const bone of bones) near(Math.hypot(...rotations[bone.name]), 1)
  }
}
for (const state of ['idle', 'walk', 'run', 'sprint', 'jump', 'fall', 'land', 'slide',
  'crouch', 'prone', 'crawl', 'swim', 'dive', 'ride', 'vault', 'climb']) assert.ok(states.has(state), state)

// Reapply Blender local deltas on the imported bind pose, then compare with
// independent samples from the fixed-step runtime, including a non-axis-aligned arm.
const runtime = loadRig()
const live = createPlayer(runtime, flat)
const samples = takes['Volt | Traversal']
for (let i = 0; i < 80; i++) {
  step(live, 2, i < 15 ? {} : i < 51 ? { ...forward, walk: true } : forward)
  const { rotations, offset } = samples[i]
  bones.forEach((bone, j) => {
    const actual = runtime.getObjectByName(bone.name)
    const rotation = new Quaternion().fromArray(rotations[bone.name]).premultiply(rest[j].rotation)
    near(rotation.normalize().angleTo(actual.quaternion.clone().normalize()), 0)
    if (bone.name === 'Hips') {
      const hip = new Vector3().fromArray(offset).applyQuaternion(rest[j].rotation).add(rest[j].origin)
      near(hip.distanceTo(actual.position), 0)
    }
  })
}
console.log('Volt foot planting, reach, Blender local transforms and all motion states passed')
