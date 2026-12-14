import { box, group, loft, panel, tube } from './parts.js'

// The same recessed pivot appears at the hips, knees and ankles.
function pivot(parent, radius) {
  parent.scale.setScalar(radius)
  for (const [z, r, color] of [
    [0, 1, 'black'], [0.12, 0.9, 'steel'], [0.2, 0.8, 'armor'],
    [0.26, 0.58, 'black'], [0.3, 0.48, 'steel'], [0.35, 0.36, 'armor'],
  ]) tube(parent, color, [0, 0, z - 0.22], [0, 0, z], r, r, 16)
  for (let i = 0; i < 6; i++) {
    const x = 0.7 * Math.cos(i * Math.PI / 3), y = 0.7 * Math.sin(i * Math.PI / 3)
    tube(parent, 'black', [x, y, 0.19], [x, y, 0.23], 0.074, 0.074, 6)
  }
}

function bolts(parent, z, points) {
  for (const [x, y] of points)
    tube(parent, 'black', [x, y, z - 0.3], [x, y, z + 0.15], 0.55, 0.55, 6)
}

function grille(parent) {
  box(parent, 'armor', [0, 0, 0], [10, 6.5, 3], 0.8)
  box(parent, 'black', [0, 0, 1.5], [8.5, 5, 1])
  for (const y of [-1.3, 0, 1.3])
    box(parent, y ? 'orange' : 'hot', [0, y, 2], [7, 0.9, 0.3])
  for (const x of [-2, 2]) box(parent, 'wine', [x, 0, 2.2], [0.35, 4, 0.3])
  return parent
}

function ram(parent, height, r) {
  for (const [from, to, radius, color] of [
    [0, 1, 0.6, 'silver'], [0, 0.54, 1, 'armor'], [0.45, 0.55, 1.1, 'black'],
    [0.06, 0.13, 1.05, 'steel'], [0.86, 1, 1.1, 'black'],
  ]) tube(parent, color, [0, from * height, 0], [0, to * height, 0], radius * r)
}

function thigh(parent) {
  loft(parent, 'black', [[3, 16, 19], [17, 23, 26], [30, 24, 27], [41, 16, 17]], 10)
  tube(parent, 'armor', [-12, 39, 0], [12, 39, 0], 8)
  pivot(group(parent, [12, 39, 0], [0, Math.PI / 2, 0]), 8)
  for (const s of [-1, 1]) {
    ram(group(parent, [s * 5, 6, -10], [-0.14, 0, 0]), 28, 2.7)
    box(parent, 'armor', [s * 10, 21, -4], [5, 15, 16], 1.5)
    box(parent, 'steel', [s * 10, 22, 4], [5, 18, 8], 1)
  }
  panel(parent, 'armor', [[-10, 11], [9, 11], [12, 18], [9, 33], [-9, 33], [-12, 19]], 9, 8, 1)
  panel(parent, 'steel', [[-8, 13], [8, 13], [9, 23], [6, 31], [-6, 31], [-9, 23]], 13, 3, 0.7)
  box(parent, 'armor', [0, 17, 14.5], [0.5, 9, 0.4])
  box(parent, 'armor', [0, 29, 14.5], [8, 3, 1], 0.4)
  bolts(parent, 14.5, [[-6, 15], [6, 15], [-5, 27], [5, 27]])
  box(parent, 'steel', [0, 31, -13], [19, 7, 6], 1)
  box(parent, 'armor', [0, 30, -16], [11, 4, 2], 0.45)

  // Floating hip skirts angle away from the moving thigh.
  const skirt = group(parent, [14, 32, 0], [0, Math.PI / 2, 0.15])
  panel(skirt, 'black', [[-10, -10], [9, -8], [12, 4], [6, 10], [-8, 10], [-12, 6]], 0, 5, 0.8)
  panel(skirt, 'steel', [[-9, -9], [3, -7], [7, 8], [-8, 9], [-11, 4]], 3, 3, 0.65)
  panel(skirt, 'armor', [[-8, -8], [-2, -6], [0, 6], [-7, 8]], 5, 2, 0.35)
  box(skirt, 'wine', [-10, 0, 3], [2, 8, 4])
  bolts(skirt, 6, [[-5, -4], [-4, 5]])
}

function knee(parent) {
  tube(parent, 'black', [-10, 0, 0], [10, 0, 0], 10.5, 10.5, 14)
  for (const s of [-1, 1])
    pivot(group(parent, [s * 10, 0, 0], [0, s * Math.PI / 2, 0]), 8.5)
  const cap = group(parent, [0, 1, 9], [-0.24, 0, 0])
  panel(cap, 'black', [[-6, -11], [6, -11], [10, 0], [8, 11], [-8, 11], [-10, 0]], 1, 8, 1)
  panel(cap, 'steel', [[-6, -6], [6, -6], [8, 2], [6, 10], [-6, 10], [-8, 2]], 5, 4, 0.8)
  panel(cap, 'armor', [[-4, -5], [4, -5], [6, 2], [5, 7], [-5, 7], [-6, 2]], 7, 1.5, 0.4)
  box(cap, 'steel', [0, 5, 7.8], [9, 1, 0.4])
  bolts(cap, 7.8, [[-4, -2], [4, -2], [-4, 3], [4, 3]])
  grille(group(cap, [0, -9, 5]))
}

