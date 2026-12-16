// Transfer the actual turntable model to Blender. The armature used in
// gameplay has a different bind pose and lives in volt.py.
import { fileURLToPath } from 'node:url'
import { Texture } from 'three'
import { materials } from '../../characters/parts.js'
import { suitTextures } from '../../characters/operators.js'
import { roster, poseFor, tintProp } from '../../characters/roster.js'

function finish(m) {
  return {
    rgb: m.color.toArray(), emission: (m.emissive || m.color).toArray(),
    metal: m.metalness ?? 0, rough: m.roughness ?? .36, alpha: m.opacity,
    painted: m.vertexColors,
  }
}

export function exportPose(name) {
  if (!roster.includes(name)) throw new Error('Unknown character: ' + name)
  const files = suitTextures(name)
  const root = poseFor(name, files.map(() => new Texture()))
  tintProp(name, { id: 0 })
  root.updateMatrixWorld()
  const finishes = {}, meshes = []
  const labels = new Map(Object.entries(materials).map(([key, m]) => [m, key]))
  root.traverse(part => {
    // Skip only the additive glow disks. Keep transparent holograms,
    // the shield's two layers, cloned cloth and vertex-painted hair.
    if (!part.isMesh || (part.material.isMeshBasicMaterial && part.material.vertexColors)) return
    const geo = part.geometry.clone().applyMatrix4(part.matrixWorld)
    const { position, normal, uv, sideUV, color } = geo.attributes
    const indices = geo.index
      ? Array.from(geo.index.array)
      : Array.from({ length: position.count }, (_, i) => i)
    if (part.matrixWorld.determinant() < 0) indices.reverse()
    if (!labels.has(part.material)) {
      const label = color ? 'Strands' : part.material.transparent ? 'Field' : 'Fabric'
      labels.set(part.material, label + ' ' + labels.size)
    }
    const material = sideUV ? 'atlas' : labels.get(part.material)
    if (!sideUV) finishes[material] ??= finish(part.material)
    let parent = part
    while (parent.parent && !parent.name) parent = parent.parent
    meshes.push({
      part: parent.name || material, material, indices, positions: Array.from(position.array),
      normals: Array.from(normal.array), colors: color && Array.from(color.array),
      uv: sideUV && Array.from(uv.array), side: sideUV && Array.from(sideUV.array),
    })
  })
  return { name, files, finishes, meshes }
}

if (fileURLToPath(import.meta.url) === process.argv[1])
  process.stdout.write(JSON.stringify(exportPose(process.argv[2])))
