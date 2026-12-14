"""Run against npm exec -- vite --port 5191. No motion or screenshot faking."""
import os,shutil,sys,json
from pathlib import Path
from playwright.sync_api import sync_playwright
directory=Path('artifacts/visual')
directory.mkdir(parents=True,exist_ok=True)
url=os.environ.get('VITE_URL','http://127.0.0.1:5191')
errors=[]
with sync_playwright() as p:
    b=p.chromium.launch(executable_path=shutil.which('chromium'),args=['--enable-unsafe-swiftshader','--use-angle=swiftshader','--use-gl=angle'])
    for scene in sys.argv[1:] or ['bucana:spans:golden','prism:basin:night','palma:street:storm','prism:boss:downpour']:
        city,view,weather,*extra=scene.split(':')
        quality=extra[0] if extra else 'High'
        w=int(os.environ.get('SIZE',960))
        t=b.new_page(viewport={'width':w,'height':int(w*9/16)},service_workers='block')
        t.set_default_timeout(120000)
        t.on('pageerror',lambda e:(errors.append(str(e)),print('error',e,flush=True)))
        t.on('console',lambda m:errors.append((m.location,m.text[:1400])) if m.type=='error' else None)
        t.goto(f'{url}/tests/world/lighting.html?city={city}&view={view}&weather={weather}&quality={quality}'+('&titan' if view in ('boss','approach','low') else '&battle=destroyed' if view in ('front','conflict') else ''))
        t.wait_for_function('window.loaded===true',timeout=95000)
        assert not errors,errors
        base=directory/scene.replace(':','-')
        start=3100 if view in ('boss','approach','low') else 500
        times=[start,start+712] if not os.environ.get('FRAMES') else [start+i*1000/24 for i in range(int(os.environ['FRAMES']))]
        stats=[]
        for i,time in enumerate(times):
            data=t.evaluate('t=>window.shot(t)',time)
            stats.append(data)
            t.screenshot(path=f'{base}-{i:03d}.png')
            assert not errors,errors
        if city in ('palma','prism'):assert data['layers']>=5
        print(scene,stats[-1],flush=True)
        if len(times)>1:assert Path(f'{base}-000.png').read_bytes()!=Path(f'{base}-001.png').read_bytes()
        print('released',t.evaluate('end()'),flush=True)
        Path(f'{base}.json').write_text(json.dumps(stats,indent=2))
        t.close()
    b.close()
