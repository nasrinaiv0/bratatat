import { Mesh, MeshStandardMaterial, PlaneGeometry } from 'three'
import { group, box, oval, tube, loft, panel, materials } from './parts.js'
import { face } from './helmet.js'

// Taper the locks from the scalp out to individual swept points.
function lock(head, color, points) {
  loft(head, color, points.map(([x, y, z, r]) => [y, r, r * 1.35, z, x]), 7)
}

// Each row gives height, horizontal center, depth and half width. Build
// both sides of the folds so the lining is visible all the way around.
function drape(root, rows, fabric, trim) {
  function point([y, x, z, width], u) {
    return [x + width * u, y, z + 7 * u + 2.3 * Math.cos(3 * Math.PI * u)]
  }
  for (const side of [-1, 1]) {
    const cloth = new PlaneGeometry(1, 1, 24, rows.length - 1)
    rows.forEach((row, i) => {
      for (let j = 0; j <= 24; j++) {
        const p = point(row, (j / 12 - 1) * side)
        cloth.attributes.position.setXYZ(i * 25 + j, ...p)
      }
    })
    cloth.computeVertexNormals()
    root.add(new Mesh(cloth, materials[fabric]))
    for (let i = 1; i < rows.length; i++)
      tube(root, trim, point(rows[i - 1], side), point(rows[i], side), 0.85)
  }
  for (const u of [-0.76, 0.76]) {
    for (let i = 1; i < rows.length; i++)
      tube(root, trim, point(rows[i - 1], u), point(rows[i], u), 0.4)
  }
  for (let j = -12; j < 12; j++)
    tube(root, trim, point(rows.at(-1), j / 12), point(rows.at(-1), (j + 1) / 12), 1.15)
}

function glasses(head, pyra) {
  const tint = new MeshStandardMaterial({
    color: pyra ? 0xff6700 : 0x26e2ec, roughness: 0.12,
    transparent: true, opacity: pyra ? 0.64 : 0.3, depthWrite: false,
  })
  for (const sign of [-1, 1]) {
    const lens = group(head)
    lens.scale.x = sign
    const edge = pyra ? 'orange' : 'aqua'
    const glass = group(lens, [0, 169, 14.4], [0, 0.33, 0])
    panel(glass, 'black', [[0, 1], [10, 3], [9, -1], [5, -3], [2, -3], [0, -1]], 0, 0.2).material = tint
    tube(glass, 'black', [0, 1, 0], [10, 3, 0], 0.55)
    tube(glass, edge, [1, 0.5, 0.2], [10, 2.5, 0.2], 0.22)
    tube(glass, edge, [2, -3, 0], [5, -3, 0], 0.18)
    tube(lens, 'black', [9.5, 171.7, 11], [9.6, 169, 1], 0.65)
    tube(lens, 'armor', [8, 168, 3], [11, 168, 3], 3.5)
    tube(lens, edge, [11, 168, 3], [11.3, 168, 3], 2.5)
    tube(lens, 'black', [11.2, 168, 3], [11.6, 168, 3], 1.6)
  }
}

function pyra(root, head) {
  glasses(head, true)
  // High tie with a red plume swept behind the left shoulder.
  tube(head, 'red', [-3, 178, -7], [-7, 182, -10], 5.5, 4.5)
  for (let i = -2; i <= 2; i++) {
    lock(head, i % 2 ? 'red' : 'wine', [
      [-27 + i * 3, 146 + i * i * 3, -24, 0.2],
      [-23 + i * 2, 163, -21, 6], [-20 + i * 2, 176, -17, 7],
      [-13 + i, 185, -14, 8], [-9 + i, 187, -11, 2],
    ])
    tube(head, 'black', [-6, 181, -10], [-13 + i, 184, -14], 3.2, 4)
  }
  for (const s of [-1, 1]) {
    lock(head, 'red', [[s * 12, 169, -7, 0.2], [s * 8, 176, -3, 4], [1, 181, 0, 3]])
    lock(head, 'black', [[s * 8, 164, 9, 0.3], [s * 7.5, 174, 10, 4], [s * 4, 180, 5, 7]])
    tube(head, 'red', [s * 8, 176, 11], [s * 3, 180, 7], 0.48, 1)
    const hip = group(root, [s * 22, 94, 0], [0, s * 0.35, s * 0.24])
    for (const x of [-3, 3]) {
      tube(hip, 'black', [x, -7, 0], [x, 9, 0], 3.5)
      tube(hip, 'amber', [x, -6, 0], [x, 6, 0], 3.8)
      for (const y of [-3, 4]) tube(hip, 'wine', [x, y, 0], [x, y + 1, 0], 4)
      tube(hip, 'hot', [x, -6, 0], [x, -4, 0], 4)
    }
    const trail = group(root, [s * 23, 89, -2], [0.22, 0, 0])
    trail.scale.x = s
    panel(trail, 'orange', [[-1,0],[5,0],[11,-18],[13,-12],[18,-47],[10,-37],[7,-42]], 0, 1)
    panel(trail, 'hot', [[1,-2],[5,-3],[11,-25],[13,-23],[16,-43],[8,-33]], 0, 1.4)
  }
}

