import { group, box, tube, loft, panel } from './parts.js'

// Hardware on the right half is repeated on the left, including the webbing
// that goes over the shoulder and joins the plates to the pack.
function harness(side) {
  box(side, 'black', [13, 148, -1], [5.8, 5, 18], 0.7)
  for (const z of [-6, 5]) {
    box(side, 'armor', [13, 150, z], [6, 3, 3], 0.35)
    box(side, 'red', [13, 151.5, z], [4.2, 0.6, 1.4], 0.12)
  }
  for (const face of [1, -1]) {
    const strap = group(side, [12, 145, 10.6 * face], [-0.77 * face, 0, -0.46])
    strap.scale.z = face
    box(strap, 'black', [0, 0, 0], [5.8, 15, 3.8], 0.65)
    box(strap, 'armor', [0, 0, 1.9], [4.2, 13, 0.6])
    for (const y of [4, -2]) {
      box(strap, 'steel', [0, y, 2.2], [6.2, 3.2, 1.2], 0.35)
      box(strap, 'black', [0, y, 2.7], [5.3, 2.2, 0.7])
      box(strap, 'red', [0, y, 3.1], [4.5, 1.4, 0.35])
    }
    for (const y of [0, 1, 2]) box(strap, 'black', [0, y, 2.2], [4, 0.4, 0.3])
  }
  const tab = group(side, [5, 147, 10.6], [-0.25, 0.35, 0.21])
  box(tab, 'black', [0, 0, 0], [4.8, 7, 2.8], 0.45)
  box(tab, 'wine', [0, 0, 1.4], [3.5, 5.2, 0.6], 0.2)
  tube(tab, 'silver', [0, 1, 1.6], [0, 1, 1.9], 0.46, 0.46, 6)
}

function chest(side) {
  // Angle the shells around the ribcage, keeping the central light recessed.
  const plate = group(side, [10, 138, 11.2], [0, 0.42, 0])
  panel(plate, 'black', [
    [-8, 4], [6, 10], [10, 6], [8, -6], [2, -12], [-8, -8],
  ], 0, 4, 0.45)
  panel(plate, 'wine', [
    [-7, 3], [5, 8], [8, 5], [5, -6], [2, -10], [-6, -6],
  ], 2, 1.25, 0.35)
  panel(plate, 'red', [
    [-7, 3], [-1, 4], [4, 8], [7, 5], [2, -1], [-3, -3], [-7, -2],
  ], 2.9, 1, 0.28)
  panel(plate, 'red', [
    [4, 0], [6, 2], [5, -5], [2, -9], [-2, -7], [-1, -3],
  ], 2.8, 0.9, 0.25)
  box(plate, 'armor', [4.1, 1, 3.6], [3.9, 1.6, 0.55], 0.16, [0, 0, 0.76])
  box(plate, 'cyan', [4.1, 1, 3.9], [2.5, 0.55, 0.2], 0, [0, 0, 0.76])
  panel(plate, 'armor', [[-6, 0], [-4, 0], [0, -6], [-2, -7]], 3.3, 0.75, 0.12)
  box(plate, 'steel', [2, -6, 3.4], [3, 2.4, 0.5], 0, [0, 0, 0.53])
  for (const [x, y] of [[5, 4], [2, -4], [-4, 1], [-3, -3]]) {
    tube(plate, 'steel', [x, y, 3.2], [x, y, 3.65], 0.56, 0.56, 6)
    tube(plate, 'black', [x, y, 3.6], [x, y, 3.8], 0.34, 0.34, 6)
  }
  for (let i = 0; i < 3; i++) {
    const rib = group(side, [16 + i, 111 + i * 6, 0], [0, 0, -0.14])
    box(rib, 'black', [0, 0, 0], [5.8, 5.7, 14], 0.9)
    box(rib, 'armor', [2.6, 0, 0], [1.2, 4.2, 10], 0.45)
  }
}

function utilityBelt(body) {
  loft(body, 'black', [
    [94, 39, 26], [95, 41, 27], [101, 41, 27], [102, 39, 26],
  ], 16)
  box(body, 'armor', [0, 98, 13.2], [10, 6.5, 2.3], 0.6)
  for (const face of [1, -1]) {
    const buckle = group(body, [0, 98, face * 13.6], [0, face > 0 ? 0 : Math.PI, 0])
    box(buckle, 'steel', [0, 0, 0.6], [8.5, 5.2, 1], 0.3)
    panel(buckle, 'armor', [
      [-3.3, 2], [-1, 2], [0, 1], [1, 2], [3.3, 2], [3.3, -2], [1, -2],
      [0, -1], [-1, -2], [-3.3, -2],
    ], 1.1, 0.6, 0.16)
  }
  for (let i = 0; i < 12; i++) {
    const angle = (i + 0.5) * Math.PI / 6
    const position = [20.5 * Math.sin(angle), 98, 13.5 * Math.cos(angle)]
    box(body, 'steel', position, [2.3, 7, 2], 0.25, [0, angle, 0])
  }
}

function breastplate(body) {
  for (const y of [126, 131, 136, 141]) {
    box(body, 'black', [0, y, 13], [14, 5, 4], 0.7)
    for (const x of [-3.3, 3.3]) box(body, 'armor', [x, y, 14.5], [6.2, 4, 2], 0.55)
  }
  panel(body, 'red', [
    [-8, 142], [-3, 141], [3, 141], [8, 142], [7, 137], [-7, 137],
  ], 15.6, 2.2, 0.35)
  box(body, 'steel', [0, 142.6, 15], [4.2, 2.3, 1.4], 0.28)
  box(body, 'black', [0, 137, 15.7], [11, 4, 2.7], 0.45)
  box(body, 'cyan', [0, 137, 17.1], [8.6, 1.15, 0.6], 0.18)
}

