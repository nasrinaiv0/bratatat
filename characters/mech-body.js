import { halo, group, box, tube, loft, panel } from './parts.js'

// Cylinders facing the viewer, for the layered core and exposed fasteners.
function disk(parent, color, x, y, z, radius, length, sides = 8) {
  tube(parent, color, [x, y, z - length], [x, y, z], radius, radius, sides)
}

function core(body) {
  const ring = group(body, [0, 143, 17])
  halo(ring, 0xff690c, [0, 0, 9.8], 17)
  for (const [color, radius, z] of [
    ['black', 11.8, 4], ['steel', 10.5, 5], ['armor', 9.6, 6],
    ['black', 8.1, 7], ['orange', 6.8, 7.5], ['steel', 6.2, 8],
    ['wine', 5.4, 8.5], ['orange', 4.7, 9], ['hot', 3, 9.3],
  ]) disk(ring, color, 0, 0, z, radius, z, 24)
  for (let i = 0; i < 12; i++) {
    const spoke = group(ring, [0, 0, 0], [0, 0, Math.PI * i / 6])
    panel(spoke, i % 3 === 0 ? 'steel' : 'armor', [
      [-2.5, 10.8], [2.5, 10.8], [1.65, 7.5], [-1.65, 7.5],
    ], 5.5, 3.4, 0.17)
    disk(spoke, 'black', 0, 9.4, 7.35, 0.72, 0.4, 6)
    box(spoke, 'black', [0, 6.1, 8], [0.65, 2.5, 1.1])
    box(spoke, 'orange', [0, 7.7, 7.35], [1.8, 0.52, 0.4])
  }
}

function head(body) {
  const crown = group(body, [0, 167.5, 5])
  tube(crown, 'black', [0, -10, 0], [0, -3, 0], 7.6, 6.8)
  loft(crown, 'armor', [
    [-8, 10, 12, 1], [-5, 15.5, 16], [2, 17, 19], [7, 13, 15], [9, 8, 9],
  ])
  loft(crown, 'steel', [[1, 10, 20, 1], [7, 7, 15], [9.3, 5, 9]], 8)
  box(crown, 'armor', [0, 8.7, 0], [2.3, 1.5, 10], 0.2)
  box(crown, 'black', [0, 1, -8.6], [9, 4.3, 1.4], 0.4)
  box(crown, 'orange', [0, 1, -9.4], [5, 0.65, 0.3])
  panel(crown, 'black', [
    [-7, 2.5], [0, 0], [7, 2.5], [6, -3], [3, -5], [2, -8], [-2, -8], [-3, -5], [-6, -3],
  ], 8, 5, 0.3)
  panel(crown, 'steel', [[-2, -3], [2, -3], [2.8, -4.5], [1.8, -7], [-1.8, -7], [-2.8, -4.5]], 10.5, 1.8, 0.18)
  for (const y of [-4.2, -5.7]) box(crown, 'black', [0, y, 11.4], [3, 0.65, 0.5])
  for (const sign of [-1, 1]) {
    const cheek = group(crown, [0, 0, 11.5], [0, sign * 0.19, 0])
    cheek.scale.x = sign
    panel(cheek, 'steel', [[0, 0.4], [2, 5.8], [5, 5.2], [7, 2.5], [3, 0.4]], -1, 2.8, 0.18)
    panel(cheek, 'orange', [[0, 0], [3, 0], [6.4, 1.65], [5.8, -0.25], [2, -2], [0, -2]], 0, 0.6)
    box(cheek, 'hot', [1.45, -0.9, 0.33], [3, 0.74, 0.2])
    disk(cheek, 'black', 4, 3, 0.65, 0.52, 0.5, 6)
    panel(cheek, 'armor', [[2, -3], [6, -1], [7, -4], [3.4, -7]], -0.5, 2, 0.2)
    tube(crown, 'black', [6 * sign, -1, 0], [8.5 * sign, -1, 0], 4.3)
    tube(crown, 'steel', [8.5 * sign, -1, 0], [9 * sign, -1, 0], 3.1)
  }
}

function vent(parent, x, y, z, width) {
  box(parent, 'black', [x, y, z], [width + 2, 4.7, 1.5], 0.35)
  box(parent, 'orange', [x, y, z + 0.8], [width, 2.85, 0.4])
  box(parent, 'hot', [x, y, z + 1.05], [width * 0.7, 1.1, 0.18])
  for (const dx of [-0.35, -0.12, 0.12, 0.35])
    box(parent, 'wine', [x + dx * width, y, z + 1.2], [0.28, 3, 0.18])
}