function glitch(root, head) {
  glasses(head, false)
  for (let i = -2; i <= 2; i++) {
    lock(head, i % 2 ? 'cobalt' : 'teal', [
      [-21 + i * 2, 154 + i * 3, 2 + i, 0.2], [-14 - i, 164 + i, i * 3, 6],
      [-10 + i, 175, i * 3, 8], [-6, 180 - Math.abs(i), i * 4, 9], [3, 182, i * 2, 2],
    ])
  }
  lock(head, 'teal', [[-18, 174, -4, 0.2], [-6, 180, -1, 5], [5, 182, 0, 1]])
  lock(head, 'teal', [[-14, 161, 11, 0.3], [-10, 172, 12, 4], [-4, 178, 11, 7], [5, 181, 7, 1]])
  for (const sign of [-1, 1]) {
    const side = group(root)
    side.scale.x = sign
    drape(side, [[99, 15, -8, 8], [77, 20, -14, 13], [51, 28, -18, 15],
      [32, 37, -23, 12], [19, 48, -28, 2]], 'black', 'teal')
    tube(side, 'aqua', [27, 73, -10], [40, 37, -14], 0.55)
    const pouch = group(side, [18, 92, 7], [0, 0.37, 0.2])
    box(pouch, 'teal', [0, 0, 0], [9, 16, 5], 0.8)
    box(pouch, 'black', [0, 0, 2.7], [7, 13, 1.4], 0.4)
    for (const y of [1, 4]) box(pouch, 'aqua', [0, y, 3.5], [4, 1, 0.4])
  }
  const bot = group(root, [39, 166, -4], [-0.2, -0.4, 0.38])
  box(bot, 'armor', [0, 0, 0], [10, 10, 10], 1.6)
  for (const s of [-1, 1]) {
    tube(bot, 'teal', [0, 0, 0], [0, s * 10, 0], 3, 1)
    tube(bot, 'teal', [0, 0, 0], [s * 10, 0, 0], 3, 1)
    tube(bot, 'black', [0, 0, 5 * s], [0, 0, 6 * s], 4)
    tube(bot, 'aqua', [0, 0, 6 * s], [0, 0, 6.4 * s], 2.6)
  }
}

function sol(root, head) {
  for (let i = -2; i <= 2; i++) {
    lock(head, i === 1 ? 'suit' : 'black', [
      [i * 3, 174 + i % 2, 10, 1], [i * 3, 177, 9, 6],
      [i * 2.6 - 1, 180, 8, 6], [i * 2.6 + 1, 182, 2, 5], [i * 3 + 5, 185 - Math.abs(i), -2, 0.4],
    ])
  }
  lock(head, 'black', [[-5, 171, 13, 0.15], [-4, 176, 12, 3], [2, 181, 8, 5]])
  loft(root, 'cobalt', [[146, 31, 24], [152, 30, 25], [157, 36, 15, -6]])
  loft(root, 'gold', [[156, 36, 18, -5], [158, 37, 15, -6]])
  drape(root, [[149, 18, -11, 13], [137, 21, -23, 16], [100, 20, -27, 22],
    [66, 24, -34, 25], [29, 27, -41, 27], [13, 31, -45, 28]], 'cobalt', 'gold')
  const pad = group(root, [25, 143, 0], [0, 0, 0.43])
  loft(pad, 'gold', [[-8, 25, 30], [3, 23, 29], [8, 18, 22], [10, 14, 18]])
  loft(pad, 'cobalt', [[-6, 26, 31], [2, 25, 30], [7, 19, 24]])
  for (const sign of [-1, 1]) {
    const wing = group(pad, [0, -1, 15.9], [0, sign * 0.28, 0])
    wing.scale.x = sign
    for (let i = 0; i < 3; i++)
      panel(wing, 'gold', [[0, -i * 1.5], [9 - i * 2, 5 - i * 2.5], [6 - i, 2 - i * 2], [0, -1 - i * 1.5]], 0, 1.35)
    box(root, 'gold', [sign * 12, 93, 12], [5, 15, 4], 0.6, [0, sign * 0.4, sign * 0.24])
  }
  tube(pad, 'gold', [0, -1, 14], [0, -1, 16], 2.3)
  tube(pad, 'blue', [0, -1, 16], [0, -1, 16.5], 1.5)
}

export function leader(name, root, texture) {
  const head = group(root, [0, -4, 0])
  const skin = new MeshStandardMaterial({ color: name === 'Glitch' ? 0xbb846d : 0x995d41, roughness: 0.9 })
  loft(head, 'black', [[157, 12, 13, 0], [162, 16, 17], [172, 18, 19], [177, 16, 18]])
  loft(head, 'black', [[158, 8, 10, 5], [161, 13, 16, 3],
    [166, 16, 19, 1], [174, 17, 20, 1]]).material = skin
  for (const x of [-8, 8]) oval(head, 'black', [x, 166, 2], [3, 5.5, 4]).material = skin
  loft(head, 'black', [[162, 15, 11, -4], [171, 19, 16, -2],
    [175, 20, 23, 1], [180, 17, 19], [182, 10, 13]], 16)
  face(head, texture, false)
  const details = { Pyra: pyra, Glitch: glitch, Sol: sol }
  details[name](root, head)
}
