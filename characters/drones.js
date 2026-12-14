import {
  BufferGeometry, DoubleSide, Float32BufferAttribute, LatheGeometry,
  Mesh, MeshStandardMaterial, Vector2,
} from 'three'
import { halo, group, box, tube, loft, panel, materials } from './parts.js'

const tau = Math.PI * 2

// Assemble concentric housings, lenses and status lights facing local +Z.
function rings(parent, x, y, z, layers) {
  for (const [color, radius, depth] of layers) {
    tube(parent, color, [x, y, z], [x, y, z + depth], radius, radius, 16)
    z += depth
  }
}

function eye(parent, position, radius, color, center) {
  const lens = group(parent, position)
  lens.scale.setScalar(radius / 10)
  halo(lens, materials[color].color, [0, 0, 8.6], 14)
  rings(lens, 0, 0, 0, [
    ['black', 10, 3], ['steel', 9, 1], ['armor', 8.4, 1],
    [color, 7.2, 0.7], ['black', 6.5, 0.6], ['steel', 5.5, 1],
    [color, 4.6, 0.6], [center, 3.4, 0.4],
  ])
  for (let i = 0; i < 8; i++) {
    const rim = group(lens, null, [0, 0, tau * i / 8])
    box(rim, 'armor', [0, 9, 3.5], [4, 2.6, 3], 0.4)
    box(rim, 'silver', [0, 9, 5.1], [1.2, 1.2, 0.4])
  }
}

function antenna(parent, x, y, z, height) {
  tube(parent, 'black', [x, y, z], [x, y + height, z], 1.3, 0.6)
  tube(parent, 'steel', [x, y, z], [x, y + 6, z], 2.5, 2)
  tube(parent, 'armor', [x, y + 5, z], [x, y + 9, z], 2)
}

function vent(parent, x, y, z) {
  box(parent, 'armor', [x, y, z], [12, 8, 2], 0.5)
  for (let i = -4; i <= 4; i += 2)
    box(parent, 'black', [x + i, y, z], [1.3, 5, 2.5])
}

function rotor(wing) {
  const hub = group(wing, [51, 3, -2])
  for (const [color, inner, outer, height] of [
    ['armor', 18, 23, 3], ['gold', 19.5, 22.4, 3.25], ['black', 17, 18.5, 2.5],
  ]) {
    const profile = [
      [inner, -height], [outer, -height], [outer, height], [inner, height], [inner, -height],
    ].map(([r, y]) => new Vector2(r, y))
    hub.add(new Mesh(new LatheGeometry(profile, 32), materials[color]))
  }
  for (let i = 0; i < 5; i++) {
    const spoke = group(hub, null, [0, i * tau / 5, 0])
    box(spoke, 'black', [10, 0, 0], [15, 1.1, 5], 0.45, [0.23, 0.2, 0])
    box(spoke, 'armor', [20, 0, 0], [8, 8, 4], 0.7)
    box(spoke, 'hot', [20, 4, 0], [4, 0.4, 1.2])
  }
  tube(hub, 'steel', [0, -4, 0], [0, 4, 0], 6, 5)
  tube(hub, 'black', [0, 4, 0], [0, 6, 0], 4)
  tube(hub, 'gold', [0, 6, 0], [0, 6.4, 0], 2.6)
}

