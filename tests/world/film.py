"""Capture the game renderer at a fixed simulation interval. Uses Playwright and ffmpeg."""
from pathlib import Path
import base64,os,shutil,subprocess,json
from playwright.sync_api import sync_playwright

walls=os.getenv('WALLS')=='1'
battle=os.getenv('BATTLE')=='1'
folder=Path('artifacts/battle' if battle else 'artifacts/night-drive' if walls else 'artifacts/film')
folder.mkdir(parents=True,exist_ok=True)
url=os.environ.get('VITE_URL','http://127.0.0.1:5191')
shots=[('palma','frontage','day'),('prism','grove','rain'),('prism','auto','golden'),
       ('palma','signal','night'),('prism','skyline','golden'),
       ('bucana','spans','golden'),('palma','boss','downpour')]
if battle:
    shots=[('palma','approach','golden'),('prism','conflict','rain'),('prism','boss','storm')]
elif walls:
    shots=[('prism','wrap','night'),('prism','boulevard','rain'),('prism','transit','day')]
frames=int(os.environ.get('FRAMES','72'))
width=int(os.environ.get('SIZE','768'))
sequence=[]
with sync_playwright() as p:
    browser=p.chromium.launch(executable_path=shutil.which('chromium'),args=['--enable-unsafe-swiftshader','--use-angle=swiftshader','--use-gl=angle'])
    for city,view,lighting in shots:
        prefix=folder/('-'.join((city,view,lighting)))
        script=prefix.with_suffix('.json')
        movie=prefix.with_suffix('.mp4')
        sequence.append(movie)
        if script.exists() and movie.exists() and os.environ.get('RESUME'):
            continue
        t=browser.new_page(viewport=dict(width=width,height=width*9//16))
        errors=[]
        t.on('pageerror',lambda e:errors.append(str(e)))
        t.on('console',lambda m:errors.append(m.text[:500]) if m.type=='error' else None)
        t.set_default_timeout(120000)
        titan=view in ('approach','boss')
        flags='&titan' if titan else '&battle=destroyed' if battle else ''
        t.goto(f'{url}/tests/world/lighting.html?city={city}&view={view}&weather={lighting}&quality=High&capture'+flags)
        t.wait_for_function('window.loaded===true')
        if city=='prism':
            t.wait_for_function('window.film?.readyState>=2')
        stats=[]
        initial=2460 if titan and battle else 2150 if titan else 1050
        t.evaluate('shot(425)')
        prev=None
        for k in range(frames):
            if city=='prism':
                t.evaluate('n=>seekFilm(n)',(.36+len(sequence)*2+k/24)%8)
            dest=Path(str(prefix)+f'-{k:04}.png')
            data,png=t.evaluate("""([time,f])=>[shot(time,undefined,f),document.querySelector('canvas').toDataURL('image/png').split(',')[1]]""",[initial+k*1000/24,k/(frames-1)])
            assert not errors,errors
            if city=='prism':
                assert data['film']==1 and data['screens']==6
            assert png!=prev,'Frame did not advance'
            prev=png
            dest.write_bytes(base64.b64decode(png))
            stats.append(data)
        if titan:assert any(frame['stats']['titan']>0 for frame in stats)
        if battle:assert all(frame['stage']==('combat' if titan else 'destroyed') for frame in stats)
        if city!='bucana':assert min(s['layers'] for s in stats)>=6
        t.evaluate('end()')
        t.close()
        subprocess.run(['ffmpeg','-loglevel','error','-y','-framerate','24','-i',str(prefix)+'-%04d.png',
                        '-frames:v',str(frames),'-c:v','libx264','-threads','2','-crf','17','-pix_fmt','yuv420p',str(movie)],check=True)
        script.write_text(json.dumps(stats,indent=1))
        print('Verified',movie,frames,'frames',flush=True)
    browser.close()
manifest=folder/'shots.txt'
manifest.write_text(''.join(f"file '{p.name}'\n" for p in sequence))
subprocess.run(['ffmpeg','-loglevel','error','-y','-f','concat','-safe','1','-i',str(manifest),'-c','copy','-movflags','+faststart',str(folder/'BRATATAT.mp4')],check=True)
