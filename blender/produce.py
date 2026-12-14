"""Run with blender -b -t 4 --python-exit-code 1 -P blender/produce.py -- davao."""
import bpy, importlib, sys
from pathlib import Path
src=Path(__file__).resolve().parent
sys.path[:0]=[str(src/'shared'),str(src)]
from geometry import reset
args=sys.argv[sys.argv.index('--')+1:]
if not args:raise SystemExit('Supply one or more layout names.')
for name in args:
    if name not in ('davao','bgc','kit','marquee'):raise SystemExit('Unsupported layout '+name)
    reset()
    layout=importlib.import_module({'marquee':'bgc.marquee','kit':'kit'}.get(name,name+'.layout'))
    layout.build()

