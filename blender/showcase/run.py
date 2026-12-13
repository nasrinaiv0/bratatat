"""Run with official bpy 5.x or blender -b -t 4 -P ... -- <shot>."""
import argparse,sys,os
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parent))
from lagoon import *
from avenue import DISTRICTS,street,open_district
args=argparse.ArgumentParser()
args.add_argument('shot',choices=['inlet',*DISTRICTS])
args.add_argument('--quality',default='showcase',choices=SAMPLES)
args.add_argument('--preview',type=int,default=0,help='Preview sample count only. Saved projects keep full settings.')
args.add_argument('--width',type=int,default=3840)
args.add_argument('--out',type=Path,default=ROOT/'artifacts/showcase')
args.add_argument('--frames',nargs=2,type=int,default=[1,1])
args.add_argument('--tiles',type=int,nargs=2,metavar=('COLUMNS','ROWS'))
args.add_argument('--save',action='store_true')
args.add_argument('--prepare',action='store_true')
args.add_argument('--threads',type=int,default=4)
args.add_argument('--project',type=Path,help='Use the saved project with its original assets and materials')
args.add_argument('--resume',action='store_true')
opt=args.parse_args(sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else None)
if opt.project:
    bpy.ops.wm.open_mainfile(filepath=str(opt.project.resolve()),load_ui=False,use_scripts=False)
elif opt.shot in DISTRICTS:open_district(opt.shot)
else:
    bpy.ops.wm.read_factory_settings(use_empty=True)
scene=bpy.context.scene
scene.render.threads_mode='FIXED'
scene.render.threads=opt.threads
scene.frame_end=180
report=setup(scene,opt.quality,max(3840,opt.width))
if not opt.project:
    if opt.shot=='inlet':inlet(scene)
    else:street(scene,opt.shot)
opt.out=opt.out.resolve()
opt.out.mkdir(parents=True,exist_ok=True)
if opt.save:
    scene.render.filepath='//renders/'+opt.shot+'-'
    bpy.ops.wm.save_as_mainfile(filepath=str(opt.out/(opt.shot+'.blend')),compress=True)
if not opt.prepare:
    r=scene.render
    r.resolution_x=opt.width;r.resolution_y=round(opt.width*9/16)
    if opt.preview: scene.cycles.samples=opt.preview
    r.use_persistent_data=opt.frames[0]!=opt.frames[1]
    for i in range(opt.frames[0],opt.frames[1]+1):
        scene.frame_set(i)
        tag='preview' if opt.preview else opt.quality
        path=opt.out/f'{opt.shot}-{tag}-{opt.width}-{scene.cycles.samples}-{i:04}.png'
        if opt.resume and path.exists() and path.with_suffix('.json').exists():continue
        if opt.tiles:
            from tiles import regions
            regions(scene,report,path,*opt.tiles,opt.resume)
        else:frame(scene,report,path)
