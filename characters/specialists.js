import { group, box, tube, loft, panel } from './parts.js'
import { face } from './helmet.js'

function cross(parent, color, pos, size) {
  box(parent, color, pos, [size, size / 3, 0.5])
  box(parent, color, pos, [size / 3, size, 0.6])
}

// Open helmets share a headset, boom mic and padded chin strap.
function headset(root, texture, medic) {
  const head = group(root, [0, -4, 0])
  const trim = medic ? 'green' : 'blue'
  const shell = medic ? 'white' : 'cobalt'
  face(head, texture, false)
  loft(head, 'black', [
    [157, 9, 12, 3], [161, 16, 20, -0.8], [167, 19, 21, -1.4],
    [173, 21, 23, -1.1], [178, 20, 22],
  ])
  loft(head, shell, [
    [172, 22, 26, 1], [176, 23, 28, 1], [181, 21, 24], [184, 15, 18], [185, 9, 11],
  ], 16)
  loft(head, 'armor', [[171, 22, 28, 1], [173, 23, 30, 1]], 16)
  const brow = group(head, [0, 177, 14], [-0.4, 0, 0])
  box(brow, 'white', [0, 0, 0], [9, 8, 2.3], 0.8)
  if (medic) {
    cross(brow, trim, [0, 0, 1.2], 6)
    panel(head, 'black', [[-7, 172], [5, 172], [1, 169.5], [1, 171], [-7, 170]], 11.9, 1.5)
  } else {
    box(brow, 'black', [0, 0, 1.4], [6, 4, 2], 0.45)
    box(brow, 'azure', [0, 0, 2.5], [4, 1.5, 0.5])
    box(head, 'cobalt', [0, 172, 14], [19, 1.6, 8], 0.6)
  }
  for (const s of [-1, 1]) {
    box(head, trim, [6*s, 180, 9.8], [3, 10, 2], 0.4, [-0.65, 0.4*s, 0])
    tube(head, 'black', [10*s, 168, 0], [4*s, 157.5, 9], 1.4)
    for (const [color, x, r] of [
      ['black', 11, 6.8], [trim, 12.6, 5.8], [shell, 13, 4], [trim, 13.5, 2.6],
    ]) tube(head, color, [(x-2)*s, 168, 0], [x*s, 168, 0], r, r, 16)
  }
  tube(head, 'steel', [-12, 167, 1], [-9, 163, 11], 0.6)
  tube(head, 'black', [-9, 163, 11], [-4, 162, 14], 0.65)
  box(head, 'armor', [-4, 162, 14], [4, 2.5, 2.3], 0.6)
}

function medicGear(root) {
  const bag = group(root, [-16, 77, 9], [0, -0.52, -0.14])
  box(bag, 'white', [0, 0, 0], [16, 18, 9], 2)
  box(bag, 'green', [0, 0, 4], [13, 14, 3], 1.2)
  cross(bag, 'white', [0, 0, 5.5], 9)
  for (const s of [-1, 1]) {
    const patch = group(root, [s * 22, 142, 10], [0, s * 0.4, 0])
    box(patch, 'green', [0, 0, 0], [10, 10, 4], 1.2)
    cross(patch, 'white', [0, 0, 2.1], 7)
    for (const x of [4, 9, 14]) {
      const vial = group(root, [s*x, 100, 14 - x*0.2], [0, 0, s*0.12])
      tube(vial, 'green', [0, -6, 0], [0, 6, 0], 2.4)
      for (const y of [-6, 4]) tube(vial, 'white', [0, y, 0], [0, y+2, 0], 2.6)
      tube(vial, 'mint', [0, 2, 0], [0, 3, 0], 2.5)
    }
  }
  box(root, 'white', [0, 131, -17], [25, 28, 10], 3)
  cross(root, 'green', [0, 131, -22], 14)
}