function shin(parent) {
  loft(parent, 'black', [
    [-50, 15, 21], [-38, 22, 25], [-22, 31, 37, -2], [-12, 26, 31, -2], [-3, 17, 19],
  ], 10)
  for (const s of [-1, 1]) {
    ram(group(parent, [s * 6, -49, -9], [-0.17, 0, 0]), 34, 3)
    box(parent, 'armor', [s * 8, -37, 0], [7, 14, 15], 1.5)
    const cheek = group(parent, [s * 12, -21, -2], [0, s * Math.PI / 2, s * 0.12])
    panel(cheek, 'armor', [[-12, -3], [-6, -11], [8, -10], [15, 2], [9, 11], [-8, 10]], 0, 6, 1)
    panel(cheek, 'wine', [[-11, -3], [-5, -9], [5, -8], [12, 4], [6, 10], [-7, 9]], 3, 4, 0.6)
    panel(cheek, 'red', [[-9, -3], [-3, -7], [2, -6], [6, 9], [-6, 8]], 5, 1.8, 0.45)
    box(cheek, 'steel', [0, 2, 6], [11, 2.8, 0.5], 0, [0, 0, 0.24])
    bolts(cheek, 6, [[-5, -2], [2, 6]])
  }
  const front = group(parent, [0, -20, 11], [0.28, 0, 0])
  panel(front, 'armor', [[-6, -19], [6, -19], [13, 0], [8, 10], [-8, 10], [-13, 0]], 0, 7, 0.7)
  for (const s of [-1, 1]) {
    const fin = group(front, [s * 8, -2, 4], [0, s * 0.38, -s * 0.32])
    box(fin, 'steel', [0, -2, 0], [6, 20, 4], 1)
    grille(group(fin, [0, 0, 2], [0, 0, Math.PI / 2])).scale.setScalar(0.65)
  }
  panel(front, 'black', [[-4, -17], [4, -17], [6, 3], [0, 7], [-6, 3]], 4, 4, 0.5)
  box(front, 'steel', [0, -10, 6], [5, 9, 1], 0.4)
  box(front, 'wine', [0, -10, 6.5], [2.5, 5, 0.5])
  const rear = group(parent, [0, -19, -16], [0, Math.PI, 0])
  panel(rear, 'steel', [[-7, -12], [7, -12], [13, 0], [8, 10], [-8, 10], [-13, 0]], 0, 7, 0.8)
  panel(rear, 'armor', [[-4, -11], [4, -11], [8, 4], [4, 8], [-4, 8], [-8, 4]], 4, 3, 0.5)
  grille(group(rear, [0, 1, 5]))
  bolts(rear, 3.6, [[-9, 0], [9, 0], [-6, -8], [6, -8]])
}

function foot(parent) {
  // Side profiles keep the deep heel, stepped sole and sloped toe continuous.
  const profile = group(parent, [0, 0, 0], [0, Math.PI / 2, 0])
  panel(profile, 'black', [[-36, 1], [26, 1], [26, 10], [18, 15], [-24, 13], [-34, 8]], 0, 33, 0.7)
  panel(profile, 'armor', [[-32, 7], [22, 7], [19, 18], [6, 27], [-10, 26], [-27, 15]], 0, 30, 1.3)
  for (const s of [-1, 1]) {
    pivot(group(parent, [s * 15, 22, 0], [0, s * Math.PI / 2, 0]), 9)
    box(parent, 'steel', [s * 12, 12, -19], [8, 15, 12], 1.3)
    box(parent, 'armor', [s * 12, 7, -26], [7, 11, 4], 0.8)
    box(parent, 'wine', [s * 14, 11, 19], [7, 9, 18], 1.2, [0.5, 0, 0])
  }
  for (let i = -3; i <= 3; i++)
    box(parent, 'black', [0, 2.5, 8.7 * i - 5], [36, 5, 7.4], 0.7)
  for (const x of [-12, -4, 4, 12]) {
    const toe = group(parent, [x, 0, Math.abs(x) === 12 ? -2 : 0])
    box(toe, 'armor', [0, 5.7, 34], [7.5, 9, 9], 1, [0.31, 0, 0])
    box(toe, 'red', [0, 11, 29], [7.6, 7, 13], 0.9, [0.42, 0, 0])
    box(toe, 'black', [0, 3, 38], [5, 2, 1.5])
  }
  const instep = group(parent, [0, 22, 17], [-0.85, 0, 0])
  panel(instep, 'steel', [[-13, -10], [13, -10], [10, 8], [6, 12], [-6, 12], [-10, 8]], 0, 6, 0.8)
  box(instep, 'armor', [0, 1, 3], [13, 16, 2], 0.8)
  for (const y of [-5, -2, 1, 4]) box(instep, 'black', [0, y, 4], [9, 1.5, 0.8])
  bolts(instep, 3, [[-9, -6], [9, -6], [-8, 5], [8, 5]])
  box(parent, 'black', [0, 10, -22], [15, 13, 9], 1)
  for (const x of [-5, 0, 5]) box(parent, 'armor', [x, 9, -27], [3, 12, 3], 0.6)
}

export function mechLegs() {
  const legs = group()
  for (const side of [-1, 1]) {
    const leg = group(legs)
    leg.scale.x = side
    const joint = group(leg, [24, 71, 8])
    thigh(group(joint, [0, 0, 0], [-0.2, 0, 0.25]))
    knee(joint)
    shin(group(joint, [0, 0, 0], [0.27, 0, 0.2]))
    foot(group(leg, [34, 0, -5], [0, 0.16, 0]))
  }
  return legs
}
