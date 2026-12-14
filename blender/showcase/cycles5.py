"""Shared offline settings. Units in metres, 24 fps, no GPU assumptions."""
from pathlib import Path
import sys, time, math
import bpy
from mathutils import Vector
ROOT=Path(__file__).resolve().parents[2]
sys.path.insert(0,str(ROOT/'blender/shared'))
from compute import configure,execute,write_report

SAMPLES={'standard':300,'high':400,'showcase':500}
def setup(scene,quality,width=3840,preview=0,motion=True,caustics=True):
    if bpy.app.version < (5,0,0): raise RuntimeError('Requires Blender 5.x')
    device=configure(scene)
    r=scene.render
    c=scene.cycles
    r.resolution_x=width
    r.resolution_y=round(width*9/16)
    r.resolution_percentage=100
    r.fps=24
    r.image_settings.file_format='PNG'
    r.image_settings.color_mode='RGB'
    r.image_settings.color_depth='16'
    r.use_motion_blur=motion
    r.motion_blur_shutter=.36
    r.film_transparent=False
    scene.view_settings.view_transform='AgX'
    scene.view_settings.look='AgX - Medium High Contrast'
    c.samples=preview or SAMPLES[quality]
    c.use_adaptive_sampling=True
    c.adaptive_threshold=.005
    c.use_denoising=True
    c.denoiser='OPENIMAGEDENOISE'
    c.denoising_input_passes='RGB_ALBEDO_NORMAL'
    c.max_bounces=16
    c.diffuse_bounces=8
    c.glossy_bounces=12
    c.transmission_bounces=12
    c.transparent_max_bounces=16
    c.volume_bounces=4
    c.caustics_reflective=caustics
    c.caustics_refractive=caustics
    c.sample_clamp_indirect=12
    c.blur_glossy=.45
    c.use_auto_tile=True
    c.tile_size=1024 if width>=7680 else 2048
    return device

def frame(scene,device,path):
    path.parent.mkdir(exist_ok=True,parents=True)
    r,c=scene.render,scene.cycles
    r.filepath=str(path)
    start=time.monotonic()
    engine=execute(scene,lambda:bpy.ops.render.render(write_still=True),device)
    if not path.exists(): raise RuntimeError('Missing output '+str(path))
    report=dict(device,render_device=engine,seconds=round(time.monotonic()-start,3),
                size=[r.resolution_x,r.resolution_y],frame=scene.frame_current,
                denoiser=c.denoiser,color=scene.view_settings.view_transform,
                **{k:getattr(c,k) for k in ('samples','adaptive_threshold','use_adaptive_sampling',
                'max_bounces','diffuse_bounces','glossy_bounces','transmission_bounces',
                'transparent_max_bounces','volume_bounces','caustics_reflective','caustics_refractive')})
    write_report(path.with_suffix('.json'),report)
    print('Verified output',path,report['seconds'],flush=True)

def tropical(scene,elevation,heading,energy=.042):
    world=scene.world=bpy.data.worlds.new('Philippine maritime air')
    world.use_nodes=True
    n=world.node_tree.nodes
    sky=n.new('ShaderNodeTexSky')
    sky.sky_type='MULTIPLE_SCATTERING'
    sky.sun_disc=True
    sky.sun_size=math.radians(.53)
    sky.sun_elevation=math.radians(elevation)
    sky.sun_rotation=math.radians(heading)
    sky.air_density=1.04
    sky.aerosol_density=1.5
    sky.ozone_density=1.0
    sky.location=(-340,0)
    bg=n.get('Background')
    bg.inputs['Strength'].default_value=energy
    world.node_tree.links.new(sky.outputs[0],bg.inputs[0])
    # Cycles samples the sky's solar disc directly. Do not add a second sun.
    world.cycles.sampling_method='MANUAL'
    world.cycles.sample_map_resolution=2048
    for obj in scene.objects:
        if obj.type=='LIGHT' and obj.data.type=='SUN':obj.hide_render=True
    return sky

def camera(scene,pos,look,lens=32,focus=15,fstop=8):
    cam=scene.camera
    if not cam:
        cam=bpy.data.objects.new('Coastal cinema',bpy.data.cameras.new('Vista'))
        scene.collection.objects.link(cam)
        scene.camera=cam
    cam.location=pos
    cam.rotation_euler=(Vector(look)-Vector(pos)).to_track_quat('-Z','Y').to_euler()
    cam.data.lens=lens
    cam.data.clip_end=4200
    cam.data.clip_start=.03
    cam.data.dof.use_dof=True
    cam.data.dof.focus_distance=focus
    cam.data.dof.aperture_fstop=fstop
    cam.data.dof.aperture_blades=9
    return cam
