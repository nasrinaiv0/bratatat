import {
  CatmullRomCurve3, Color, Float32BufferAttribute, Mesh, MeshStandardMaterial, TubeGeometry, Vector3,
} from 'three'
import { group, box, tube, panel, halo } from './parts.js'
import { fabric, hologram, seam } from './cloaks.js'

// Each control row gives height, horizontal center, depth and half width.
function drape(root, controls, color, trim) {
  const rows = controls.map(([y, x, z, width]) => Array.from({ length: 25 }, (_, i) => {
    const u = i / 12 - 1
    return [x + width * u, y, z + 6 * u + 2.3 * Math.cos(3 * Math.PI * u)]
  }))
  fabric(root, color, rows)
  for (const j of [0, 3, 21, 24])
    seam(root, trim, rows.map((row) => row[j]), j % 2 ? 0.4 : 0.85)
  seam(root, trim, rows.at(-1), 1.15)
}

function pyra(root) {
  // Swept, tapered locks with dark roots and red tips. Their vertex
  // colors let the turntable batch the entire ponytail into one mesh.
  tube(root, 'black', [-4, 174, -6], [-7, 177, -9], 3.6, 3.2)
  const hair = new MeshStandardMaterial({ vertexColors: true, roughness: 0.88 })
  for (let i = 0; i < 21; i++) {
    const a = Math.sin(i * 2.4), b = Math.cos(i * 2.4)
    const path = new CatmullRomCurve3([
      new Vector3(-2 + a, 171, -4 + b),
      new Vector3(-6 + 1.4 * a, 176, -8 + 1.4 * b),
      new Vector3(-13 + 4 * a, 180 + 2 * a, -14 + 3 * b),
      new Vector3(-19 + 5 * a, 175 + 3 * a, -20 + 4 * b),
      new Vector3(-21 + 5 * a, 164 + 5 * a, -23 + 5 * b),
      new Vector3(-26 + 8 * a, 155 + 8 * Math.sin(3 * i), -26 + 6 * b),
    ])
    const lock = new TubeGeometry(path, 14, 1, 5)
    const { position, normal, uv } = lock.attributes
    const colors = new Float32BufferAttribute(new Float32Array(position.count * 3), 3)
    const rootColor = new Color(0x21161d), tipColor = new Color(i % 3 ? 0x85142b : 0xcc2438)
    const color = new Color()
    for (let j = 0; j < position.count; j++) {
      const t = uv.getX(j)
      const radius = (1 + 1.3 * Math.sin(t * Math.PI)) * (1 - t ** 3)
      position.setXYZ(j, position.getX(j) + normal.getX(j) * (radius - 1),
        position.getY(j) + normal.getY(j) * (radius - 1),
        position.getZ(j) + normal.getZ(j) * (radius - 1))
      color.lerpColors(rootColor, tipColor, t * t)
      colors.setXYZ(j, color.r, color.g, color.b)
    }
    lock.setAttribute('color', colors)
    root.add(new Mesh(lock, hair))
  }
  for (const s of [-1, 1]) {
    const trail = group(root, [s * 18, 93, -4], [0.24, 0, 0])
    trail.scale.x = s
    panel(trail, 'orange', [[-1,0],[5,0],[11,-18],[13,-12],[21,-59],[10,-37],[7,-42]], 0, 1)
    panel(trail, 'hot', [[1,-2],[5,-3],[11,-25],[13,-23],[18,-51],[8,-33]], 0, 1.4)
  }
}

function glitch(root) {
  hologram(root, [-42, 138, 15], 'aqua')
  for (const sign of [-1, 1]) {
    const side = group(root)
    side.scale.x = sign
    drape(side, [[99, 13, -6, 7], [77, 20, -14, 13], [51, 28, -18, 15],
      [32, 37, -23, 12], [19, 48, -28, 2]], 'black', 'teal')
    tube(side, 'aqua', [27, 73, -10], [40, 37, -14], 0.55)
  }
  const bot = group(root, [39, 166, -4], [-0.2, -0.4, 0.68])
  box(bot, 'armor', [0, 0, 0], [10, 10, 10], 1.6)
  for (const s of [-1, 1]) {
    tube(bot, 'teal', [0, 0, 0], [0, s * 10, 0], 3, 1)
    tube(bot, 'teal', [0, 0, 0], [s * 10, 0, 0], 3, 1)
    tube(bot, 'black', [0, 0, 5 * s], [0, 0, 6 * s], 4)
    tube(bot, 'aqua', [0, 0, 6 * s], [0, 0, 6.4 * s], 2.6)
  }
  halo(bot, 0x23fffa, [0, 0, 6.6], 7)
}

export function leader(name, root) {
  if (name === 'Pyra') pyra(root)
  else if (name === 'Glitch') glitch(root)
  else if (name === 'Sol')
    drape(root, [[149, 15, -6, 14], [137, 18, -21, 18], [100, 20, -27, 22],
      [66, 24, -34, 25], [29, 27, -41, 27], [13, 31, -45, 28]], 'cobalt', 'gold')
}
