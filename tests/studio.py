"""Run in Blender with art/Bratatat.blend open to check the packed studio."""
from collections import defaultdict
import json
from pathlib import Path
import subprocess

import bpy
import numpy as np

root = Path(__file__).resolve().parents[1]
scene = bpy.context.scene
assert scene.render.engine == 'CYCLES' and scene.camera
assert scene.cycles.samples == 500 and scene.cycles.use_adaptive_sampling
images = [image for image in bpy.data.images if image.source == 'FILE']
assert images and all(image.packed_file for image in images)

# Compare the saved model against the installed Three.js version. Blender
# stores world-space positions in metres and uses Z as vertical.
data = subprocess.check_output(['node', 'tools/blender/lobby.mjs', 'Bratatat'], cwd=root)
groups = defaultdict(list)
for part in json.loads(data)['meshes']:
    name = part['part'] + ' / ' + part['material']
    groups[name].append(np.asarray(part['positions']).reshape((-1, 3)))
for name, pieces in groups.items():
    mesh = bpy.data.meshes[name]
    xyz = np.concatenate(pieces)
    actual = np.empty(len(mesh.vertices) * 3, dtype=np.float32)
    mesh.vertices.foreach_get('co', actual)
    expected = xyz[:, [0, 2, 1]] * [.01, -.01, .01]
    np.testing.assert_allclose(actual.reshape((-1, 3)), expected, atol=1e-6, err_msg=name)
    if name.endswith(' / atlas'):
        assert mesh.uv_layers.get('Front and back') and mesh.uv_layers.get('Profile')
        assert mesh.attributes.get('Profile weight') and mesh.attributes.get('Face')
print('Studio matches', len(groups), 'groups from the current turntable')
