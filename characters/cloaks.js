import { Mesh, PlaneGeometry, MeshBasicMaterial } from 'three'
import { halo, box, group, loft, materials, panel, tube } from './parts.js'
import { face } from './helmet.js'

// Sew rows of points into a folded surface with a contrasting lining.
function fabric(parent, color, lining, rows) {
  for (const [side, finish] of [color, lining].entries()) {
    const sheet = new PlaneGeometry(1, 1, rows[0].length - 1, rows.length - 1)
    sheet.attributes.position.array.set(rows.flat(2))
    if (side) sheet.index.array.reverse()
    sheet.computeVertexNormals()
    parent.add(new Mesh(sheet, materials[finish]))
  }
}

function seam(parent, color, points, radius) {
  for (let i = 1; i < points.length; i++)
    tube(parent, color, points[i - 1], points[i], radius, radius, 6)
}

function hood(root, frost, texture) {
  const head = group(root, [0, -4, 0])
  loft(head, 'black', [
    [156, 10, 11, 4], [160, 15, 18, 1], [165, 20, 22], [173, 21, 22], [181, 14, 15],
  ])
  if (frost) {
    face(head, texture)
    loft(head, 'silver', [[174, 20, 23, 2], [178, 21, 24, 2], [182, 12, 14]])
    box(head, 'blue', [0, 176, 13], [11, 2, 2], 0.45)
  } else {
    panel(head, 'armor', [[-5, 162], [0, 166], [5, 162], [3, 156], [0, 155], [-3, 156]], 10, 3, 0.42)
    for (const y of [158, 159.5, 161]) box(head, 'black', [0, y, 11.6], [4, 0.64, 0.65])
  }
  // Half-width, depth and the angle of the opening vary along the hood.
  const profile = [
    [150, 18, 20, 0.31], [156, 17, 19, 0.46], [163, 15, 19, 0.64],
    [171, 14, 19, 0.82], [175, 13.2, 20, 0.66], [178, 12, 20, 0.42],
    [181, 10, 18, 0], [184, 6, 10, 0], [185, 0.1, 0.1, 0],
  ]
  for (const s of [-1, 1]) {
    const side = group(head)
    side.scale.x = s
    const rows = profile.map(([y, w, d, gap]) => Array.from({ length: 13 }, (_, i) => {
      const a = gap + (Math.PI - gap) * i / 12
      return [w * Math.sin(a), y - 2 * Math.sin(a), d * Math.cos(a) - 1]
    }))
    fabric(side, frost ? 'blue' : 'black', frost ? 'ice' : 'suit', rows)
    const lip = rows.slice(0, 7).map((row) => row[0])
    seam(side, frost ? 'white' : 'armor', lip, 1.3)
    seam(side, frost ? 'azure' : 'purple', lip.map(([x, y, z]) => [x, y, z + 1.2]), 0.34)
    seam(side, frost ? 'white' : 'violet', rows.map((row) => row[4]), 0.52)
    if (frost) {
      panel(side, 'silver', [[6, 174], [8, 174], [9, 155], [6, 159], [7, 165]], 8, 4, 0.15)
    } else {
      const mask = group(side, [0, 167, 12], [0, 0.27, 0])
      panel(mask, 'black', [[0, -3], [9, 0], [9, 7], [0, 5]], -1, 3, 0.28)
      panel(mask, 'purple', [[0, -1.8], [3, 1.7], [8, 4], [4, 0.4], [0, -4]], 0.85, 0.5)
    }
  }
  // Layered scarf folds overlap the hood at the neck.
  for (let i = 0; i < 3; i++) {
    const wrap = group(root, [0, 145 + i * 3, 0], [0.19, 0, i % 2 ? 0.18 : -0.1])
    const width = 46 - i * 5
    loft(wrap, frost ? 'blue' : i === 1 ? 'violet' : 'suit', [
      [-3, width - 3, 32], [0, width, 38], [3, width - 2, 35],
    ], 16)
  }
  if (frost) {
    for (let i = 0; i < 32; i++) {
      const a = Math.PI * i / 16
      const tuft = group(root, [19 * Math.sin(a), 146 - 3 * Math.cos(a), 15 * Math.cos(a)], [0, a, 0])
      tube(tuft, i % 3 ? 'white' : 'ice', [0, 4, 0], [2, -5 - i % 4, 7], 4.7, 0.2, 6)
    }
  }
}

function hologram(root) {
  const display = group(root, [47, 151, 14], [-0.1, -0.44, -0.15])
  box(display, 'black', [0, 0, 0], [24, 20, 0.4]).material = new MeshBasicMaterial({
    color: 0xac5fff, transparent: true, opacity: 0.38, depthWrite: false,
  })
  for (const s of [-1, 1]) {
    box(display, 'purple', [0, 10 * s, 0], [24, 0.5, 0.5])
    box(display, 'purple', [12 * s, 0, 0], [0.5, 20, 0.5])
  }
  for (let i = 0; i < 8; i++) {
    const mark = group(display, [-3, 0, 0.5], [0, 0, i * Math.PI / 4])
    box(mark, 'purple', [0, 5, 0], [3.5, 0.7, 0.5])
  }
  for (let i = 0; i < 5; i++)
    box(display, 'purple', [7, 6 - i * 3, 0.5], [i % 2 ? 3 : 6, 0.5, 0.5])
}