function scout(body, sides, recon) {
  const paint = recon ? 'gold' : 'red'
  loft(body, 'armor', [[-12, 18, 49], [-5, 36, 63], [7, 39, 66], [15, 20, 44, -5]], 10)
  const spine = group(body, [0, 11, 0], [0, Math.PI / 2, 0])
  panel(spine, 'black', [[-32,-7],[-20,4],[9,9],[29,4],[37,-6],[15,-9]], 0, 14, 0.8)
  box(spine, 'steel', [5, 8, 0], [16, 3, 12], 0.7)
  for (let x = 0; x < 14; x += 3) box(spine, 'black', [x, 9.5, 0], [1.5, 1, 8])
  const brow = group(body, [0, 15, 21], [-0.84, 0, 0])
  vent(brow, 0, 0, 0)
  box(brow, 'steel', [0, -4, 1], [13, 2, 2], 0.45)
  for (const x of [-5, 5]) box(brow, 'black', [x,-4,2], [1,1,1])
  eye(body, [0, -3, 26], recon ? 12 : 10, recon ? 'orange' : 'red', recon ? 'hot' : 'orange')
  for (const wing of sides) {
    antenna(wing, 10, 11, -21, 21)
    rings(group(wing, [9, 0, -23], [0, Math.PI, 0]), 0, 0, 0, [
      ['black', 7, 9], ['steel', 6, 1], ['black', 5, 1], ['orange', 3, 0.6],
    ])
    const shell = group(wing, [10, 6, 1], [0, Math.PI / 2, -0.08])
    panel(shell, paint, [[-31,-5],[-19,5],[2,10],[11,9],[16,1],[-15,-5]], 0, 8, 0.6)
    panel(shell, 'steel', [[-9,-6],[8,7],[25,4],[32,-5],[14,-9]], 4, 5, 0.5)
    box(shell, 'black', [6, -2, 7], [14, 3, 1], 0.3)
    for (let i = 0; i < 3; i++)
      box(shell, 'steel', [2 + i * 4,-2,7.6], [1.3,3,1], 0, [0,0,-0.4])
    box(shell, 'armor', [-13, 6.7, 0], [3, 1.5, 9], 0.2, [0,0,0.29])
    tube(wing, 'black', [11, 1, 0], [45, 2, 0], 6, 4)
    box(wing, 'steel', [23, 1, 0], [11, 9, 11], 1)
    if (recon) {
      rotor(wing)
      const fin = group(wing, [15, 7, -21], [-0.85, 0.5, 0.2])
      panel(fin, 'armor', [[-6,-5],[4,16],[12,27],[13,4],[5,-6]], 0, 3, 0.5)
      panel(fin, 'gold', [[-2,0],[10,23],[11,12],[5,0]], 1.6, 0.9)
      tube(wing, 'black', [11, -4, 4], [29, -18, 17], 2)
      const skid = group(wing, [28,-16,16], [0.1,0,0.6])
      box(skid, 'gold', [0,0,0], [6,11,8], 1)
      box(skid, 'black', [0,-4,0], [7,3,9], 0.6)
      box(skid, 'steel', [0,-6,1], [5,2,19], 0.55)
      box(skid, 'black', [0,1,4], [2,4,1])
    } else {
      const foil = group(wing, [44, 8, 0], [0.24, -0.39, 0.12])
      panel(foil, 'black', [[-13,0],[1,19],[26,-7],[24,-12],[5,-4]], -1, 25, 1)
      for (const face of [-1, 1]) {
        panel(foil, 'steel', [[-12,3],[0,19],[26,-6],[24,-10],[7,0]], 13 * face, 4, 0.6)
        panel(foil, 'red', [[-7,4],[1,15],[20,-5],[14,-3]], 15.3 * face, 1, 0.4)
      }
      const ridge = group(foil, [13,7,0], [0,0,-0.79])
      box(ridge, 'steel', [0,0,0], [34,3,20], 0.8)
      box(ridge, 'red', [2,1.6,0], [22,1,10], 0.4)
      for (const x of [-13,13]) box(ridge, 'armor', [x,1,0], [2,3,24], 0.3)
      vent(wing, 45, -9, -8.5)
      box(wing, 'black', [45, -9, 3], [20, 18, 23], 3)
      box(wing, 'armor', [45, -9, 15], [19, 17, 4], 1.6)
      for (const [x,y] of [[41,-6],[49,-6],[45,-13]])
        rings(wing, x, y, 17, [['black', 3.7, 1], ['red', 3, 0.7], ['orange', 1.5, 0.3]])
      const pod = group(wing, [13, -15, 0], [0.1, 0, 0])
      box(pod, 'steel', [0, 4, 5], [14, 11, 24], 1)
      rings(pod, 0, 0, 4, [
        ['armor', 7, 16], ['red', 6.8, 2], ['black', 5.4, 10],
        ['steel', 5.7, 2], ['black', 4.5, 6], ['orange', 2.4, 0.4],
      ])
    }
  }
}

