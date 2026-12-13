import { box, group, panel, tube } from './parts.js'

function lamp(parent, x, y, z, size) {
  for (const [color, r, dz] of [
    ['steel', 1, 0], ['black', 0.83, 0.25], ['orange', 0.55, 0.45], ['hot', 0.32, 0.52],
  ]) tube(parent, color, [x, y, z - 1], [x, y, z + dz], r * size)
}

function pod(parent) {
  box(parent, 'black', [0, -9, 0], [15, 14, 13], 1)
  box(parent, 'armor', [0, 0, 0], [25, 16, 22], 2)
  box(parent, 'steel', [0, 6, 1], [26, 5, 23], 1)
  box(parent, 'black', [0, 0, 11], [21, 13, 4], 0.8)
  for (const x of [-6.5, 0, 6.5]) {
    for (const y of [-3, 3]) lamp(parent, x, y, 13.5, 2.8)
    box(parent, 'armor', [x, 8, 0], [2, 3, 19], 0.45)
    box(parent, 'black', [x, 0, -11], [4, 9, 1])
    for (const y of [-3, 0, 3]) box(parent, 'steel', [x, y, -11.6], [4, 1, 0.7])
  }
}

function shield(root) {
  const guard = group(root, [48, 92, 31], [-0.025, 0.38, 0.04])
  box(guard, 'black', [1, 0, -11], [15, 29, 18], 2)
  const outline = [[-21, -59], [-12, -69], [15, -69], [22, -60],
    [22, 53], [8, 71], [-7, 71], [-21, 55]]
  panel(guard, 'black', outline, 0, 9, 1)
  panel(guard, 'steel', outline, 5, 3, 0.6)
  panel(guard, 'armor', [
    [-15, -53], [-10, -63], [11, -63], [16, -56],
    [16, 52], [5, 65], [-5, 65], [-15, 50],
  ], 7, 3, 0.6)
  panel(guard, 'black', [[-9, -51], [0, -61], [9, -51], [9, 32], [0, 45], [-9, 32]], 9, 2, 0.5)
  panel(guard, 'steel', [[-7, -50], [0, -58], [7, -50], [7, 29], [0, 34], [-7, 29]], 10, 2, 0.3)
  for (const side of [-1, 1]) {
    const rail = group(guard)
    rail.scale.x = side
    panel(rail, 'red', [[14, -35], [20, -45], [20, 48], [14, 34]], 8, 4, 0.45)
    for (const y of [-52, -17, 17, 51]) {
      box(rail, 'armor', [17, y, 6], [10, 16, 13], 1)
      box(rail, 'steel', [17, y, 12.5], [6, 12, 1.5], 0.4)
      for (const dy of [-4, 4]) tube(rail, 'black', [17, y + dy, 13], [17, y + dy, 13.6], 0.9)
      box(rail, 'armor', [14, y, -5], [11, 17, 4], 0.7)
    }
    box(rail, 'black', [14, 0, -6], [4, 109, 4], 0.8)
    for (const y of [-35, 0, 35]) {
      box(rail, 'armor', [22, y, 1], [3, 14, 9], 0.65)
      box(rail, 'steel', [23.5, y, 1], [1, 8, 4])
    }
  }
  for (const y of [45, -39]) {
    box(guard, 'black', [0, y, 11], [12, 18, 4], 0.8)
    box(guard, 'orange', [0, y, 13], [3, 12, 0.5])
    box(guard, 'hot', [0, y, 13.3], [1, 9, 0.2])
  }
  for (const y of [16, 0, -16])
    panel(guard, 'armor', [[-8, 5], [0, -2], [8, 5], [8, 0], [0, -7], [-8, 0]], 11, 2).position.y = y
}

function miniArm(parent, side) {
  const arm = group(parent, [side * 42, 141, 0])
  arm.scale.x = side
  tube(arm, 'black', [-13, 0, 0], [16, 0, 0], 14)
  for (const [x, r, color] of [[15, 12, 'steel'], [17, 9, 'armor'], [18, 6, 'black']])
    tube(arm, color, [x - 3, 0, 0], [x, 0, 0], r)
  panel(arm, 'armor', [[-10, 7], [-4, 19], [13, 19], [26, 6], [18, 0]], 0, 31, 1.1)
  const rim = group(arm, [20, 13, 0], [0, 0, 0.74])
  box(rim, 'steel', [0, 0, 0], [6, 22, 23], 0.8)
  for (const y of [-6, -2, 2, 6]) box(rim, 'black', [3, y, 0], [1, 2, 17])
  for (const s of [-1, 1]) {
    const pad = group(arm)
    pad.scale.z = s
    panel(pad, 'steel', [[-9, 5], [-4, 15], [12, 15], [24, 0], [14, -8], [3, 4]], 15, 5, 0.7)
    panel(pad, 'red', [[-2, 11], [10, 11], [21, 0], [14, -5]], 18, 2, 0.3)
    box(pad, 'silver', [9, 6, 19], [9, 2, 0.5], 0, [0, 0, -0.1])
    lamp(pad, -1, 2, 17, 4.5)
    panel(pad, 'armor', [[1, -9], [9, -5], [16, -16], [9, -23]], 9, 7, 0.65)
    box(pad, 'steel', [9, -14, 13], [7, 8, 1], 0.5, [0, 0, 0.37])
    tube(pad, 'steel', [0, -3, 6], [12, -30, 6], 4)
    tube(pad, 'black', [2, -7, 6], [7, -20, 6], 5.5)
  }
  const gauntlet = group(arm, [12, -29, 1], [side > 0 ? -0.75 : -0.36, 0, 0.1])
  tube(gauntlet, 'armor', [0, 6, 0], [0, -31, 0], 15, 17, 12)
  for (const y of [-1, -29]) tube(gauntlet, 'black', [0, y, 0], [0, y - 4, 0], 17)
  for (let i = 0; i < 6; i++) {
    const rib = group(gauntlet, [0, 0, 0], [0, i * Math.PI / 3, 0])
    box(rib, 'steel', [0, -15, 15], [12, 27, 6], 1)
    box(rib, 'black', [0, -16, 18], [8, 20, 2], 0.5)
    box(rib, 'orange', [0, -16, 19], [4, 16, 0.6])
    for (let y = -22; y <= -10; y += 3) box(rib, 'armor', [0, y, 19.5], [6, 0.75, 0.5])
    tube(rib, 'armor', [8, -30, 13], [8, 1, 13], 2.5)
    tube(rib, 'silver', [8, -24, 13], [8, -8, 13], 2.7)
  }
  const palm = group(gauntlet, [0, -32, 0], [Math.PI / 2, 0, 0])
  for (const [x, y] of [[-7, 3], [7, 3], [0, -8]]) {
    tube(palm, 'armor', [x, y, -2], [x, y, 9], 6.5)
    lamp(palm, x, y, 10, 6)
  }
}

export function titan(name, root) {
  if (name === 'Mini Titan') {
    const [body, legs] = root.children
    body.scale.set(1.35, 1.34, 1.3)
    body.position.y = -65
    legs.scale.set(1.08, 0.74, 1.04)
    for (const s of [-1, 1]) miniArm(root, s)
  } else if (name === 'Titan Guardian') {
    shield(root)
  } else if (name === 'Colossus') {
    for (const s of [-1, 1]) pod(group(root, [s * 28, 170, 3], [-0.07, s * 0.05, 0]))
  }
  return root
}
