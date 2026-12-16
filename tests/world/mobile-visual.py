"""Exercise the high-detail shaders on a phone viewport and the standalone package."""
import os
from pathlib import Path
import shutil
from playwright.sync_api import sync_playwright

out = Path('artifacts/mobile')
out.mkdir(exist_ok=True, parents=True)
root = os.environ.get('GAME_URL', 'http://127.0.0.1:3000')


def render(browser, weather, field, single):
    errors = []
    page = browser.new_page(viewport=dict(width=844,height=390),is_mobile=True,
                            has_touch=True,device_scale_factor=2,service_workers='block')
    page.set_default_timeout(150000)
    page.on('pageerror',lambda e:errors.append(str(e)))
    page.on('console',lambda m:errors.append(m.text[:2400]) if m.type=='error' else None)
    page.on('requestfailed',lambda req:errors.append(req.url[:120]))
    page.add_init_script("""window.addEventListener('benchmark',e=>window.f=e.detail,true)
        window.spaces=[]
        const native=AudioContext.prototype.createConvolver
        AudioContext.prototype.createConvolver=function(){
          const node=native.call(this)
          spaces.push(node)
          return node
        }
        localStorage.bratatat=JSON.stringify({field:'FIELD',weather:'WEATHER',sound:true,density:0})
    """.replace('FIELD',field).replace('WEATHER',weather))
    url=root+'/'
    if single:
        url+='mobile.html'
        page.route(url+'**',lambda route:route.fulfill(path='Bratatat.html',content_type='text/html'))
        page.context.set_offline(True)
    page.goto(url+'?benchmark=1&quality=High')
    for a in ('modes','mode:2','start'):
        page.locator('[data-a="'+a+'"]').first.click()
    try:
        page.wait_for_function('window.f?.streamed>=6 && f.probes && f.time>880')
        if weather=='rain':
            page.wait_for_function('f.reflections>=2 && f.rain>.9')
        assert page.evaluate('f.film && f.smoke>=12')
        assert page.locator('.heading i.major').count()==33
        assert page.locator('.heading strong').text_content()=='N 000°'
        assert page.evaluate('''document.querySelector(".heading").getBoundingClientRect().bottom
            <=document.querySelector(".tip").getBoundingClientRect().top''')
        page.screenshot(path=out/(field+'-'+weather+'.jpg'),quality=95)
        assert page.evaluate('f.gauge===f.ammo && f.ammo>0')
        assert page.evaluate('spaces.some(n=>Math.abs(n.buffer.duration-.56)<.001)')
        if not single:
            page.locator('#shoot').tap()
            page.wait_for_function('f.shots>0 && f.gauge===f.ammo && f.ammo<24')
            page.locator('#view').tap()
            page.wait_for_function('document.querySelector("#game").dataset.view==="third" && f.film')
        assert not errors,errors
        print(field,weather,'standalone' if single else 'web',page.evaluate('[f.width,f.height,f.draws,f.textures]'),flush=True)
    finally:
        if errors:print(errors[:4],flush=True)
        page.close()


if __name__=='__main__':
    with sync_playwright() as api:
        browser=api.chromium.launch(executable_path=shutil.which('chromium'),
            args=['--enable-unsafe-swiftshader','--use-angle=swiftshader','--use-gl=angle'])
        render(browser,'golden','palma',False)
        render(browser,'rain','prism',True)
        browser.close()
