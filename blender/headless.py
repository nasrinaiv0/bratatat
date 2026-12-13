"""Alternative official bpy wheel entry point. No window system required."""
import runpy
import sys
from pathlib import Path
import bpy
src=Path(__file__).resolve().parent
if len(sys.argv)<2 or sys.argv[1] not in ('probe','produce','render'):
    raise SystemExit('Use probe, produce or render')
op=sys.argv[1]
args=sys.argv[2:]
if op=='render':
    district=args.pop(0)
    if district not in ('davao','bgc'):raise SystemExit('Select a known district')
    bpy.ops.wm.open_mainfile(filepath=str(src/district/(district+'_master.blend')),load_ui=False,use_scripts=False)
else:
    bpy.ops.wm.read_factory_settings(use_empty=op!='probe')
script=src/('capability.py' if op=='probe' else op+'.py')
scene=bpy.context.scene
scene.render.threads_mode='FIXED'
scene.render.threads=4
sys.argv=[str(script),'--',*args]
runpy.run_path(str(script),run_name='__main__')
