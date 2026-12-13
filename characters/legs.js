import { group, box, tube, loft, panel } from './parts.js'
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js'

// Smooth the fabric independently of the faceted hard plates.
function fabric(parent, profile) {
  const mesh = loft(parent, 'suit', profile, 24)
  mesh.geometry = mergeVertices(mesh.geometry.deleteAttribute('normal'))
  return mesh.geometry
}

// Bias the folds diagonally around the raised knee and under the harness.
function trousers(parent, side) {
  const leg = fabric(parent, [
    [0, 12, 12], [4, 15, 16], [6, 17, 18], [7, 16, 17.5],
    [9, 18, 19], [10, 17, 18], [12, 18, 19], [13, 17.5, 18.5],
    [16, 18, 19], [22, 19, 21], [26, 20, 22], [29, 20.5, 22],
    [31, 20, 22], [33, 21, 23], [36, 21.5, 24], [40, 21, 24], [45, 17, 21],
  ])
  const p = leg.attributes.position
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i)
    const a = Math.atan2(side * x, z)
    const crease = Math.sin(2 * a + y * 0.32) + 0.45 * Math.sin(4 * a - y * 0.21)
    p.setY(i, y + crease)
    p.setZ(i, z + 0.3 * Math.cos(4 * a + y * 0.5))
  }
  leg.computeVertexNormals()
}

function thigh(parent, side) {
  trousers(parent, side)
  const flank = group(parent, [side * 6, 0, 5], [0, side * 0.78, 0])
  panel(flank, 'black', [[-5, 13], [3, 10], [6, 15], [6, 32], [3, 35], [-5, 31]], 0, 4, 0.5)
  panel(flank, 'wine', [[-4, 14], [2, 11.5], [4, 14], [4, 31], [-1, 32], [-4, 29]], 2, 1.5, 0.35)
  panel(flank, 'red', [[-3, 16], [1, 12], [3, 15], [3, 30], [-1, 31], [-3, 27]], 2.9, 0.9, 0.25)
  box(flank, 'black', [0, 37, 3.7], [3.5, 13, 1.4], 0.4, [0.09, 0, 0])
  box(flank, 'wine', [0, 39, 4.6], [4.5, 2, 1], 0.3)
  for (const y of [14, 28]) tube(flank, 'steel', [1, y, 3], [1, y, 3.5], 0.45)

  // Strapped utility case on one side, exposed hard shell on the other.
  if (side < 0) {
    for (const y of [17, 26]) {
      const d = y === 17 ? 21 : 23.5
      loft(parent, 'black', [[y - 2, d - 2, d], [y + 2, d - 1, d + 1]], 16)
      box(flank, 'black', [0, y, 3.3], [10, 4, 1.5], 0.3)
      box(parent, 'steel', [0, y, d / 2], [7, 4.5, 1.5], 0.4)
      box(parent, 'black', [0, y, d / 2 + 0.8], [5.5, 3, 0.3])
      box(parent, 'armor', [-0.5, y, d / 2 + 1], [3.5, 4, 0.8], 0.3)
      box(parent, 'wine', [-4, y, d / 2], [1, 3, 0.7])
      for (const x of [-3, 3]) box(parent, 'suit', [x, y, -d / 2], [1.3, 4, 1])
    }
    box(parent, 'black', [-10, 23, 0], [6, 22, 10], 1.4)
    box(parent, 'armor', [-12, 24, 0], [4, 19, 9], 0.9)
    box(parent, 'black', [-14, 24, 0], [1, 16, 6], 0.4)
    box(parent, 'armor', [-14.4, 25, 0], [1, 12, 4], 0.3)
    box(parent, 'wine', [-14.8, 28, 0], [1, 2, 6], 0.3)
  } else {
    box(flank, 'armor', [-1.8, 19, 3.45], [1.3, 9, 0.5])
    box(flank, 'cyan', [-1.8, 17, 3.75], [0.6, 3, 0.2])
    box(parent, 'black', [10, 31, -2], [5, 14, 10], 1.2)
    box(parent, 'armor', [12, 34, -2], [2.5, 6, 10], 0.7)
    box(parent, 'wine', [13.2, 33, -2], [0.8, 2, 5])
  }
}