function scoutGear(root) {
  const drone = group(root, [48, 157, 3], [0.16, -0.32, -0.13])
  loft(drone, 'cobalt', [[-5, 10, 10], [0, 19, 17], [5, 14, 14], [6, 9, 8]])
  loft(drone, 'white', [[1, 19, 17], [4, 16, 15], [5, 13, 13]])
  for (const [color, z, r] of [['black', 9, 5], ['blue', 10, 4], ['cyan', 11, 2.5]])
    tube(drone, color, [0, 0, z-4], [0, 0, z], r)
  for (const s of [-1, 1]) {
    box(drone, 'steel', [s*10, 1, 0], [7, 3, 4], 0.4)
    tube(drone, 'armor', [s*13, -3, 0], [s*13, 4, 0], 3.4, 4)
    tube(drone, 'white', [s*13, 1, 0], [s*13, 4, 0], 4.4)
    tube(drone, 'cobalt', [s*13, 4, 0], [s*13, 5, 0], 3.7)
    tube(drone, 'azure', [s*13, -4, 0], [s*13, -2, 0], 2.6)
    tube(drone, 'black', [s*5, 4, 0], [s*7, 10, 0], 0.75, 0.3)
  }
  loft(root, 'cobalt', [[147, 27, 30], [151, 35, 32], [155, 29, 27], [157, 23, 20]])
  panel(root, 'blue', [[-16, 151], [12, 153], [-2, 141], [-11, 145]], 14, 3, 0.5)
  panel(root, 'cobalt', [[-14, 149], [8, 152], [-6, 147]], 15.8, 0.5)
  box(root, 'armor', [-17, 136, -11], [10, 28, 13], 2)
  box(root, 'cobalt', [-17, 135, -17], [8, 19, 3], 0.8)
  for (const y of [131, 135, 139])
    box(root, 'azure', [-17, y, -18.5], [5, 1, 0.7])
  for (const x of [-15, -20]) {
    tube(root, 'black', [x, 146, -11], [x, 162, -11], 1.8)
    tube(root, 'armor', [x, 162, -11], [x, x === -15 ? 182 : 173, -11], 0.8)
  }
}

function bulwark(root) {
  const head = group(root, [0, 167, 0])
  loft(head, 'armor', [
    [-14, 14, 17, 3], [-8, 22, 24, 1], [2, 26, 27], [10, 21, 24], [14, 12, 15],
  ])
  loft(head, 'amber', [[4, 27, 31, 1], [10, 23, 26], [14, 16, 18], [15, 9, 12]])
  box(head, 'steel', [0, 10, 12], [6, 12, 3], 0.65, [-0.53, 0, 0])
  panel(head, 'black', [[-11, 5], [11, 5], [9, -3], [0, -8], [-9, -3]], 11, 7, 0.5)
  for (const s of [-1, 1]) {
    const side = group(head)
    side.scale.x = s
    panel(side, 'orange', [[0, 0], [10, 3], [9, 0], [0, -4]], 14.7, 1)
    panel(side, 'steel', [[4, -6], [10, -1], [9, -8], [5, -12]], 11, 4, 0.4)
    tube(side, 'black', [10, 0, 0], [14, 0, 0], 6)
    tube(side, 'amber', [14, 0, 0], [15, 0, 0], 4.5)
    const pad = group(root, [s*31, 142, 0], [0, 0, s*0.42])
    loft(pad, 'steel', [[-9, 27, 32], [-4, 30, 34], [8, 27, 32], [13, 14, 22]])
    loft(pad, 'amber', [[-3, 31, 35], [8, 28, 33], [14, 16, 24]])
    box(pad, 'armor', [0, 2, 16], [12, 7, 3], 0.6)
    box(pad, 'white', [0, 2, 17.5], [9, 2, 0.4])
  }
  panel(head, 'armor', [[-6, -8], [0, -4], [6, -8], [3, -14], [-3, -14]], 12, 5, 0.4)
  for (const y of [-8, -10, -12]) box(head, 'black', [0, y, 14.5], [5, 1, 0.5])
  const shield = group(root, [46, 59, 21], [0, 0.54, 0])
  box(shield, 'black', [-4, 42, -5], [13, 19, 11], 1.4)
  panel(shield, 'steel', [
    [-20, 46], [-12, 54], [12, 54], [20, 46], [20, -42], [12, -52], [-12, -52], [-20, -42],
  ], 0, 8, 1)
  panel(shield, 'armor', [[-14, 42], [0, 51], [14, 42], [14, -38], [0, -48], [-14, -38]], 4, 3, 0.7)
  for (const s of [-1, 1]) {
    const side = group(shield)
    side.scale.x = s
    panel(side, 'amber', [[0, 47], [12, 54], [21, 46], [21, -41], [14, -48], [12, 36]], 5, 3, 0.5)
    panel(side, 'white', [[0, 32], [9, 37], [9, 23], [0, 13], [7, 24], [7, 31], [0, 26]], 6, 1)
    for (const y of [-38, -11, 17, 43]) {
      box(side, 'steel', [18, y, 5], [9, 10, 6], 0.75)
      tube(side, 'black', [18, y, 8], [18, y, 8.6], 1.2, 1.2, 6)
    }
  }
}

export function specialist(name, root, texture) {
  if (name === 'Bulwark') return bulwark(root)
  headset(root, texture, name === 'Nova')
  if (name === 'Nova') medicGear(root)
  else scoutGear(root)
}
