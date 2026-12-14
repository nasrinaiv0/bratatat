import { Vector3 } from 'three'
import { group, box, oval, tube, loft, panel } from './parts.js'

function shoulder(parent, side) {
  const pad = group(parent, [side * 24.5, 140, 0], [0, 0, side * 0.53])
  pad.scale.set(side * 0.86, 1, 0.92)
  oval(pad, 'suit', [0, -3, 0], [20, 24, 22])
  loft(pad, 'black', [
    [-6, 21, 23], [-3, 22, 24], [6, 20, 22], [10, 12, 15],
  ])
  loft(pad, 'red', [
    [-3, 22.5, 25], [4, 22, 23], [9, 17, 18], [10.5, 11, 13],
  ])
  for (const sign of [-1, 1]) {
    const trim = group(pad)
    trim.scale.z = sign
    panel(trim, 'armor', [[-7,-3],[1,-6],[7,-4],[9,1],[5,5],[3,2],[-5,1]], 10, 2, 0.25)
    panel(trim, 'black', [[-5,-3],[2,-4],[5,-2],[5,1],[1,2],[-5,1]], 11.6, 1.3, 0.2)
    panel(trim, 'red', [[-3,1],[5,0],[6,3],[3,6],[-4,5]], 11.2, 1.35, 0.3)
    box(trim, 'cyan', [0, -1.7, 12.35], [5.5, 0.7, 0.3], 0, [0, 0, -0.15])
    for (const x of [-4, 4]) tube(trim, 'silver', [x, -1, 12], [x, -1, 12.4], 0.42)
  }
  const cap = group(pad, [10, 1, 0], [0, Math.PI / 2, 0])
  panel(cap, 'wine', [[-8,0],[-4,6],[4,6],[8,0],[5,-5],[-5,-5]], 0, 2, 0.4)
  panel(cap, 'red', [[-6,0],[-4,5],[3,5],[6,0],[5,-4],[-4,-4]], 1.2, 0.9, 0.3)
  for (const x of [-1, 1]) {
    box(cap, 'armor', [x * 4, -0.5, 1.75], [1, 5, 0.5], 0, [0, 0, -x * 0.24])
    tube(cap, 'steel', [x * 2, 4, 1], [x * 2, 4, 2], 0.43)
  }
}

function arm(root, side, wrist) {
  const elbow = new Vector3(side * 31.5, side < 0 ? 112 : 104, side < 0 ? 7 : 4)
  const upper = [side * 24, 141, 0]
  tube(root, 'suit', upper, elbow.toArray(), 9, 6.5)
  shoulder(root, side)
  for (const t of [0.24, 0.47]) {
    const band = (offset) => elbow.clone().lerp(new Vector3(...upper), t + offset).toArray()
    tube(root, 'black', band(0), band(0.09), 7.9, 8.4)
  }
  const pad = group(root, elbow.toArray(), [0, side * 1.75, 0])
  oval(pad, 'black', [0, 0, 0], [15, 15, 15])
  box(pad, 'armor', [0, 0, 6.5], [10, 10, 3], 1.4)
  box(pad, 'black', [0, 0, 8], [7, 8, 2], 0.9)
  for (const y of [-2, 0, 2]) box(pad, 'steel', [0, y, 9], [4, 0.55, 0.4])
  const guard = group(root, elbow.toArray())
  const reach = wrist.sub(elbow)
  const length = reach.length()
  guard.quaternion.setFromUnitVectors(new Vector3(0, 1, 0), reach.normalize())
  loft(guard, 'suit', [
    [0, 13, 13], [6, 16, 16], [length - 5, 10, 11], [length, 10, 10],
  ])
  loft(guard, 'armor', [
    [4, 16, 17], [8, 17, 18], [length - 4, 11, 12],
  ])
  const face = group(guard, [side * 6.5, 0, 0], [0, side * 1.8, 0])
  if (side < 0) guard.rotateY(1.22)
  const tip = length - 5
  panel(face, 'red', [[-5,8],[-3,3],[3,3],[6,9],[3,tip],[-2,tip]], 1.1, 3.5, 0.4)
  box(face, 'armor', [0, 11, 3], [4, 10, 0.6], 0.25)
  for (const x of [-3, 3]) {
    box(face, 'wine', [x, 10, 3], [1, 10, 0.7], 0.2)
    tube(face, 'silver', [x, 7, 3.1], [x, 7, 3.6], 0.45)
  }
  box(face, 'cyan', [0, 11, 3.4], [1.1, 7, 0.4])
  tube(guard, 'black', [0, tip, 0], [0, length, 0], 6.6, 6)
  tube(guard, 'steel', [0, tip, 0], [0, tip + 1, 0], 6.7)
}

