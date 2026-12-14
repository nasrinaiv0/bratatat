import assert from 'node:assert/strict'
import { Scene, Vector3 } from 'three'
import { patrol } from '../tide/patrol.js'

const scene = new Scene()
const squad = patrol(scene, () => 0)
const [shore, pier] = scene.getObjectsByProperty('name', 'Recon Drone')
const flash = scene.getObjectByName('Tag light')
const eye = shore.getObjectByName('Eye')
const [left, right] = shore.getObjectsByProperty('name', 'Fan')
const player = { position: new Vector3(0, 0, 9), eyeHeight: 1.67 }
const task = { done: false }

function advance(frames, emote = '') {
  let total = 0
  for (let i = 0; i < frames; i++) total += squad.update(1 / 60, player, task, emote)
  return total
}

const start = shore.position.clone()
assert.equal(advance(900), 0, 'spawn is safe')
assert.ok(shore.position.distanceTo(start) > 1)
assert.ok(shore.rotation.z && pier.rotation.z, 'bank through turns')
assert.ok(left.rotation.y && left.rotation.y === -right.rotation.y)
squad.reset()
assert.deepEqual(shore.position, start)
assert.equal(Math.abs(left.rotation.y), 0)
player.position.set(-2, 0, 1.8)
assert.equal(advance(240), 0)
assert.ok(eye.scale.x > .03, 'the eye brightens before a tag')
assert.equal(advance(16), 8)
assert.ok(flash.visible)
assert.equal(advance(300), 0)
assert.ok(!flash.visible)
assert.equal(advance(80), 8)

squad.reset()
assert.equal(advance(240), 0)
assert.equal(advance(5, 'wave'), 0)
const nod = shore.rotation.x
assert.equal(advance(5, 'wave'), 0)
assert.equal(eye.material.color.getHex(), 0x38fff1)
assert.ok(Math.abs(shore.rotation.x - nod) > .05)
assert.equal(advance(149), 0, 'emote interrupts the warning')
player.swimming = true
assert.equal(advance(600), 0)
player.swimming = false
task.done = true
assert.equal(advance(600), 0)
task.done = false

squad.reset()
const aim = new Vector3(0, 0, -2)
const origin = start.clone().add(new Vector3(0, 0, 2))
assert.equal(squad.tag(origin, aim, 1), null)
assert.equal(squad.tag(origin, new Vector3(), 3), null)
assert.equal(squad.tag(origin, new Vector3(0, 0, 1), 3), null)
const first = squad.tag(origin, aim, 3)
assert.ok(!first.down)
assert.ok(Math.abs(first.point.distanceTo(start) - .37) < 1e-6)
assert.equal(aim.z, -2, 'the input direction is unchanged')
advance(30)
assert.ok(shore.position.y > start.y + .6, 'evades after a hit')
const next = shore.position.clone().add(new Vector3(0, 0, 2))
assert.ok(squad.tag(next, aim, 3).down)
assert.equal(squad.tag(next, aim, 3), null)
assert.equal(advance(780), 0)
assert.ok(!shore.visible && pier.visible)
advance(65)
assert.ok(shore.visible && shore.scale.x === 1)
assert.ok(!squad.tag(shore.position.clone().add(new Vector3(0, 0, 2)), aim, 3).down)
squad.reset()
assert.ok(!squad.tag(origin, aim, 3).down, 'reset also clears partial tags')
assert.ok(squad.tag(origin, aim, 3).down)
squad.reset()
assert.ok(shore.visible && pier.visible && !flash.visible)
console.log('Recon patrol, emotes, tags and reset passed')