function ribs(side) {
  box(side, 'steel', [4.5, 157, 14], [8.6, 4.2, 5.2], 0.58, [-0.44, 0, 0.26])
  disk(side, 'black', 5.4, 157.2, 17, 0.85, 1.2, 6)
  tube(side, 'black', [17, 150, 0], [36, 150, 0], 12, 9)
  for (const x of [24, 27, 30]) tube(side, 'armor', [x, 150, 0], [x + 1.4, 150, 0], 11.7)
  disk(side, 'steel', 29, 151, 10, 5.5, 6)
  disk(side, 'black', 29, 151, 11, 4.2, 2)
  disk(side, 'armor', 29, 151, 12, 2, 2)
  const flank = group(side, [15, 143, 17], [0, 0.4, 0])
  const upper = group(flank, [1, 8, 0], [0, 0, 0.39])
  panel(upper, 'armor', [[-10, 0], [-8, 6], [5, 6], [11, 1], [7, -6], [-6, -6]], -2, 10, 0.8)
  panel(upper, 'steel', [[-9, 1], [-7, 5], [5, 5], [9, 0], [6, -3], [-7, -3]], 3.2, 2, 0.45)
  vent(upper, -0.5, 1, 4.1, 9)
  for (const x of [-6.8, 5.8]) disk(upper, 'black', x, 1, 4.6, 0.6, 0.8, 6)
  box(upper, 'armor', [0, 6, -1.5], [6, 2, 8], 0.48)
  const lower = group(flank, [2, -6, -1], [-0.25, 0, 0.6])
  panel(lower, 'black', [[-8, 5], [7, 5], [9, 2], [7, -7], [-5, -8], [-8, -5]], -2, 12, 0.7)
  panel(lower, 'armor', [[-7, 4], [6, 4], [7, 1], [5, -6], [-4, -6], [-7, -4]], 3.8, 2, 0.42)
  vent(lower, 0, 1.4, 5, 7)
  box(lower, 'steel', [0, -3, 5], [7, 2.5, 1.4], 0.32)
  for (const x of [-5, 5]) disk(lower, 'black', x, -2, 5.2, 0.65, 0.8, 6)
  tube(side, 'armor', [9, 116, 7], [20, 137, 8], 3.9, 5)
  tube(side, 'steel', [11, 119, 8], [14, 125, 8.3], 4.1)
  tube(side, 'black', [7, 119, 12], [13, 134, 15], 2.1)
  tube(side, 'orange', [9, 124, 13], [9.6, 125.5, 13.3], 2.25)
}

function pack(back) {
  box(back, 'black', [0, 148, 0], [28, 34, 14], 2)
  box(back, 'steel', [0, 149, 6], [15, 30, 6], 1.4)
  box(back, 'armor', [0, 149, 8], [13.3, 26, 4], 0.85)
  for (const y of [142, 149, 156]) vent(back, 0, y, 10, 8.5)
  for (const y of [122, 128, 134]) {
    box(back, 'armor', [0, y, 0], [10, 5, 7], 0.4)
    box(back, 'steel', [0, y, 3.4], [5, 2.8, 1.4])
  }
  for (const sign of [-1, 1]) {
    const pod = group(back, [sign * 14, 150, 4])
    pod.scale.x = sign
    box(pod, 'armor', [0, 0, 0], [12, 25, 11], 1.2)
    box(pod, 'steel', [0, 2, 5.4], [9, 14, 2], 0.7)
    box(pod, 'black', [0, 2, 6.5], [7, 10, 1])
    for (let y = -1; y <= 5; y += 2) box(pod, 'orange', [0, y, 7], [5, 0.9, 0.4])
    box(pod, 'black', [0, -9, 5.5], [6, 8, 2], 0.45)
    for (const x of [-1.4, 0, 1.4]) box(pod, 'orange', [x, -9, 6.5], [0.65, 5, 0.4])
    for (const x of [-2.4, 3.6]) {
      box(pod, 'black', [x, 14, 0], [5.7, 6, 8], 0.65)
      tube(pod, 'armor', [x, 16, 0], [x, 21, 0], 2.5, 1.5)
      tube(pod, 'steel', [x, 21, 0], [x + x * 0.33, 30, 0], 1, 0.65)
      disk(pod, 'steel', x, 14, 4.4, 1.3, 1)
    }
    // Ridged hose curving from the lower manifold to the side of the waist.
    const point = (t) => [4 * Math.sin(t) ** 2, -13 - 14 * Math.sin(t), 4 - 15 * (1 - Math.cos(t))]
    for (let i = 0; i < 14; i++) {
      tube(pod, i % 2 ? 'black' : 'armor', point(i * 0.13), point((i + 1.1) * 0.13), 2.35)
    }
    tube(pod, 'armor', point(1.64), point(1.93), 3.6)
  }
}

function pelvis(body) {
  loft(body, 'black', [[96, 19, 19], [103, 39, 28], [112, 34, 25], [116, 26, 21]])
  for (const face of [1, -1]) {
    const belt = group(body, [0, 107, face * 12], [0, face > 0 ? 0 : Math.PI, 0])
    panel(belt, 'armor', [[-8, 10], [8, 10], [6, -2], [3, -13], [-3, -13], [-6, -2]], 0, 8, 0.8)
    panel(belt, 'red', [[-6, 8], [6, 8], [3, -8], [-3, -8]], 4, 1.8, 0.25)
    box(belt, 'steel', [0, 8, 4.7], [8, 5, 2], 0.48)
    box(belt, 'armor', [0, 1, 5], [7, 1, 0.65])
    for (const s of [-1, 1]) {
      disk(belt, 'black', 3 * s, 5, 5.15, 0.7, 0.8, 6)
      disk(belt, 'black', 2 * s, -6, 5.15, 0.7, 0.8, 6)
      const rim = group(belt, [s * 14, 3, 0], [0, s * 0.36, s * 0.44])
      box(rim, 'steel', [0, 0, 0], [14, 8.5, 7], 0.7)
      box(rim, 'armor', [0, 0, 3.5], [10, 5, 1], 0.3)
      for (const x of [-4, 4]) disk(rim, 'black', x, 0, 4.3, 0.7, 0.5, 6)
    }
  }
}

export function mechBody() {
  const body = group()
  loft(body, 'black', [
    [109, 25, 20], [120, 25, 26], [135, 49, 36], [149, 56, 38],
    [158, 47, 32], [162, 24, 25],
  ], 12)
  for (const y of [118, 123, 128, 133]) {
    box(body, 'armor', [0, y, 13], [13, 4.5, 6], 0.65)
    box(body, y === 128 ? 'orange' : 'steel', [0, y, 16], [7, 2, 0.8])
  }
  for (const sign of [-1, 1]) {
    const side = group(body)
    side.scale.x = sign
    ribs(side)
  }
  head(body)
  core(body)
  pack(group(body, [0, 0, -15], [0, Math.PI, 0]))
  pelvis(body)
  return body
}