// A hexagonal lattice wraps around the two shield projectors.
function shield(wing) {
  const field = group(wing, [63, 0, 1], [0, 0.95, 0])
  const faces = [], seams = []
  function point(x, y) {
    return [x, y, -0.018 * x * x - 0.01 * y * y]
  }
  function corner(x, y, i, r) {
    return point(x + r * Math.cos(i * tau / 6), y + r * Math.sin(i * tau / 6))
  }
  for (let column = -1; column <= 1; column++) {
    const x = column * 14.25
    for (let row = -2; row <= 2; row++) {
      if (column && row === 2) continue
      const y = (row + Math.abs(column) / 2) * 9.5 * Math.sqrt(3)
      for (let i = 0; i < 6; i++) {
        const a = corner(x, y, i, 9), b = corner(x, y, i + 1, 9)
        const c = corner(x, y, i, 9.5), d = corner(x, y, i + 1, 9.5)
        faces.push(...point(x,y), ...a, ...b)
        seams.push(...a, ...c, ...b, ...b, ...c, ...d)
      }
    }
  }
  for (const [data, color, opacity] of [[faces, 0x128bff, 0.48], [seams, 0x6cecff, 0.89]]) {
    const geometry = new BufferGeometry()
    geometry.setAttribute('position', new Float32BufferAttribute(data, 3))
    geometry.computeVertexNormals()
    field.add(new Mesh(geometry, new MeshStandardMaterial({
      color, emissive: color, transparent: true, opacity, depthWrite: false, side: DoubleSide,
    })))
  }
  for (const sign of [-1, 1]) {
    const brace = group(field, [0, sign * 35, -12], [-sign * 0.6, 0, 0])
    box(brace, 'armor', [0,0,0], [24, 9, 6], 1.4)
    box(brace, 'steel', [0,0,3], [14, 7, 2], 0.5)
    box(brace, 'azure', [0,0,4.1], [9, 1, 1])
  }
}

function canister(wing, x, y) {
  const bottle = group(wing, [x, y, 0])
  loft(bottle, 'black', [[-12,14,14],[-8,16,16],[9,16,16],[12,13,13],[18,10,10]])
  tube(bottle, 'green', [0,-8,0], [0,8,0], 9)
  for (const sign of [-1, 1]) {
    for (const [r, h, color] of [[9.6,7,'mint'],[9.5,9,'steel']])
      tube(bottle, color, [0, sign * h, 0], [0, sign * (h+1.4), 0], r)
    for (const size of [[3,10,1],[10,3,1]]) box(bottle, 'white', [0,0,sign*9.1], size)
  }
}

function support(body, sides, medic) {
  const paint = medic ? 'green' : 'silver', glow = medic ? 'mint' : 'azure'
  loft(body, 'black', [[-23,22,28],[-10,46,42],[9,50,44],[21,32,35]], 12)
  box(body, 'armor', [0, 22, -3], [23, 14, 27], 4)
  box(body, 'steel', [0, 23, 10], [16, 12, 5], 1)
  box(body, glow, [0, 24, 13], [10, 6, 2], 0.6)
  eye(body, [0, 0, 16], 17, glow, medic ? 'white' : 'cyan')
  const back = group(body, [0, 0, -16], [0, Math.PI, 0])
  eye(back, [0, 0, 0], 13, glow, 'steel')
  if (!medic) {
    loft(body, 'armor', [[-44,9,12],[-33,16,19],[-22,12,16],[-12,26,24]])
    box(body, 'azure', [0,-34,9], [3,12,2], 0.7)
  }
  for (const wing of sides) {
    antenna(wing, 16, 17, -9, 24)
    box(wing, 'armor', [16,26,-9], [5,8,6], 0.6)
    box(wing, 'black', [9,28,-6], [5,5,9], 0.8)
    vent(wing, 20, 18, -16)
    for (const x of [10, 25]) rings(wing, x, 18, 17, [['steel',1.4,0.8], ['black',0.8,0.5]])
    panel(wing, paint, [[3,12],[3,21],[15,26],[37,20],[26,13],[18,3],[13,10]], 1, 33, 0.9)
    box(wing, 'armor', [17,16,18], [5,9,2], 0.5, [0,0,0.46])
    box(wing, glow, [17,16,19], [2,5,1], 0, [0,0,0.46])
    tube(wing, 'black', [15,0,0], [47,0,0], 11, 8)
    for (const [x,r,material] of [[22,14,'armor'],[27,12,'steel'],[33,11,'armor'],[39,10,glow]])
      tube(wing, material, [x,0,0], [x+4,0,0], r)
    if (medic) {
      const panelGroup = group(wing, [53, 11, 1], [0.61, 0, -0.26])
      box(panelGroup, 'black', [0,0,0], [39, 9, 32], 2)
      box(panelGroup, 'green', [0,4,0], [34, 7, 32], 2)
      for (const size of [[6,1,21],[21,1,6]]) box(panelGroup, 'white', [0,7.6,0], size)
      for (const x of [-16,16]) box(panelGroup, 'silver', [x,3,0], [3,6,27], 0.6)
      for (const x of [-13,13]) {
        for (const z of [-12,12]) tube(panelGroup, 'steel', [x,7,z], [x,8,z], 1)
      }
      vent(wing, 56, -4, 8)
      box(wing, 'armor', [56, -4, 0], [18,14,16], 1)
      canister(wing, 28, -25)
      canister(wing, 56, -22)
    } else {
      box(wing, 'armor', [31,-1,10], [10,14,3], 1)
      for (const x of [29, 33]) box(wing, 'azure', [x,-1,12], [1.5,6,1])
      tube(wing, 'steel', [41,0,0], [51,0,0], 9, 15)
      tube(wing, 'azure', [51,0,0], [56,0,0], 15, 12)
      shield(wing)
    }
  }
}

