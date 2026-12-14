"""Verify all solo scenes, volume persistence and hit feedback in Chromium."""
from tempfile import gettempdir
from playwright.sync_api import sync_playwright
from shutil import which

with sync_playwright() as p:
    browser = p.chromium.launch(executable_path=which("chromium"))
    errors = []
    page = browser.new_page(viewport=dict(width=1280,height=780))
    page.on('pageerror',lambda e:errors.append(str(e)))
    page.set_default_timeout(5500)
    page.goto('http://localhost:3000/?mode=arcade')
    page.click('[data-a=settings]')
    page.locator('.volume input').fill('35')
    page.reload()
    assert page.evaluate('JSON.parse(localStorage.bratatatArcade).volume') == 35
    page.wait_for_function('navigator.serviceWorker.controller !== null')
    page.context.set_offline(True)
    page.reload()
    for i,name in enumerate(['mayon','palawan','bohol','banaue','sky']):
        if i==2:
            page.click('.selector')
            page.click('[data-a="mode:2"]')
        page.click('.place')
        page.wait_for_timeout(350)
        if not i:page.screenshot(path=f'{gettempdir()}/scenes.jpg')
        page.click(f'[data-a="scene:{i}"]')
        page.click('.start')
        page.wait_for_selector('#game canvas')
        assert name+'.webp' in page.locator('#game').evaluate('(el)=>el.style.backgroundImage')
        if i==0:
            page.evaluate('''() => {
              const c=document.querySelector('#game canvas').getContext('2d'),orig=c.drawImage;
              c.drawImage=function(...args){
                const m=c.getTransform()
                if(!window.fired){
                  window.fired=true
                  c.canvas.dispatchEvent(new PointerEvent('pointermove',{clientX:m.e,clientY:m.f}))
                  document.body.dispatchEvent(new KeyboardEvent('keydown',{code:'Space',bubbles:true}))
                  document.body.dispatchEvent(new KeyboardEvent('keyup',{code:'Space',bubbles:true}))
                }
                return orig.apply(this,args)
              }
            }''')
            page.wait_for_function('window.fired')
            page.screenshot(path=f'{gettempdir()}/impact.jpg')
            assert page.locator('.points').inner_text()=='100'
        page.click('.hud button')
        page.click('dialog .secondary')
        print(name,'OK',flush=True)
    assert not errors,errors[:2]