function pouches(side) {
  const loop = group(side, [11.7, 98, 11.4], [0, 0.42, 0.2])
  box(loop, 'black', [0, -2, 0], [4.2, 14, 2.7], 0.5)
  box(loop, 'wine', [0, 0, 1], [4.6, 7.5, 1.7], 0.35)
  for (const y of [-6, 1]) box(loop, 'steel', [0, y, 1.8], [4.6, 1, 0.6])
  box(loop, 'armor', [0, -1, 1.9], [2, 2.5, 0.6])
  box(side, 'black', [19, 97, -1], [6.5, 12, 9], 1)
  box(side, 'armor', [22, 99, -1], [2, 7.4, 8.5], 0.65)
  box(side, 'wine', [23, 97, -1], [0.7, 3, 2.2], 0.15)
  for (const angle of [0.21, 0.65]) {
    const pouch = group(side, [16 * Math.sin(angle), 116, 12.8 * Math.cos(angle)], [0, angle, 0])
    box(pouch, 'black', [0, 0, 0], [6.4, 15, 5], 0.55)
    box(pouch, 'armor', [0, 2.7, 1.8], [5.4, 8, 3], 0.5)
    box(pouch, 'armor', [0, -4, 2.4], [4.8, 5.3, 0.6])
    for (const x of [-2, 2]) box(pouch, 'steel', [x, 2.8, 3.3], [0.4, 6, 0.35])
    box(pouch, 'steel', [0, 0, 3.2], [1.8, 3.8, 0.65], 0.2)
    box(pouch, 'red', [0, -1, 3.6], [1.5, 1.2, 0.35])
  }
}

function pack(back) {
  panel(back, 'black', [
    [-11, 15], [11, 15], [14, 10], [10, -11], [6, -21], [-6, -21],
    [-10, -11], [-14, 10],
  ], 0, 9, 0.9)
  panel(back, 'armor', [
    [-9, 14], [9, 14], [6, 6], [4, 3], [4, -7], [6, -10],
    [6, -16], [-6, -16], [-6, -10], [-4, -7], [-4, 3], [-6, 6],
  ], 4.5, 2, 0.45)
  box(back, 'black', [0, 10.8, 5.6], [11, 3.2, 1.5], 0.25)
  box(back, 'wine', [0, 10.5, 6.4], [8, 1, 0.5])
  box(back, 'black', [0, -1, 5.8], [4, 14, 1.6], 0.45)
  box(back, 'cyan', [0, -1, 6.6], [1.55, 10.5, 0.6], 0.28)
  for (const y of [-11, -13, -15]) {
    box(back, 'black', [0, y, 5.6], [8, 1, 0.55], 0.2)
  }
  for (const sign of [-1, 1]) {
    box(back, 'steel', [sign * 6.3, 8, 5.7], [1.6, 12.5, 0.85], 0.22, [0, 0, -sign * 0.5])
    for (const y of [-7, 4]) {
      tube(back, 'steel', [sign * 3, y, 5.3], [sign * 3, y, 6], 0.55, 0.55, 6)
    }
    const wing = group(back, [9 * sign, 0, 4], [0, 0.47 * sign, 0])
    wing.scale.x = sign
    panel(wing, 'wine', [
      [-3, 3], [4, 14], [9, 11], [6, -6], [0, -9], [-3, -6],
    ], 0, 3.4, 0.45)
    panel(wing, 'red', [
      [-2, 3], [4, 12], [7, 10], [4, -2], [0, -6], [-2, -5],
    ], 1.9, 1, 0.35)
    box(wing, 'cyan', [3.5, 5.5, 2.5], [0.65, 4.4, 0.3], 0, [0, 0, -0.34])
    panel(wing, 'wine', [[-2, 3], [1, -1], [5, -5], [0, -7], [-2, -5]], 2.3, 0.9, 0.2)
    for (const [x, y] of [[5, 9], [0, -4]]) {
      tube(wing, 'steel', [x, y, 2.3], [x, y, 2.9], 0.58, 0.58, 6)
    }
    box(wing, 'wine', [1, -14, -0.8], [5.5, 8, 4.8], 0.7, [0, 0, -0.25])
    box(wing, 'red', [1, -14, 1.5], [3.8, 6, 0.8], 0.25, [0, 0, -0.25])
    box(wing, 'armor', [5.2, -14, 0.5], [4, 4.3, 1.6], 0.3, [0, 0, -0.25])
  }
}

export function torso() {
  const body = group()
  loft(body, 'suit', [
    [96, 35, 24], [103, 34, 23], [118, 39, 25], [132, 45, 26],
    [141, 46, 24], [146, 40, 21], [150, 21, 16],
  ], 16)
  loft(body, 'black', [
    [143, 20, 18], [148, 23, 23], [151, 25, 24], [153, 23, 23], [154, 19, 19],
  ])
  loft(body, 'armor', [[149, 24, 23], [151, 26, 25], [152, 25, 24]])
  loft(body, 'black', [[151, 26.5, 25.5], [152, 26, 25], [153, 24, 23]])
  loft(body, 'black', [[109, 38, 27], [117, 39, 28], [123, 40, 27]])
  breastplate(body)
  for (const sign of [-1, 1]) {
    const side = group(body)
    side.scale.x = sign
    harness(side)
    chest(side)
    pouches(side)
  }
  utilityBelt(body)
  pack(group(body, [0, 130, -11], [0, Math.PI, 0]))
  return body
}