function knee(parent, side) {
  loft(parent, 'black', [[-8, 13, 15], [0, 16, 16], [7, 15, 16]])
  for (const y of [-4, 0, 4]) {
    loft(parent, 'suit', [[y - 1, 15, 17], [y, 16.5, 18], [y + 1.7, 15.5, 17]], 16)
  }
  for (const [x, r, color] of [[9, 5, 'armor'], [9.6, 3.5, 'black'], [10, 2, 'steel']])
    tube(parent, color, [side * (x - 2), 0, 0], [side * x, 0, 0], r)
  tube(parent, 'black', [side * 10, 0, 0], [side * 10.3, 0, 0], 1.3, 1.3, 6)
  panel(parent, 'armor', [[-4, -9], [4, -9], [8, 0], [6, 7], [3, 10], [-3, 10], [-6, 7], [-8, 0]], 6.5, 5, 0.65)
  panel(parent, 'red', [[-3, -8], [3, -8], [6.5, 0], [5, 6], [-5, 6], [-6.5, 0]], 9, 2, 0.5)
  panel(parent, 'steel', [[-3, -3], [3, -3], [4, 5], [2.5, 8], [-2.5, 8], [-4, 5]], 10, 2, 0.65)
  panel(parent, 'armor', [[-2, -4], [2, -4], [3.5, -2], [3.5, 4], [-3.5, 4], [-3.5, -2]], 11, 1.5, 0.4)
  box(parent, 'black', [0, -6.5, 10], [7, 2, 0.8], 0.3)
  box(parent, 'cyan', [0, -6.5, 10.4], [5, 0.8, 0.4])
  for (const x of [-1, 1]) {
    tube(parent, 'black', [x * 2.4, 6, 11], [x * 2.4, 6, 11.3], 0.4)
    box(parent, 'cyan', [x * 6.7, 3, 9], [0.5, 3, 0.4], 0, [0, 0, 0.28 * x])
  }
}

function greave(parent, side) {
  loft(parent, 'black', [
    [-39, 11, 13], [-28, 12, 15, -1], [-16, 16.5, 20, -2],
    [-10, 16, 18, -1], [-5, 13, 14],
  ])
  loft(parent, 'armor', [
    [-35, 11, 9, 3.5], [-19, 15, 12, 4],
    [-12, 16, 13, 4], [-8, 13, 11, 3],
  ], 8)
  const ridge = group(parent, [0, -21, 9], [0.11, 0, 0])
  panel(ridge, 'steel', [[-2, -10], [2, -10], [5, 7], [3, 10], [-3, 10], [-5, 7]], 0, 2, 0.3)
  panel(ridge, 'armor', [[-1.5, -10], [1.5, -10], [4, 8], [-4, 8]], 1, 1, 0.2)
  for (const x of [-1, 1]) {
    box(ridge, 'black', [x * 2, -1, 1.5], [0.4, 16, 0.4], 0, [0, 0, -x * 0.12])
    tube(ridge, 'steel', [x * 3, 7, 1], [x * 3, 7, 1.8], 0.4)
  }

  const calf = group(parent, [side * 6, -18, -1], [0, side * 1.57, side * 0.12])
  panel(calf, 'wine', [[-4, -11], [3, -8], [8, 1], [5, 8], [-5, 8], [-7, 4]], 1, 3, 0.5)
  panel(calf, 'red', [[-3, -10], [4, -4], [6, 2], [3, 7], [-5, 7], [-6, 3]], 2.5, 1.4, 0.3)
  box(calf, 'armor', [0, 4, 3.2], [6, 1.5, 0.5])
  box(calf, 'cyan', [0, 4, 3.5], [4, 0.6, 0.2])
  tube(calf, 'steel', [-2, -5, 3], [-2, -5, 3.5], 0.5)
  loft(parent, 'armor', [[-18, 16, 20, -2], [-12, 17, 19, -1.8]])
  loft(parent, 'red', [[-17, 16.5, 21, -2], [-13, 17.5, 20, -1.8]])
  box(parent, 'black', [0, -15, -12], [3.5, 6, 1.5], 0.4)
  box(parent, 'armor', [0, -15, -12.9], [2.5, 4, 0.6])
}

