"""Bake a localized falling slug of water and extract a portable splash envelope."""
import bpy,sys,argparse,math,json,time
from pathlib import Path
import numpy as np
from mathutils import Vector
sys.path.insert(0,str(Path(__file__).resolve().parent))
from cycles5 import ROOT,camera,tropical,setup
from lagoon import sea_material,material,box

def fluid(o,kind):
    m=o.modifiers.new('Water • '+kind,'FLUID')
    m.fluid_type=kind
    bpy.context.view_layer.update()
    if kind=='FLOW':
        f=m.flow_settings
        f.flow_type='LIQUID'
        f.flow_behavior='GEOMETRY'
        f.surface_distance=0
        o.display_type='WIRE';o.hide_render=True
    return m

def simulate(out,res,end):
    if not bpy.app.build_options.fluid:raise RuntimeError('Blender requires fluid support')
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene=bpy.context.scene
    setup(scene,'showcase')
    scene.render.threads_mode='FIXED'
    scene.render.threads=4
    tropical(scene,28,16,.089)
    scene.frame_end=end
    camera(scene,(1.74,-3.58,1.32),(0,0,.81),46,4)
    water=sea_material()
    box('Basin floor',(0,0,-.05),(15,15,.1),material('Limewash',(.38,.46,.52)))
    domain=box('Splash • FLIP',(0,0,1.6),(3.2,3.2,3.2),water)
    walls=fluid(domain,'DOMAIN')
    d=walls.domain_settings;d.domain_type='LIQUID'
    d.resolution_max=res
    d.cache_directory='//cache'
    d.cache_frame_start=1;d.cache_frame_end=end
    d.cache_type='MODULAR';d.cache_resumable=True
    d.use_mesh=True;d.mesh_scale=2
    d.mesh_particle_radius=1.88
    d.use_adaptive_timesteps=True;d.timesteps_max=7;d.timesteps_min=2
    d.flip_ratio=.97
    fluid(box('Basin',(0,0,.33),(3.07,3.07,.58),water),'FLOW')
    bpy.ops.mesh.primitive_uv_sphere_add(segments=32,ring_count=20,radius=.332,location=(0,0,1.96))
    drop=bpy.context.object
    drop.name='Descending volume'
    source=fluid(drop,'FLOW').flow_settings
    source.use_initial_velocity=True
    source.velocity_coord=(.32,.03,-3.4)
    for o in scene.objects:o.select_set(False)
    domain.select_set(True)
    bpy.context.view_layer.objects.active=domain
    scene.frame_set(1)
    file=str(out/'impact.blend')
    bpy.ops.wm.save_as_mainfile(filepath=file,compress=True)
    start=time.monotonic()
    for job in ('data','mesh'):
        result=getattr(bpy.ops.fluid,'bake_'+job)()
        if 'FINISHED' not in result or not getattr(d,'has_cache_baked_'+job):raise RuntimeError('Failed '+job)
        print('Baked',job,time.monotonic()-start,flush=True)
        bpy.ops.wm.save_as_mainfile(filepath=file,compress=True)
    return domain

def envelope(domain,out):
    scene=bpy.context.scene
    samples=[]
    for i in range(1,scene.frame_end+1):
        scene.frame_set(i)
        evaluated=domain.evaluated_get(bpy.context.evaluated_depsgraph_get())
        verts=evaluated.data.vertices
        if len(verts)<=8:raise RuntimeError('No fluid mesh on frame '+str(i))
        data=np.empty((len(verts),3),dtype=np.float32)
        verts.foreach_get('co',data.ravel())
        m=np.array(evaluated.matrix_world)
        data=data@m[:3,:3].T+m[:3,3]
        radius=np.hypot(data[:,0]-.09,data[:,1])
        a=data[(radius<1.17)&(data[:,2]>.16),2]
        if len(a)==0:raise RuntimeError('Empty surface')
        baseline=np.quantile(data[(radius>1.21)&(radius<1.38),2],.94)
        head=max(0.,np.quantile(a,.993)-baseline)
        spread=radius[(data[:,2]>baseline+.062)&(radius<1.21)]
        samples.append([i,len(verts),round(float(baseline),4),round(float(head),4),
                        round(float(np.quantile(spread,.88)),4) if len(spread) else 0])
    print(samples)
    manifest=dict(source='Blender '+bpy.app.version_string,solver='FLIP',fps=scene.render.fps,
                  resolution=domain.modifiers[0].domain_settings.resolution_max,
                  columns=['frame','vertices','waterline','rise','radius'],samples=samples)
    (out/'impact.json').write_text(json.dumps(manifest,indent=1)+'\n')

if __name__=='__main__':
    p=argparse.ArgumentParser()
    p.add_argument('--out',type=Path,default=ROOT/'artifacts/fluid')
    p.add_argument('--resolution',type=int,default=48)
    p.add_argument('--end',type=int,default=36)
    p.add_argument('--extract',action='store_true')
    args=p.parse_args(sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else None)
    out=args.out.resolve()
    out.mkdir(parents=True,exist_ok=True)
    if args.extract:
        bpy.ops.wm.open_mainfile(filepath=str(out/'impact.blend'),use_scripts=False)
        domain=bpy.data.objects['Splash • FLIP']
    else:
        if (out/'cache').exists():raise RuntimeError('Choose a fresh output directory or use --extract')
        domain=simulate(out,args.resolution,args.end)
    envelope(domain,out)
