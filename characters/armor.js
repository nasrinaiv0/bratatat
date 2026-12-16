// Raise the illustrated plates off the under-suit. Keep their original
// graphics registered to the paint, including scratches and screw heads.
import { BufferGeometry, Float32BufferAttribute, Mesh } from 'three'
import { materials } from './parts.js'

// Invert the superellipse used for each cross section in operators.shell.
// The same distance field also positions the fasteners and running lights.
export function surface(rows, { origin = 0, rear = false, curve = .83, offset } = {}) {
  return (x, y) => {
    const i = rows.findIndex(r => r[0] >= y)
    if (i < 1) throw new RangeError('Plate outside suit at row ' + y)
    const a = rows[i - 1], b = rows[i]
    const t = (y - a[0]) / (b[0] - a[0])
    const at = k => a[k] + t * (b[k] - a[k])
    const u = Math.min(1, Math.abs((x - at(1)) / at(2)))
    const v = (1 - u ** (2 / curve)) ** (curve / 2)
    const z = (at(3) + at(4) + (rear ? -v : v) * (at(4) - at(3))) / 2 - origin
    return z + (offset ? offset(x, y) : 0)
  }
}

// Points run clockwise as seen on the reference sheet (Y down). Each
// perimeter is sampled at intervals to follow the changing body contour.
export function plate(parent, { atlas, finish }, side, depth, label, outline, lift, rear = false, transform) {
  const [, front, back, , ground] = atlas
  const direction = rear ? -1 : 1
  let cx = 0, cy = 0
  const rim = []
  for (const [i, [x,y]] of outline.entries()) {
    const [u,v] = outline[(i+1) % outline.length]
    const count = Math.ceil(Math.hypot(x-u, y-v) / 8)
    cx += x / outline.length
    cy += y / outline.length
    for (let j = 0; j < count; j++) rim.push([x + (u-x)*j/count, y + (v-y)*j/count])
  }
  const count = rim.length
  const bevel = Math.min(1.35, lift * .3)
  // Continuous painted face, narrow chamfer and a separate dark gasket.
  const rings = [[.34,lift+.6], [.69,lift+.4], [.94,lift], [1,lift-bevel], [1,-2]]
  const positions = [], uv = [], painted = [], edges = []
  function vertex(x, y, height) {
    const z = depth(x,y) + direction*height
    if (transform) positions.push(...transform(x,y,z))
    else positions.push(x,ground-y,z)
    uv.push(((rear ? back : front) + direction * side * x * .94) / 1536, 1-y/1024)
  }
  vertex(cx,cy,lift+.65)
  for (const [i,[k,h]] of rings.entries()) {
    for (const [j,[x,y]] of rim.entries()) {
      vertex(cx + (x-cx)*k, cy + (y-cy)*k, h)
      const a = 1 + i*count + j, b = 1 + i*count + (j+1)%count
      if (!i) painted.push(0,b,a)
      else {
        const faces = i === rings.length-1 ? edges : painted
        faces.push(a-count,b-count,a, b-count,b,a)
      }
    }
  }
  // Share the border positions, but split the normals at the gasket.
  const seam = positions.length/3 - 2*count
  const start = seam + count
  vertex(cx,cy,-2)
  for (let i = 0; i < count; i++) edges.push(start+count,start+i,start+(i+1)%count)
  for (const face of [true,false]) {
    const geo = new BufferGeometry()
    const points = face ? positions.slice(0, start*3) : positions.slice(seam*3)
    const indices = face ? painted : edges.map(i => i-seam)
    geo.setAttribute('position', new Float32BufferAttribute(points,3))
    if (face) {
      geo.setAttribute('uv', new Float32BufferAttribute(uv.slice(0,start*2),2))
      geo.setAttribute('sideUV', new Float32BufferAttribute(new Float32Array(points.length),3))
    }
    geo.setIndex(rear ? indices.reverse() : indices)
    geo.computeVertexNormals()
    const mesh = new Mesh(geo, face ? finish : materials.black)
    mesh.name = label
    parent.add(mesh)
  }
}
