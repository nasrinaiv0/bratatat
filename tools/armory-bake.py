"""blender -b --factory-startup -P tools/armory-bake.py after armory-export.mjs."""
import bpy, numpy as np
from pathlib import Path
from mathutils import Vector
out = Path('artifacts').resolve()
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=str(out/'frames.glb'))
s = bpy.context.scene
s.render.engine = 'CYCLES'
s.cycles.samples = 320
s.cycles.use_adaptive_sampling = True
s.cycles.adaptive_threshold = .023
s.cycles.use_denoising = False
s.render.resolution_percentage = 100
s.render.resolution_x, s.render.resolution_y = 1440, 1240
s.world = bpy.data.worlds.new('Night')
s.world.color = (.018,.022,.042)
# Bake a repeatable micro-surface at the same scale across every casing.
n = 512
rng = np.random.default_rng(582)
y,x = np.indices((n,n))
h = rng.normal(0,.012,(n,n)) + rng.normal(0,.013,(n,1))
groove = np.zeros_like(h)
for _ in range(185):
    k = np.arange(rng.integers(4,98))
    i,j = rng.integers(n,size=2)
    groove[(i+(k*rng.uniform(-.6,.6)).astype(int))%n,(j+k)%n] = rng.uniform(.06,.34)
# Periodic finish variation across several scales. Use separate bands for
# broad coating wear and fine machining so the roughness survives mipmaps.
def band(scale):
    sample = rng.normal(size=(scale,scale))
    index = np.arange(n)*scale/n
    a = index.astype(int)
    b = (a+1)%scale
    t = (index-a)
    t = t*t*(3-2*t)
    row = sample[:,a]*(1-t) + sample[:,b]*t
    return row[a,:]*(1-t[:,None]) + row[b,:]*t[:,None]
coating = band(7)*.065 + band(23)*.048 + band(73)*.026
scuff = np.clip(-coating-.05,0,.21)
h += .022*coating - groove

dx,dy = [np.roll(h,1,i)-np.roll(h,-1,i) for i in (1,0)]
def bake(name, rgb):
    im = bpy.data.images.new(name,n,n,alpha=False,is_data=True)
    data = np.stack([*rgb,np.ones_like(h)],axis=2).clip(0,1).astype('float32')
    im.pixels.foreach_set(data.ravel())
    im.filepath_raw = str(out/(name+'.png'))
    im.file_format = 'PNG'
    im.save()
    im.pack()
    return im
# Normalize the height gradient before storing it in tangent space.
inv = .5 / np.sqrt(1 + 4*(dx**2+dy**2))
normal = bake('grain',(.5+2*dx*inv,.5+2*dy*inv,.5+inv))
orm = bake('alloy',(.99-groove,.56+coating+h*1.1+groove*1.7,.73+h*.5+scuff+groove*1.18))
for mat in bpy.data.materials:
    if not mat.use_nodes: continue
    nodes,link = mat.node_tree.nodes,mat.node_tree.links.new
    shader = nodes.get('Principled BSDF')
    if not shader: continue
    tex = nodes.new('ShaderNodeTexImage')
    tex.image = normal
    bump = nodes.new('ShaderNodeNormalMap')
    link(tex.outputs[0],bump.inputs['Color'])
    link(bump.outputs[0],shader.inputs['Normal'])
    tex = nodes.new('ShaderNodeTexImage')
    tex.image = orm
    channels = nodes.new('ShaderNodeSeparateColor')
    link(tex.outputs[0],channels.inputs[0])
    link(channels.outputs[1],shader.inputs['Roughness'])
    link(channels.outputs[2],shader.inputs['Metallic'])
bpy.ops.mesh.primitive_plane_add(size=12,location=(0,.5,0),rotation=(1.570796,0,0))
wall=bpy.data.materials.new('Backdrop')
wall.diffuse_color=(.018,.022,.039,1)
bpy.context.object.data.materials.append(wall)
bpy.ops.object.camera_add(location=(0,-8,0),rotation=(1.570796,0,0))
s.camera=bpy.context.object
s.camera.data.type='ORTHO'
s.camera.data.ortho_scale=4.46
for pos,color,power in [((-3,-3,4),(1,.94,.86),530),((4,-2,1),(.48,.68,1),350),((0,-1,-4),(.63,.46,1),190)]:
    bpy.ops.object.light_add(type='AREA',location=pos)
    lamp=bpy.context.object
    lamp.rotation_euler=(-Vector(pos)).to_track_quat('-Z','Y').to_euler()
    lamp.data.energy, lamp.data.color, lamp.data.size=power,color,4
bpy.ops.wm.save_as_mainfile(filepath=str(out/'armory.blend'),compress=True)
s.render.filepath=str(out/'armory.png')
bpy.ops.render.render(write_still=True)
