"""Render the game world to a native UHD drawing buffer, never rescale it."""
import base64, json, os, shutil, struct
from pathlib import Path
from playwright.sync_api import sync_playwright

folder=Path('artifacts/uhd')
folder.mkdir(parents=True,exist_ok=True)
base=os.getenv('VITE_URL','http://127.0.0.1:5192')
shots=[('prism','wrap','night',.75),('prism','showroom','golden',2.5),
       ('prism','boulevard','rain',.4),('palma','crossing','golden',.1),
       ('prism','banyan','gale',.75),('palma','tree','golden',.7),
       ('prism','transit','day',.75),
       ('prism','boss','storm',3.1),('palma','approach','golden',3.1),
       ('palma','front','partly',1.35),('prism','conflict','rain',.91),
       ('bucana','spans','golden',2.55)]
with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=shutil.which('chromium'),
      args=['--enable-unsafe-swiftshader','--use-angle=swiftshader','--use-gl=angle'])
    for city,view,weather,t in shots:
        prefix=folder/f'{city}-{view}-{weather}'
        if os.environ.get('RESUME') and prefix.with_suffix('.json').exists():continue
        errors=[]
        page=browser.new_page(viewport={'width':3840,'height':2160},device_scale_factor=1,service_workers='block')
        page.set_default_timeout(240000)
        page.on('pageerror',lambda e:errors.append(str(e)))
        page.on('console',lambda m:errors.append(m.text[:500]) if m.type=='error' else None)
        boss=view in ('approach','boss','low')
        damage=view in ('front','conflict')
        flags='&titan' if boss else '&battle=destroyed' if damage else ''
        page.goto(f'{base}/tests/world/lighting.html?city={city}&view={view}&weather={weather}&quality=Cinematic&capture{flags}')
        page.wait_for_function('window.loaded===true')
        if city=='prism':
            page.wait_for_function('window.film?.readyState>=2')
            page.evaluate('s=>seekFilm(s)',t)
        stats,encoded=page.evaluate("""t=>{
             const data=shot(1000*t),canvas=document.querySelector('canvas')
             const gl=canvas.getContext('webgl2')
             data.size=[gl.drawingBufferWidth,gl.drawingBufferHeight]
             data.mediaTime=window.film?.currentTime
             return [data,canvas.toDataURL().split(',')[1]]
          }""",t)
        assert stats['size']==[3840,2160] and not errors,(stats,errors[:2])
        if city=='prism':assert stats['screens']==6 and stats['film']==1
        if boss:assert stats['titan'] and stats['stats']['titan'] and stats['stage']=='combat'
        if damage:assert stats['stage']=='destroyed'
        pixels=base64.b64decode(encoded)
        assert struct.unpack('>II',pixels[16:24])==(3840,2160)
        assert page.evaluate('end().geometries')==0
        prefix.with_suffix('.png').write_bytes(pixels)
        prefix.with_suffix('.json').write_text(json.dumps(stats,indent=2)+'\n')
        print(prefix,stats['size'],stats.get('mediaTime'),len(pixels),flush=True)
        page.close()
    browser.close()
