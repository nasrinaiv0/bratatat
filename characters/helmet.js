import { Mesh, PlaneGeometry, MeshStandardMaterial } from 'three'
import { group, box, tube, loft, panel } from './parts.js'

// Follow the facets of the wraparound lens from the nose to each temple.
// Each point gives the bottom edge and the local thickness of the stripe.
function band(head, color, points, depth) {
  for (let i = 1; i < points.length; i++) {
    const [x, y, z, h] = points[i - 1]
    const [u, v, w, k] = points[i]
    const width = Math.hypot(u - x, w - z)
    const face = group(head, [x, y, z], [0, Math.atan2(z - w, u - x), 0])
    panel(face, color, [[0, 0], [width, v - y], [width, v - y + k], [0, h]], 0, depth)
  }
}

// Horizontal contours from chin to brow. Wrap the face texture around
// the cheeks, with extra depth along the bridge and tip of the nose.
export function face(head, texture, visor = true) {
  const rows = [
    [158, 4, 10.3, 0], [159, 5.3, 11.2, 0], [161, 6.4, 11.6, 0.3],
    [162, 6.9, 11.4, 0.4], [163.5, 7.4, 11.4, 0.2], [164, 7.6, 11.5, 1.4],
    [165, 7.8, 11.7, 2.2], [166, 8, 11.8, 1.6], [169, 8.3, 11.4, 1.1],
    [170.5, 8.3, 11.6, 0.8], [172, 8.4, 12.1, 0.2], [175, 8.6, 12, 0],
  ]
  const skin = new PlaneGeometry(1, 1, 24, rows.length - 1)
  const { position, uv } = skin.attributes
  rows.reverse().forEach(([y, width, depth, nose], row) => {
    for (let i = 0; i <= 24; i++) {
      const index = row * 25 + i
      const t = (i - 12) / 12
      const x = t * width
      const z = depth - 2 * t ** 2 - 4.5 * t ** 6 + nose * Math.exp(-x * x / 2)
      position.setXYZ(index, x, y, z)
      uv.setXY(index, Math.max(0.01, Math.min(0.99, 0.5 + x / 14)), Math.min(0.99, (y - 158) / 15.5 + 0.01))
    }
  })
  skin.computeVertexNormals()
  head.add(new Mesh(skin, new MeshStandardMaterial({ map: texture, roughness: 0.85 })))

  if (!visor) return
  const shield = new PlaneGeometry(1, 1, 32, 6)
  const points = shield.attributes.position
  for (let i = 0; i < points.count; i++) {
    const angle = points.getX(i) * 2.72
    const t = points.getY(i) + 0.5
    const radius = 10.6 - 2.5 * (1 - t) ** 3
    points.setXYZ(i, radius * Math.sin(angle), 162 + 12 * t + angle ** 2,
      5 + radius * Math.cos(angle))
  }
  // The thin reflective lip makes the clear shield visible in profile.
  const edge = (i) => [points.getX(i), points.getY(i), points.getZ(i)]
  for (let i = 1; i <= 32; i++)
    tube(head, 'steel', edge(points.count - i), edge(points.count - i - 1), 0.065, 0.065, 5)
  for (const i of [4, 28]) {
    tube(head, 'silver', edge(i), edge(i + 99), 0.16, 0.04, 5)
    tube(head, 'armor', edge(i), edge(i + 33), 0.3, 0.16, 5)
  }
  shield.computeVertexNormals()
  head.add(new Mesh(shield, new MeshStandardMaterial({
    color: 0x85cbff, roughness: 0.2, transparent: true, opacity: 0.16, depthWrite: false,
  })))
}

