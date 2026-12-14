"""Run headlessly with --python-exit-code 1. Do a real render and texture bake."""
import bpy, sys, time
from pathlib import Path
src=Path(__file__).resolve().parent
sys.path.insert(0,str(src/'shared'))
from compute import configure, execute, write_report
out=Path(sys.argv[sys.argv.index('--')+1]) if '--' in sys.argv else src.parent/'artifacts/compute.json'
scene=bpy.context.scene
report=configure(scene)
scene.render.resolution_percentage=100
scene.render.resolution_x=160
scene.render.resolution_y=96
scene.cycles.samples=4
scene.cycles.use_denoising=False
scene.render.filepath=str(out.with_suffix('.png'))
start=time.monotonic()
report['render_device']=execute(scene,lambda:bpy.ops.render.render(write_still=True),report)
report['render_seconds']=round(time.monotonic()-start,3)
if not Path(scene.render.filepath).exists():raise RuntimeError('Missing test render')
# Probe ambient occlusion in texture space using the default cube's UVs.
obj=bpy.context.view_layer.objects.active
mat=bpy.data.materials.new('Probe')
mat.use_nodes=True
obj.data.materials.clear()
obj.data.materials.append(mat)
node=mat.node_tree.nodes.new('ShaderNodeTexImage')
tex=bpy.data.images.new('Test bake',64,64,alpha=False)
node.image=tex
mat.node_tree.nodes.active=node
start=time.monotonic()
report['bake_device']=execute(scene,lambda:bpy.ops.object.bake(type='AO',margin=1),report)
report['bake_seconds']=round(time.monotonic()-start,3)
if max(tex.pixels[:][0::4])<.05:raise RuntimeError('No baked occlusion pixels')
report['render_and_bake_verified']=True
write_report(out,report)
print('BRATATAT VERIFIED',report['render_device'],report['bake_device'])