function rift(root) {
  const orb = group(root, [44, 152, 15], [0, -0.4, 0])
  for (let i = 0; i < 8; i++) {
    const shard = group(orb, null, [0, 0, i * Math.PI / 4])
    box(shard, 'pink', [0, 10, 0], [6, 3.4, 4], 0.8)
    box(shard, 'magenta', [0, 8.2, 0], [4, 0.8, 4])
  }
  tube(orb, 'magenta', [0, 0, -2], [0, 0, 2], 3.5, 2)
  halo(orb, 0xff38c6, [0, 0, 3], 12)

  loft(root, 'black', [
    [153, 9, 12, 4], [160, 18, 20, 2], [169, 22, 25], [177, 17, 20], [181, 9, 11],
  ], 16)
  panel(root, 'armor', [[-5, 173], [0, 180], [5, 173], [0, 170]], 8, 4, 0.35)
  box(root, 'magenta', [0, 174.5, 10.3], [1.2, 4.5, 0.65], 0.28)
  for (const y of [164, 167, 170])
    box(root, 'pink', [0, y, -12], [7, 1, 1.5], 0.25)
  for (const s of [-1, 1]) {
    const ear = group(root)
    ear.scale.x = s
    tube(ear, 'pink', [8, 166, 0], [12, 166, 0], 5.3, 4)
    tube(ear, 'magenta', [12, 166, 0], [12.5, 166, 0], 2.6)
    seam(ear, 'pink', [[9, 155, 3], [12, 167, 2], [9, 177, 1], [4, 181, 0], [0, 181, 0]], 1.3)
    seam(ear, 'magenta', [[4, 164, 13], [8, 162, 9], [9.7, 166, 4]], 0.56)
    panel(ear, 'armor', [[0, 154], [6, 155], [8, 161], [4, 159], [0, 160]], 9, 3, 0.3)
    box(ear, 'pink', [3, 158, 10.8], [1.4, 6, 0.6], 0, [0, 0, -0.41])
  }
  // A single luminous eye, echoed by a smaller ring on the belt.
  for (const [x, y, z, size] of [[0, 166, 11, 1], [-12, 97, 12, 0.9]]) {
    const lens = group(root, [x, y, z], [0, x ? -0.36 : 0, 0])
    lens.scale.setScalar(size)
    for (const [color, radius, depth] of [
      ['armor', 6, 1.5], ['pink', 5.4, 2], ['magenta', 4.6, 2.5], ['black', 3.4, 3],
    ]) tube(lens, color, [0, 0, -1], [0, 0, depth], radius, radius, 24)
  }
}

export function cloak(name, root, texture) {
  const frost = name === 'Frost'
  const riftSuit = name === 'Rift'
  const color = frost ? 'ice' : riftSuit ? 'pink' : 'violet'
  const light = frost ? 'azure' : riftSuit ? 'magenta' : 'purple'
  if (name === 'Ghost') hologram(root)
  if (riftSuit) rift(root)
  else hood(root, frost, texture)

  // Flared split tails with long folds, tapering towards the heels.
  for (const sign of [-1, 1]) {
    const side = group(root)
    side.scale.x = sign
    const start = riftSuit ? 100 : 149
    const rows = Array.from({ length: 13 }, (_, i) => {
      const t = i / 12
      return Array.from({ length: 17 }, (_, j) => {
        const u = j / 16
        const spread = riftSuit ? 18 + 17 * t : 21 + 16 * t
        const split = t * t * (riftSuit ? 21 : 12)
        const x = split + (spread - split) * u
        const hem = 21 + 13 * Math.abs(u - 0.73) + (frost && j % 2 ? 9 : 0)
        const y = start + (hem - start) * t
        const folds = 2.4 * Math.sin(16 * u + t * 4)
        // Start inside the belt or collar, then clear the backpack.
        const z = i === 0
          ? (riftSuit ? -11 : -18) + 8 * u * u
          : -23 - 9 * t + 14 * u * u + folds
        return [x, y, z]
      })
    })
    fabric(side, frost ? 'blue' : 'suit', frost ? 'ice' : 'black', rows)
    for (const j of [0, 16]) {
      const edge = rows.map((row) => row[j])
      seam(side, color, edge, 1.15)
      seam(side, light, edge.map(([x, y, z]) => [x + (j ? 1 : -1), y, z]), 0.36)
    }
    seam(side, color, rows[12], 0.72)
  }
}