function heavy(body, sides) {
  loft(body, 'armor', [[-19,33,36],[-11,58,54],[9,60,55],[21,40,39]], 8)
  box(body, 'black', [0, 20, -6], [27, 11, 26], 2)
  box(body, 'steel', [0, 25, -6], [19, 6, 25], 1)
  box(body, 'hot', [0, 22, 7], [18, 3, 1])
  for (const wing of sides) {
    antenna(wing, 23, 10, -19, 28)
    box(wing, 'armor', [23,15,-16], [8,10,13], 1)
    box(wing, 'steel', [24,10,-25], [6,12,6], 0.7)
    const hood = group(wing, [51,21,-5], [-Math.PI / 2,0,0.11])
    box(hood, 'armor', [0,0,0], [21,28,4], 0.8)
    vent(hood, 0, 5, 2)
    box(hood, 'gold', [0, -9, 2], [15, 3, 1])
    box(wing, 'black', [42,2,-5], [45,25,31], 3)
    box(wing, 'armor', [51,3,-3], [31,29,40], 4)
    panel(wing, 'steel', [[23,10],[34,20],[58,22],[70,13],[70,6],[46,12]], -4, 36, 1)
    box(wing, 'gold', [58,16,13], [16,3,6], 0.5)
    box(wing, 'black', [54,0,16], [19,24,7], 2)
    for (const x of [45,63]) {
      box(wing, 'armor', [x,0,19], [5,24,4], 0.6)
      for (const y of [-9,9]) tube(wing, 'silver', [x,y,21], [x,y,21.4], 1.1)
    }
    for (let y = -7; y < 9; y += 3) box(wing, 'orange', [54,y,20], [11,2,1])
    for (const x of [41,67]) box(wing, 'orange', [x,0,10], [2,17,4], 0.4)
    rings(group(wing, [51,0,-17], [0, Math.PI, 0]), 0, 0, 0, [
      ['black', 12, 8], ['steel', 10, 2], ['orange', 8, 1], ['armor', 6, 1],
    ])
    const jet = group(wing, [48,-11,-4], [Math.PI / 2,0,0])
    rings(jet, 0, 0, 0, [['black',10,6],['gold',9,2],['armor',9,4],['orange',7,2],['hot',5,1]])
    panel(wing, 'steel', [[1,13],[1,21],[15,22],[28,12],[21,4],[13,12]], 8, 33, 1)
    box(wing, 'gold', [9,17,25], [12,3,1])
    box(wing, 'black', [21,1,21], [8,13,9], 1)
    box(wing, 'orange', [21,1,26], [3,8,2])
  }
  vent(body, 0, 10, -25)
  const nose = group(body, [0,-4,15], [0.13,0,0])
  rings(nose, 0, 0, 0, [['black',17,11],['steel',16,3],['armor',14,7]])
  for (let i = 0; i < 6; i++) {
    const beam = group(nose, null, [0,0,i*tau/6])
    rings(beam, 0, 9, 18, [
      ['black',4.2,7], ['steel',4,17], ['black',4.4,4],
      ['armor',4,8], ['orange',3,0.7], ['hot',2,0.4],
    ])
  }
  rings(nose, 0, 0, 32, [['armor',14,4],['gold',14,1],['black',14,2]])
}

export function drone(name) {
  const body = group(null, [0, 97, 0])
  const sides = [group(body), group(body)]
  sides[0].scale.x = -1
  if (name === 'Recon Drone' || name === 'Assault Drone') {
    body.rotation.set(0.27, -0.29, 0)
    scout(body, sides, name === 'Recon Drone')
  } else if (name === 'Heavy Drone') {
    body.rotation.set(0.15, -0.55, 0)
    heavy(body, sides)
  } else {
    body.rotation.x = 0.12
    support(body, sides, name === 'Medic Drone')
  }
  return body
}
