import { group, box, tube, loft, panel } from './parts.js'
import { hologram } from './cloaks.js'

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
  hologram(root, [41, 133, 18], 'azure')
  box(root, 'armor', [-16, 136, -9], [10, 28, 13], 2)
  box(root, 'cobalt', [-17, 135, -17], [8, 19, 3], 0.8)
  for (const y of [131, 135, 139])
    box(root, 'azure', [-17, y, -18.5], [5, 1, 0.7])
  for (const x of [-15, -20]) {
    tube(root, 'black', [x, 146, -11], [x, 162, -11], 1.8)
    tube(root, 'armor', [x, 162, -11], [x, x === -15 ? 182 : 173, -11], 0.8)
  }
}

function bulwark(root) {
  const shield = group(root, [44, 61, 8], [0, 0.46, 0])
  box(shield, 'black', [-9, 42, -5], [14, 19, 11], 1.4)
  box(shield, 'armor', [0, 0, -5], [32, 90, 4], 1)
  for (const y of [-28, 22]) box(shield, 'steel', [0, y, -8], [19, 4, 4], 0.8)
  panel(shield, 'steel', [
    [-20, 46], [-12, 54], [12, 54], [20, 46], [20, -42], [12, -52], [-12, -52], [-20, -42],
  ], 0, 8, 1)
  panel(shield, 'armor', [[-14, 42], [0, 51], [14, 42], [14, -38], [0, -48], [-14, -38]], 4, 3, 0.7)
  for (const s of [-1, 1]) {
    const side = group(shield)
    side.scale.x = s
    panel(side, 'amber', [[0, 47], [12, 54], [21, 46], [21, -41], [14, -48], [12, 36]], 5, 3, 0.5)
    panel(side, 'white', [[0, 32], [9, 37], [9, 23], [0, 13], [7, 24], [7, 31], [0, 26]], 6, 1)
    tube(side, 'orange', [2, -45, 6], [11, -37, 6], 0.7)
    box(side, 'black', [10, -8, 5.5], [1, 50, 1])
    for (const y of [-38, -11, 17, 43]) {
      box(side, 'steel', [18, y, 5], [9, 10, 6], 0.75)
      tube(side, 'black', [18, y, 8], [18, y, 8.6], 1.2, 1.2, 6)
    }
  }
}

export function specialist(name, root) {
  if (name === 'Bulwark') bulwark(root)
  if (name === 'Echo') scoutGear(root)
}
