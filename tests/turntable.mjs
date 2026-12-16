// Validate the same world-space triangles that Blender consumes.
import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { roster } from '../characters/roster.js'
import { exportPose } from '../tools/blender/lobby.mjs'

for (const name of roster) {
  const { files, finishes, meshes } = exportPose(name)
  for (const file of files) assert(existsSync('public/' + file + '.webp'), file)
  const parts = new Set(meshes.map(m => m.part))
  let triangles = 0
  for (const m of meshes) {
    const { indices, positions, normals, material, colors } = m
    const count = positions.length / 3
    assert(count > 0 && Number.isInteger(count))
    assert(positions.every(Number.isFinite) && normals.every(Number.isFinite), m.part)
    assert.equal(positions.length, normals.length)
    assert.equal(indices.length % 3, 0)
    assert(indices.every(i => Number.isInteger(i) && i >= 0 && i < count))
    triangles += indices.length / 3
    if (material !== 'atlas') {
      const finish = finishes[material]
      assert(finish && finish.rgb.every(Number.isFinite) && finish.emission.every(Number.isFinite))
      if (finish.painted) assert.equal(colors.length, positions.length)
      continue
    }
    assert(files.length > 0)
    assert.equal(m.uv.length, count * 2)
    assert.equal(m.side.length, count * 3)
    assert(m.side.every(Number.isFinite) && m.uv.every(Number.isFinite))
    // Hard plates have a single painted island. Check winding in that
    // island after mirror transforms, including the rear harness.
    if (m.side.every(v => v === 0)) {
      for (let i = 0; i < indices.length; i += 3) {
        const [a,b,c] = indices.slice(i, i+3).map(j => j*2)
        const uv = m.uv
        const area = (uv[b]-uv[a])*(uv[c+1]-uv[a+1]) - (uv[c]-uv[a])*(uv[b+1]-uv[a+1])
        assert(area > 0, name + ' reversed or collapsed ' + m.part)
      }
    }
  }
  if (['Bratatat','Volt'].includes(name)) {
    for (const part of ['head','Pauldron','Knee','Shin','Earpiece']) assert(parts.has(part), part)
    if (name === 'Bratatat') assert(parts.has('Chest core'))
  }
  assert(triangles > 0)
  console.log(name, triangles, 'triangles')
}