export function helmet(texture) {
  const head = group(null, [0, -4, 0])
  face(head, texture)
  loft(head, 'black', [
    [157, 9, 11, 3], [159, 13, 17, 1], [162, 16, 20, -0.5],
    [167, 19, 21, -1.4], [173, 21, 23, -1.1], [177, 21, 23],
    [182, 16, 17], [184, 10, 12],
  ])
  loft(head, 'red', [
    [174, 21.5, 26, 1], [177, 22, 27, 1], [181, 19.5, 22.5, 0.4],
    [184, 14, 17], [185, 10, 13],
  ], 16)

  // Recessed ridge over the crown and a flared chin guard.
  const crest = group(head, [0, 180, 0], [0, Math.PI / 2, 0])
  panel(crest, 'armor', [
    [-14, -6], [-14.2, -3], [-11.8, 1.5], [-6, 5.4], [7, 5.4],
    [11, 1.8], [12.6, -3], [12.6, -6],
  ], 0, 6, 0.28)
  box(head, 'black', [0, 185.7, 0], [3.7, 0.6, 8], 0.2)
  box(head, 'black', [0, 179.2, 13.45], [4.3, 2.8, 0.4], 0.18, [-0.5, 0, 0])
  box(head, 'cyan', [0, 175.4, 15.85], [3, 0.8, 0.4], 0.12)
  loft(head, 'armor', [
    [157, 7, 5, 9], [158.5, 9, 6, 10], [160.2, 7, 5, 10.4],
  ], 8)
  box(head, 'black', [0, 159, 12.7], [5.4, 2, 1.4], 0.4)
  box(head, 'cyan', [0, 159, 13.45], [3.2, 0.5, 0.2])

  for (const s of [-1, 1]) {
    band(head, 'armor', [
      [0, 172.5, 15.35, 3], [2 * s, 172.5, 15.2, 3],
      [6 * s, 173.4, 13.6, 3], [9 * s, 174, 10.6, 2.5],
      [10.2 * s, 174, 5, 2],
    ], 1.25)
    const stripe = group(head, [s * 5.2, 179, 11.85], [-0.42, s * 0.38, s * -0.37])
    box(stripe, 'black', [0, 0, 0], [4, 10.3, 1.5], 0.45)
    box(stripe, 'red', [0, 0, 0.6], [2.9, 9.6, 1], 0.36)
    tube(stripe, 'black', [0, 2.8, 1], [0, 2.8, 1.25], 0.55)
    box(stripe, 'armor', [0, -2.5, 1.16], [1.5, 0.65, 0.3])
    tube(head, 'black', [s * 3, 158.7, 10], [s * 9.2, 166.5, 3.5], 1.65, 1.85)
    tube(head, 'steel', [s * 5, 160, 9.5], [s * 6.5, 162, 8.2], 1.15)
    tube(head, 'steel', [s * 10.4, 173, 7.6], [s * 9.8, 167, 7.4], 0.32)

    const side = group(head, [0, 170, 0], [0, s * Math.PI / 2, 0])
    panel(side, 'armor', [
      [-6 * s, 1], [-5 * s, 7], [1 * s, 10.5], [7 * s, 8.2], [9 * s, 2],
      [7 * s, -5], [1 * s, -9], [-5 * s, -7],
    ], 8.4, 4.4, 0.35)
    panel(side, 'red', [
      [-5 * s, 4], [0, 10], [6 * s, 8], [8 * s, 4], [2 * s, 6],
    ], 10.6, 1.6, 0.15)
    box(side, 'silver', [s * 3, 7.7, 11.4], [3, 0.6, 0.2], 0, [0, 0, -s * 0.35])
    for (const [color, z, radius] of [
      ['black', 10.6, 5.4], ['steel', 11.2, 4.4], ['armor', 11.6, 3.8],
      ['cyan', 11.9, 2.9], ['black', 12.1, 2.3],
    ])
      tube(side, color, [0, 0, z - 1], [0, 0, z], radius, radius, 16)
    for (const x of [-4, 4])
      tube(side, 'silver', [x, -4, 10], [x, -4, 10.8], 0.45)
    for (let i = 0; i < 3; i++)
      box(side, 'black', [0, -5.6 - i, 10.65], [4 - i, 0.52, 0.3])
  }
  loft(head, 'armor', [[180, 20.8, 23], [182, 19, 21], [184, 14, 17]], 16)
  const rear = group(head, [0, 170, -11], [0, Math.PI, 0])
  panel(rear, 'armor', [[-4, -6], [4, -6], [7, 1], [5, 6], [-5, 6], [-7, 1]], 0, 2.3, 0.32)
  box(rear, 'black', [0, 1, 1.5], [10, 4, 1], 0.3)
  box(rear, 'cyan', [0, 1, 2], [6, 0.8, 0.4], 0.1)
  for (let i = 0; i < 3; i++)
    box(rear, 'black', [0, -2.5 - i, 1.25], [6 - i, 0.5, 0.25])
  return head
}