function boot(parent, side) {
  loft(parent, 'black', [[0.7, 14, 30, 6], [2, 15, 31, 6], [4, 15, 30, 6]])
  for (let i = -4; i <= 4; i++) {
    const width = 15 * Math.sqrt(1 - (i / 4.8) ** 2)
    box(parent, 'black', [0, 1.3, 6 + i * 3.4], [width, 2.6, 2.6], 0.35)
  }
  loft(parent, 'armor', [[3, 15, 31, 6], [5, 15, 30, 6], [6, 14, 29, 6]])
  loft(parent, 'black', [
    [5, 14, 30, 6], [8, 14, 27, 5], [10, 13, 20, 2],
    [14, 13, 16], [18, 12, 14],
  ])
  loft(parent, 'armor', [[5, 13, 12, 15], [7, 13, 12, 15], [9, 11, 8, 14]], 8)
  box(parent, 'black', [0, 4, 20.5], [7, 4, 2], 0.8)
  box(parent, 'armor', [0, 5, 21.3], [4, 1.5, 0.5])
  for (let i = 0; i < 3; i++) {
    const strap = group(parent, [0, 9 + 1.8 * i, 12 - 2 * i], [0.7, 0, 0])
    box(strap, 'wine', [0, 0, 0], [10, 2, 2.2], 0.5)
    box(strap, 'red', [0, 1, 0], [6, 0.4, 1.6])
    box(strap, 'steel', [side * 3.8, 1, 0], [1.4, 0.6, 2])
  }
  box(parent, 'armor', [0, 10, -7], [8, 10, 3], 1)
  loft(parent, 'wine', [[5, 12, 9, -5], [8, 12, 8, -5]])
  box(parent, 'red', [0, 6, -8], [8, 3.5, 3.5], 0.8)
  box(parent, 'cyan', [0, 10, -8.5], [1.2, 3.5, 0.8])
  box(parent, 'wine', [side * 6, 8, -1], [1.5, 3, 12], 0.4, [0.75, 0, 0])
  loft(parent, 'armor', [[14, 15, 19], [19, 15, 19]])
  box(parent, 'steel', [side * 7, 16.5, 1], [2, 5, 6], 0.5)
  box(parent, 'black', [side * 8, 16.5, 1], [1, 4, 4])
  box(parent, 'wine', [side * 8.5, 16.5, 1], [0.5, 4.5, 2])
  box(parent, 'black', [0, 16.5, 9.7], [6, 5, 1.5], 0.3)
  box(parent, 'steel', [0, 17, 10.5], [4, 3, 0.5])
  box(parent, 'wine', [0, 17, 11], [2.5, 1, 0.5])
}

export function legs() {
  const root = group()
  fabric(root, [
    [80, 8, 10], [82, 20, 19, -1], [85, 31, 24, -1], [89, 36, 26],
    [92, 37, 26.5], [94, 37, 26], [96, 36, 25],
  ]).computeVertexNormals()
  tube(root, 'black', [0, 85, 11], [0, 89, 13], 0.22)
  tube(root, 'black', [0, 89, 13], [0, 95, 13.15], 0.22)
  for (const side of [-1, 1]) {
    // The bent leg leads. Pivot both halves at the knee to keep the feet planted.
    const front = side > 0
    const joint = group(root, [side * 15, 50, front ? 7 : 0], [0, front ? 0.1 : -0.2, 0])
    thigh(group(joint, [0, 0, 0], [front ? -0.16 : -0.03, 0, side * 0.13]), side)
    knee(joint, side)
    greave(group(joint, [0, 0, 0], [front ? 0.04 : 0.16, 0, side * 0.12]), side)
    boot(group(root, [side * 19, 0, front ? 5 : -7], [0, front ? 0.09 : -0.28, 0]), side)
  }
  return root
}
