import { DoubleSide, Mesh, MeshBasicMaterial, PlaneGeometry } from 'three'
import { halo, box, group, materials, tube } from './parts.js'

// A single folded sheet remains visible from both sides during the turn.
export function fabric(parent, color, rows) {
  const sheet = new PlaneGeometry(1, 1, rows[0].length - 1, rows.length - 1)
  sheet.attributes.position.array.set(rows.flat(2))
  sheet.computeVertexNormals()
  const cloth = materials[color].clone()
  cloth.side = DoubleSide
  parent.add(new Mesh(sheet, cloth))
}

export function seam(parent, color, points, radius) {
  for (let i = 1; i < points.length; i++)
    tube(parent, color, points[i - 1], points[i], radius, radius, 6)
}

export function hologram(root, origin, light) {
  const sign = Math.sign(origin[0])
  const display = group(root, origin, [-0.1, -0.44 * sign, -0.15 * sign])
  const glass = new MeshBasicMaterial({
    color: materials[light].emissive, transparent: true, opacity: 0.36,
    depthWrite: false, side: DoubleSide,
  })
  display.add(new Mesh(new PlaneGeometry(24, 20), glass))
  for (const s of [-1, 1]) {
    box(display, light, [0, 10 * s, 0], [24, 0.5, 0.5])
    box(display, light, [12 * s, 0, 0], [0.5, 20, 0.5])
  }
  for (let i = 0; i < 8; i++) {
    const mark = group(display, [-3, 0, 0.5], [0, 0, i * Math.PI / 4])
    box(mark, light, [0, 5, 0], [3.5, 0.7, 0.5])
  }
  for (let i = 0; i < 5; i++)
    box(display, light, [7, 6 - i * 3, 0.5], [i % 2 ? 3 : 6, 0.5, 0.5])
  box(display, light, [-3, 0, 0.5], [3, 3, 0.5], 0, [0, 0, Math.PI / 4])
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
  for (const s of [-1, 1]) {
    const ear = group(root)
    ear.scale.x = s
    tube(ear, 'pink', [7, 168, 0], [11, 168, 0], 3.6, 2.6)
    tube(ear, 'magenta', [11, 168, 0], [11.4, 168, 0], 1.6)
    seam(ear, 'pink', [[10, 168, 0], [13, 174, 0], [12, 178, 0], [7, 183, 0]], 0.65)
    tube(ear, 'magenta', [10, 180, 0], [7, 183, 0], 0.64, 0.25)
  }
}

export function cloak(name, root) {
  const frost = name === 'Frost'
  const riftSuit = name === 'Rift'
  const color = frost ? 'ice' : riftSuit ? 'pink' : 'violet'
  const light = frost ? 'azure' : riftSuit ? 'magenta' : 'purple'
  if (name === 'Ghost') hologram(root, [45, 150, 14], light)
  if (riftSuit) rift(root)

  // Flared split tails with long folds, tapering towards the heels.
  for (const sign of [-1, 1]) {
    const side = group(root)
    side.scale.x = sign
    const start = riftSuit ? 100 : 147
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
        const z = i === 0 ? -9 + 6 * u * u : -20 - 12 * t + 12 * u * u + folds
        return [x, y, z]
      })
    })
    fabric(side, frost ? 'ice' : 'suit', rows)
    for (const j of [0, 16]) {
      const edge = rows.map((row) => row[j])
      seam(side, color, edge, 1.15)
      seam(side, light, edge.map(([x, y, z]) => [x + (j ? 1 : -1), y, z]), 0.36)
    }
    seam(side, color, rows[12], 0.72)
  }
}
