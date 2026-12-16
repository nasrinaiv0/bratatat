import {BufferAttribute} from 'three'

// Rigid batches contain many repeated triangle corners. Reuse vertices only
// when ALL attributes agree. Sharp seams and distinct face colours must survive.
// Hash the original float bits so this also works at very small scene scales.
export function packRigid(geometry) {
  if (geometry.index || geometry.groups.length) return geometry
  const attrs = Object.entries(geometry.attributes)
  const count = geometry.attributes.position.count
  if (!count || attrs.some(([, a]) => a.isInterleavedBufferAttribute ||
      !(a.array instanceof Float32Array) || a.count !== count)) return geometry
  const fields = attrs.map(([, a]) => ({
    bits: new Uint32Array(a.array.buffer, a.array.byteOffset, a.array.length),
    size: a.itemSize
  }))
  const slots = new Uint32Array(2 ** Math.ceil(Math.log2(count * 1.5)))
  const mask = slots.length - 1
  const indices = new Uint32Array(count), first = new Uint32Array(count)
  let used = 0
  for (let i = 0; i < count; i++) {
    let hash = 0x811c9dc5
    for (const {bits, size} of fields) {
      for (let k = i * size; k < (i + 1) * size; k++) hash = Math.imul(hash ^ bits[k], 16777619)
    }
    let cell = (hash ^ (hash >>> 16)) & mask
    search: while (slots[cell]) {
      const j = first[slots[cell] - 1]
      for (const {bits, size} of fields) {
        for (let k = 0; k < size; k++) {
          if (bits[i * size + k] !== bits[j * size + k]) {
            cell = (cell + 1) & mask
            continue search
          }
        }
      }
      break
    }
    if (!slots[cell]) {
      first[used] = i
      slots[cell] = ++used
    }
    indices[i] = slots[cell] - 1
  }
  for (const [name, attr] of attrs) {
    const size = attr.itemSize
    const normal = name === 'normal'
    const color = name === 'color' && attr.array.every(n => n >= 0 && n <= 1)
    const ArrayType = normal ? Int16Array : color ? Uint16Array : Float32Array
    const data = new ArrayType(used * size)
    for (let j = 0; j < used; j++) {
      for (let k = 0; k < size; k++) {
        const v = attr.array[first[j] * size + k]
        data[j * size + k] = normal ? Math.round(Math.min(1,Math.max(-1,v)) * 32767) :
          color ? Math.round(v * 65535) : v
      }
    }
    geometry.setAttribute(name, new BufferAttribute(data, size, normal || color))
  }
  geometry.setIndex(new BufferAttribute(used < 65535 ? new Uint16Array(indices) : indices, 1))
  return geometry
}
