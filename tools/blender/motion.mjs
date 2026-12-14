// Emit editable, in-place Blender actions from the same fixed-step controller
// used at runtime. Only the skeleton is needed, so no browser image decoder
// or second set of hard-coded bone axes is required during export.
import { readFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { Bone, Group, Matrix4, Object3D, Vector3 } from 'three'
import { createPlayer } from '../../tide/player.js'

export function loadRig() {
  const bytes = readFileSync(new URL('../../public/volt.glb', import.meta.url))
  if (bytes.toString('ascii', 0, 4) !== 'glTF' || bytes.readUInt32LE(8) !== bytes.length)
    throw new Error('Regenerate public/volt.glb with tools/blender/volt.py')
  const gltf = JSON.parse(bytes.toString('utf8', 20, 20 + bytes.readUInt32LE(12)))
  const joints = new Set(gltf.skins[0].joints)
  const nodes = gltf.nodes.map((node, i) => {
    const obj = joints.has(i) ? new Bone() : new Object3D()
    obj.name = node.name
    if (node.matrix) obj.applyMatrix4(new Matrix4().fromArray(node.matrix))
    if (node.translation) obj.position.fromArray(node.translation)
    if (node.rotation) obj.quaternion.fromArray(node.rotation).normalize()
    if (node.scale) obj.scale.fromArray(node.scale)
    return obj
  })
  gltf.nodes.forEach((node, i) => {
    for (const child of node.children || []) nodes[i].add(nodes[child])
  })
  const model = new Group()
  for (const i of gltf.scenes[gltf.scene ?? 0].nodes) model.add(nodes[i])
  return model
}

const ledge = h => ({
  minX: -1, maxX: 1, minY: 0, maxY: h, minZ: 8.4 - h, maxZ: 8.4,
})

export function recordTakes() {
  const model = loadRig()
  const rest = []
  model.traverse(bone => {
    if (bone.isBone) rest.push({
      bone, inverse: bone.quaternion.clone().invert(), origin: bone.position.clone(),
    })
  })
  const hips = rest.find(({ bone }) => bone.name === 'Hips')
  const deck = new Vector3(0, .33, 0)
  // Each clip starts from the actual bind pose, with the game owning root
  // travel and facing. Blender expects bone-local deltas from that pose.
  function record(sequence, floor = 0, boxes = []) {
    model.position.set(0, 0, 0)
    model.quaternion.identity()
    for (const { bone, inverse, origin } of rest) {
      bone.quaternion.copy(inverse).invert()
      bone.position.copy(origin)
    }
    const actor = createPlayer(model, () => floor, boxes)
    const frames = []
    for (const [duration, input] of sequence) {
      const held = { ...input }
      for (let i = 0; i < duration * 2; i++) {
        if (held.ride) actor.ride(deck, Math.PI, 1 / 60)
        else actor.update(1 / 60, held)
        held.jump = held.interact = held.pulse = false
        if (i % 2 === 0) continue
        const rotations = {}
        for (const { bone, inverse } of rest)
          rotations[bone.name] = inverse.clone().multiply(bone.quaternion).normalize().toArray()
        const offset = hips.bone.position.clone().sub(hips.origin).applyQuaternion(hips.inverse)
        frames.push({ state: actor.state, offset: offset.toArray(), rotations })
      }
    }
    return frames
  }
  const forward = { z: -1 }
  const sprint = { z: -1, sprint: true }
  return {
    'Volt | Traversal': record([
      [15, {}], [36, { ...forward, walk: true }], [30, forward],
      [27, { ...forward, jump: true }], [24, sprint], [26, { ...sprint, crouch: true }],
      [18, { crouch: true }], [23, { interact: true }], [12, {}],
      [21, { prone: true }], [44, { ...forward, prone: true }], [9, { prone: true }], [18, {}],
    ]),
    'Volt | Water': record([
      [32, forward], [40, { ...forward, crouch: true }], [48, sprint], [12, {}],
    ], -5),
    'Volt | Vault': record([[22, { ...forward, jump: true }], [15, {}]], 0, [ledge(.85)]),
    'Volt | Climb': record([[32, { ...forward, jump: true }], [15, {}]], 0, [ledge(1.45)]),
    'Volt | Ride': record([[48, { ride: true }]]),
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href)
  process.stdout.write(JSON.stringify(recordTakes()))
