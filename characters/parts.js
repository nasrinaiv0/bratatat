import {
  AdditiveBlending, BoxGeometry, BufferGeometry, CircleGeometry,
  CylinderGeometry, ExtrudeGeometry, MeshBasicMaterial,
  Float32BufferAttribute, Group, Mesh, MeshStandardMaterial, Shape,
  SphereGeometry, Vector2, Vector3,
} from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'

// Dimensions are in cm. +Y is up, +Z faces the player.
const finish = (color, metalness = 0.34, roughness = 0.42, emissive = 0) =>
  new MeshStandardMaterial({ color, metalness, roughness, emissive })

export const materials = {
  black: finish(0x19191f, 0.08, 0.62),
  suit: finish(0x303036, 0.04, 0.88),
  armor: finish(0x404048),
  steel: finish(0x696979, 0.5),
  silver: finish(0xb4bac6, 0.48, 0.32),
  white: finish(0xf4f6ff),
  red: finish(0xc82130, 0.25, 0.4),
  wine: finish(0x82192c),
  cyan: finish(0x74ffff, 0.2, 0.22, 0x09daff),
  orange: finish(0xff8b32, 0.18, 0.26, 0xff5000),
  hot: finish(0xffec95, 0.1, 0.2, 0xffc335),
  gold: finish(0xf0b038, 0.48, 0.32),
  green: finish(0x6cb437),
  blue: finish(0x2773c2),
  violet: finish(0x7d46a8),
  ice: finish(0xc0def5),
  teal: finish(0x21a7ae),
  pink: finish(0xe42298),
  cobalt: finish(0x203868),
  amber: finish(0xff7708),
  mint: finish(0xa5ff92, 0.15, 0.25, 0x46ff30),
  azure: finish(0x85cfff, 0.15, 0.25, 0x298bff),
  purple: finish(0xe1a2ff, 0.15, 0.25, 0xa633ff),
  magenta: finish(0xff85ec, 0.15, 0.25, 0xff16ab),
  aqua: finish(0x8cfff3, 0.15, 0.25, 0x11ffe2),
  scarlet: finish(0xff4a24, 0.15, 0.25, 0xff1000),
  paint: finish(0xb55cff),
  glow: finish(0xbbddff, 0.2, 0.25, 0x9736ff),
}

function attach(parent, object, pos, rot) {
  if (pos) object.position.fromArray(pos)
  if (rot) object.rotation.fromArray(rot)
  parent?.add(object)
  return object
}

export function group(parent, pos, rot) {
  return attach(parent, new Group(), pos, rot)
}

function piece(parent, color, geometry, pos, rot) {
  return attach(parent, new Mesh(geometry, materials[color]), pos, rot)
}

export function box(parent, color, pos, size, bevel = 0, rot) {
  const geometry = bevel
    ? new RoundedBoxGeometry(...size, 1, bevel)
    : new BoxGeometry(...size)
  return piece(parent, color, geometry, pos, rot)
}

export function oval(parent, color, pos, size, rot) {
  const mesh = piece(parent, color, new SphereGeometry(0.5, 12, 8), pos, rot)
  mesh.scale.fromArray(size)
  return mesh
}

export function tube(parent, color, start, end, r1, r2 = r1, sides = 10) {
  const a = new Vector3(...start), b = new Vector3(...end)
  const geometry = new CylinderGeometry(r2, r1, a.distanceTo(b), sides)
  const mesh = piece(parent, color, geometry)
  mesh.position.lerpVectors(a, b, 0.5)
  mesh.quaternion.setFromUnitVectors(new Vector3(0, 1, 0), b.sub(a).normalize())
  return mesh
}

// Join elliptical cross sections, from the lowest to the highest.
export function loft(parent, color, rows, sides = 12) {
  const positions = [], indices = []
  const top = (rows.length - 1) * sides
  for (const [y, width, depth, z = 0, x = 0] of rows) {
    const offset = positions.length / 3
    for (let i = 0; i < sides; i++) {
      const theta = (i + 0.5) * Math.PI * 2 / sides
      positions.push(x + width * Math.sin(theta) / 2, y, z + depth * Math.cos(theta) / 2)
      if (!offset) continue
      const a = offset + i, b = offset + (i + 1) % sides
      indices.push(a - sides, b - sides, b, a - sides, b, a)
    }
  }
  for (let i = 1; i < sides - 1; i++) {
    indices.push(0, i + 1, i, top, top + i, top + i + 1)
  }
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3))
  geometry.setIndex(indices)
  const shell = geometry.toNonIndexed()
  shell.computeVertexNormals()
  return piece(parent, color, shell)
}

export function panel(parent, color, points, z, depth, bevel = 0) {
  const shape = new Shape(points.map(([x, y]) => new Vector2(x, y)))
  const edge = Math.min(depth * 0.45, bevel)
  const geometry = new ExtrudeGeometry(shape, {
    depth: depth - edge * 2,
    bevelEnabled: edge > 0,
    bevelThickness: edge,
    bevelSize: edge,
    bevelSegments: 1,
  })
  return piece(parent, color, geometry, [0, 0, z - depth / 2 + edge])
}

// Fade the luminous center to zero at the rim without a post-processing pass.
export function halo(parent, color, pos, radius) {
  const geometry = new CircleGeometry(radius, 32)
  const fade = new Float32BufferAttribute(new Float32Array(geometry.attributes.position.count * 3), 3)
  fade.setXYZ(0, 1, 1, 1)
  geometry.setAttribute('color', fade)
  const light = new MeshBasicMaterial({
    color, vertexColors: true, transparent: true, opacity: 0.78,
    depthWrite: false, blending: AdditiveBlending,
  })
  return attach(parent, new Mesh(geometry, light), pos)
}