// Build both gloves in the prop's coordinate system so that their contact
// points and the ends of the sleeves follow the same pose.
function gloves(prop) {
  box(prop, 'black', [-12, -8, 1], [10, 11, 10], 2)
  box(prop, 'red', [-12, -8, 5.5], [7, 7.5, 2], 0.8)
  box(prop, 'armor', [-12, -8, 6.4], [5, 5.5, 1], 0.4)
  for (let y = -10; y <= -6; y += 2)
    box(prop, 'black', [-12, y, 7], [3.5, 0.7, 0.4])
  oval(prop, 'black', [22, -6, 0], [11, 8, 12])
  for (let i = 0; i < 4; i++) {
    const x = 18 + 2.5 * i, y = -4.5 - i * 2.4
    box(prop, 'black', [-7, y, 1], [5, 2.3, 9], 0.9)
    box(prop, 'steel', [-7, y, 5.3], [2.7, 1.8, 1], 0.4)
    box(prop, 'black', [x, -4, 4], [2.4, 8, 4], 0.9, [0.15, 0, -0.12])
    box(prop, 'armor', [x, -4, 6], [2, 3, 1], 0.4)
    box(prop, 'red', [x, -1.5, 5.6], [2, 1.6, 1.6], 0.4)
  }
  oval(prop, 'black', [19, -1, -4], [5, 9, 4], [0, 0, 0.6])
}

// A single stylized arcade blaster, tinted to the selected finish.
export function blaster(prop) {
  box(prop, 'black', [3, 0, 0], [56, 9, 7], 1.4)
  box(prop, 'armor', [-30, 2, 0], [19, 5, 7], 0.65)
  box(prop, 'black', [-29, -6, 0], [20, 3, 4], 0.55, [0, 0, 0.57])
  box(prop, 'black', [-38, -4, 0], [4, 18, 8], 1)
  box(prop, 'armor', [-10, -10, 0], [7, 14, 6], 1, [0, 0, -0.22])
  panel(prop, 'black', [[0,-3],[10,-3],[12,-16],[15,-23],[6,-25],[3,-17]], 0, 6, 0.6)
  box(prop, 'steel', [10, -23, 0], [11, 3, 7], 0.45, [0, 0, 0.22])
  box(prop, 'armor', [-4, 5, 0], [37, 3, 7], 0.45)
  box(prop, 'black', [-3, 8, 0], [10, 4, 5], 0.5)
  tube(prop, 'armor', [-10, 10, 0], [5, 10, 0], 2.7, 2.4, 12)
  box(prop, 'black', [-6, 10, 0], [8, 6.6, 6.8], 1)
  for (let i = -9; i <= 3; i += 3)
    tube(prop, 'steel', [i, 10, 0], [i + 0.6, 10, 0], 2.8)
  for (let i = 11; i < 34; i += 2)
    box(prop, 'black', [i, 4.9, 0], [1.4, 1.3, 5])
  tube(prop, 'glow', [5, 10, 0], [5.5, 10, 0], 2.4)
  tube(prop, 'steel', [31, 1, 0], [53, 1, 0], 2.5)
  tube(prop, 'black', [44, 1, 0], [54, 1, 0], 3.6)
  tube(prop, 'paint', [47, 1, 0], [49, 1, 0], 3.8)
  tube(prop, 'glow', [54, 1, 0], [54.2, 1, 0], 2.5)
  panel(prop, 'armor', [[8,4],[36,4],[41,1],[39,-3],[11,-5]], 0, 8, 0.5)
  for (const sign of [-1, 1]) {
    const side = group(prop)
    side.scale.z = sign
    panel(side, 'paint', [[-23,4],[9,4],[13,-2],[8,-7],[-5,-7],[-8,-3],[-20,-2]], 3.8, 1.8, 0.4)
    panel(side, 'armor', [[-16,3],[0,3],[5,-2],[-10,-2]], 4.8, 0.8)
    box(side, 'black', [-7, 1, 5.3], [10, 1.4, 0.5], 0.2)
    box(side, 'glow', [-6, 1, 5.65], [4, 0.65, 0.2])
    for (const x of [-19, -16, 7, 10, 36])
      tube(side, 'steel', [x, 2, 4.6], [x, 2, 5.2], 0.58, 0.58, 6)
    for (const x of [-3, 0, 3])
      box(side, 'black', [x, -4.4, 4.75], [1, 3, 0.45], 0, [0, 0, 0.38])
    panel(side, 'paint', [[14,4],[38,4],[35,0],[17,0]], 4.3, 1)
    box(side, 'armor', [25, 2, 5], [21, 2.3, 0.45], 0.2)
    box(side, 'glow', [25, 2, 5.25], [18, 1, 0.4])
    for (let x = 29; x < 39; x += 3)
      box(side, 'black', [x, -2, 4.3], [1.5, 3, 0.6], 0, [0, 0, -0.35])
    for (const x of [4, 7, 10])
      box(side, 'armor', [x, -14, 3.2], [1, 14, 0.6], 0, [0, 0, 0.25])
  }
}

export function arms(attachArm = arm) {
  const root = group()
  const prop = group(root, [3, 115, 28], [0, -0.24, -0.23])
  blaster(prop)
  gloves(prop)
  attachArm(root, -1, prop.localToWorld(new Vector3(-15, -9, 1)))
  attachArm(root, 1, prop.localToWorld(new Vector3(23, -7, -2)))
  return root
}
