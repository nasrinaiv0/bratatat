"""Render a still from a district master in Cycles without replacing live game art.
blender -b blender/davao/davao_master.blend -t 4 --python-exit-code 1 -P blender/render.py -- --angle avenue
"""
import argparse, bpy, sys, time
from math import sin,cos,radians,pi
from mathutils import Vector
from pathlib import Path
src=Path(__file__).resolve().parent
sys.path.insert(0,str(src/'shared'))
from compute import configure,execute,write_report
parser=argparse.ArgumentParser()
parser.add_argument('--angle',choices=['avenue','shop','roof','plaza','junction','default','probe'],default='avenue')
parser.add_argument('--weather',choices=['day','golden','night','cloudy'],default='golden')
parser.add_argument('--size',type=int,default=1920)
parser.add_argument('--samples',type=int,default=48)
parser.add_argument('--cpu',action='store_true')
parser.add_argument('--out',type=Path,default=src.parent/'artifacts/cycles')
args=parser.parse_args(sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else [])
args.out.mkdir(exist_ok=True,parents=True)
scene=bpy.context.scene
device=configure(scene,args.cpu)
city=Path(bpy.data.filepath).stem.replace('_master','')
if not scene.camera:raise RuntimeError('Open a saved Blender project first')
cam=scene.camera
bgc=city=='bgc'
def camera(origin,target,lens):
    cam.location=origin
    cam.rotation_euler=(Vector(target)-Vector(origin)).to_track_quat('-Z','Y').to_euler()
    cam.data.lens=lens
    cam.data.clip_end=1200
    cam.data.clip_start=.06
if args.angle=='probe':
    camera((0,.05,2.43),(0,10,2.43),23)
    cam.data.type='PANO'
    cam.data.panorama_type='EQUIRECTANGULAR'
elif args.angle=='avenue': camera((-4.35,-18,2.63),(4.2,4,6.24 if bgc else 3.35),23)
elif args.angle=='shop':
    camera((27 if bgc else 25.8,14.01 if bgc else 12.41,1.68),(20.5 if bgc else 18.5,21.2,1.74),18)
elif args.angle=='roof':
    camera((15,-18,6.655),(-4,9,8 if bgc else 4),22)
elif args.angle=='plaza':
    camera((-27,26,2.56),(-17,37,4 if bgc else 2),23)
elif args.angle=='junction':
    camera((-15,-21,15),(3,9,1.25),23)
s=scene.cycles
s.samples=max(2,args.samples)
s.use_adaptive_sampling=True
s.adaptive_threshold=.022
s.max_bounces=6
s.diffuse_bounces=3
s.glossy_bounces=4
s.transparent_max_bounces=8
s.sample_clamp_indirect=8.5
import _cycles
s.use_denoising=bool(getattr(_cycles,'with_openimagedenoise',False))
scene.render.resolution_x=max(320,args.size)
scene.render.resolution_y=round(scene.render.resolution_x*(.5 if args.angle=='probe' else 9/16))
scene.render.resolution_percentage=100
scene.render.image_settings.file_format='PNG'
scene.render.image_settings.color_mode='RGB'
scene.view_settings.view_transform='AgX'
try:scene.view_settings.look='AgX - Medium High Contrast'
except TypeError:pass
# Use a directional light and sky with the same bearing.
alt,az,environment,power,sun={
 'day':(1.08,-.85,.098,3.21,(1.,.88,.76)),
 'golden':(.43,-.65,.109,3.62,(1.,.65,.38)),
 'night':(.6,-.5,.246,.79,(.34,.48,1.)),
 'cloudy':(.72,-.48,.136,.67,(.84,.91,1.))
}[args.weather]
bg=scene.world.node_tree.nodes.get('Background')
key=bpy.data.objects.get('Sun')
if key:
    v=Vector((sin(az)*cos(alt),cos(az)*cos(alt),sin(alt)))
    key.rotation_euler=(-v).to_track_quat('-Z','Y').to_euler()
    key.data.energy=power;key.data.color=sun
    key.data.angle=radians(1.02 if args.weather!='cloudy' else 8.)
if bg:
    sky=next(n for n in scene.world.node_tree.nodes if n.type=='TEX_SKY')
    sky.sun_elevation=alt;sky.sun_rotation=-az
    sky.sun_disc=False
    bg.inputs['Strength'].default_value=environment
    if args.weather=='night':
        for link in list(bg.inputs[0].links):scene.world.node_tree.links.remove(link)
        bg.inputs[0].default_value=(.095,.18,.54,1.)
for lamp in bpy.data.lights:
    if lamp.type!='SUN' and lamp.get('exterior') and args.weather not in ('night','golden'):
        lamp.energy*=.02
for mat in bpy.data.materials:
    if mat.name in ('Curtain','CityWall') and mat.use_nodes:
        mat.node_tree.nodes.get('Principled BSDF').inputs['Emission Strength'].default_value=1.67 if args.weather=='night' else .035
    if mat.name.split('.')[0] in ('Window','Neon','Light') and mat.use_nodes:
        node=mat.node_tree.nodes.get('Principled BSDF')
        if node:node.inputs['Emission Strength'].default_value=4.5 if args.weather=='night' else 1.02
name=city+'-'+args.angle+'-'+args.weather
scene.render.filepath=str(args.out/(name+'.png'))
start=time.monotonic()
engine=execute(scene,lambda:bpy.ops.render.render(write_still=True),device)
seconds=round(time.monotonic()-start,3)
if not Path(scene.render.filepath).is_file():raise RuntimeError('Missing frame')
device.update(render_device=engine,seconds=seconds,samples=s.samples,denoised=bool(s.use_denoising),
              size=[scene.render.resolution_x,scene.render.resolution_y],asset=city,angle=args.angle,weather=args.weather)
write_report(args.out/(name+'.json'),device)
print('BRATATAT RENDERED',name,engine,seconds)
