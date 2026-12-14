"""Compare simulated pulse pixels to the HUD in the built game, including a rotated phone."""
from pathlib import Path
from playwright.sync_api import sync_playwright
import math, os, shutil

root = os.environ.get('GAME_URL','http://127.0.0.1:3000')
photos = Path('artifacts/screens')
photos.mkdir(exist_ok=True,parents=True)

def check(browser,phone):
    errors=[]
    w,h = (390,844) if phone else (1024,480)
    page=browser.new_page(viewport=dict(width=w,height=h),has_touch=phone,is_mobile=phone,service_workers='block')
    page.set_default_timeout(100000)
    page.on('pageerror',lambda e:errors.append(str(e)))
    page.on('console',lambda m:errors.append(m.text[:600]) if m.type=='error' else None)
    page.add_init_script("""window.samples=[]
        window.addEventListener('benchmark',e=>{
          window.f=e.detail
          if(f.aim.pulse?.visible)samples.push({aim:f.aim,shots:f.shots})
        },true)
        localStorage.setItem('bratatat',JSON.stringify({motion:true,gun:6,field:'prism',
          mods:{6:{laser:true}},density:0,weather:'day',sound:false}))""")
    page.goto(root+'/?benchmark=1&quality=Ultra%20Low')
    for a in ('modes','mode:8','start'):
        page.locator('[data-a="'+a+'"]').first.click()
    page.wait_for_function('window.f?.streamed>=6 && f.time>1300')
    def check_shot(x,y,zoom):
        count=page.evaluate('f.shots')
        if phone:
            page.locator('#shoot').tap()
        else:
            page.mouse.click(x,y)
        page.wait_for_function('n=>samples.some(s=>s.shots>n)',arg=count)
        data=page.evaluate('n=>samples.find(s=>s.shots>n).aim',count)
        assert data['laser'] and data['zoom']==zoom, data
        for pt in [data,data['pulse']]:
            assert math.hypot(pt['x']-x,pt['y']-y)<.01,data
        assert not errors, errors
        print('Touch' if phone else 'Desktop',x,y,zoom,data['pulse'],flush=True)
        page.wait_for_function('t=>f.time>t+500',arg=page.evaluate('f.time'))
    check_shot(max(w,h)/2,min(w,h)/2,1)
    if not phone:
        check_shot(403,204,1)
    for control in ('scope','zoom'):
        button=page.locator('#'+control)
        if phone:button.tap()
        else:button.click()
    page.wait_for_function('f.aim.scope && f.aim.zoom===3')
    check_shot(max(w,h)/2,min(w,h)/2,3)
    page.screenshot(path=photos/('scope-phone.png' if phone else 'scope-desktop.png'))
    assert not errors,errors
    page.close()

with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path=shutil.which('chromium'),
                  args=['--enable-unsafe-swiftshader','--use-angle=swiftshader','--use-gl=angle'])
    for phone in (True,False):check(b,phone)
    b.close()
