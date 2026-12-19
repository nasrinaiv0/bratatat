"""Full-quality visual regression captures. Synthetic empty court and rear
sensor, real renderer and training server. No device FPS inference."""
import argparse, json, os, shutil, subprocess
from pathlib import Path
from playwright.sync_api import sync_playwright
from camera_battle import act, ended, errors, player

url='http://127.0.0.1:3123'
def capture(browser,options):
    output=Path('artifacts')/options.label
    output.mkdir(exist_ok=True,parents=True)
    for model in options.models:
        page=player(browser,'Raven',model,quality=options.quality,density=options.density,origin=url)
        page.locator('#camera-mode').select_option('range')
        act(page,'camera:create')
        act(page,'camera:ready')
        page.wait_for_selector('[data-a=begin]:enabled')
        act(page,'begin')
        page.wait_for_function('framesLog.at(-1)?.visor===true&&framesLog.at(-1).baked&&framesLog.at(-1).articulated&&framesLog.at(-1).airborne>0&&framesLog.at(-1).time>600')
        report=page.evaluate('framesLog.at(-1)')
        print(model,{k:report.get(k) for k in ['gun','articulated','baked','airborne','draws','triangles','geometries','width','height','textures','shadows']},flush=True)
        assert report['gun']==model
        page.screenshot(path=output/f'hip-{model}.png')
        page.locator('#scope').tap()
        page.wait_for_function('framesLog.at(-1).aim.zoom>1.98')
        page.wait_for_timeout(400)
        page.screenshot(path=output/f'aim-{model}.png')
        if options.fire:
            page.locator('#scope').tap()
            page.wait_for_function('framesLog.at(-1).aim.zoom<1.1')
            page.locator('.utilities').tap()
            page.locator('#deploy').tap()
            page.wait_for_function('framesLog.some(sample=>sample.wingFire>0)')
            page.screenshot(path=output/f'flight-{model}.png')
            page.wait_for_function('framesLog.some(sample=>sample.contacts>0)')
            print('Wing',page.evaluate('''() => ({
              tracers:Math.max(...framesLog.map(s=>s.tracers)),
              confirmed:framesLog.filter(s=>s.contacts>0).length,
              drone:framesLog.filter(s=>s.wingFire>0).length
            })'''))
        page.locator('#pause').tap()
        act(page,'home')
        ended(page)
        page.close()
    assert not errors,errors

if __name__=='__main__':
    p=argparse.ArgumentParser()
    p.add_argument('--label',default='camera-high')
    p.add_argument('--models',nargs='+',default=list(range(7)),type=int)
    p.add_argument('--quality',choices=['Low','Medium','High','Ultra','Cinematic'],default='High')
    p.add_argument('--fire',action='store_true')
    p.add_argument('--density',type=float,default=1.5)
    env=dict(os.environ,PORT='3123',NODE_ENV='production',AR_ZONES=json.dumps([dict(lat=0,lon=0,radius=45)]))
    server=subprocess.Popen(['node','server.js'],env=env)
    try:
        with sync_playwright() as pw:
            browser=pw.chromium.launch(executable_path=shutil.which('chromium'),args=[
                '--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
            try:capture(browser,p.parse_args())
            finally:browser.close()
    finally:server.terminate();server.wait()
