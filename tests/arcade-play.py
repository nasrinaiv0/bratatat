"""End-to-end browser checks. Run after npm run build, with npm start listening."""

from tempfile import gettempdir
from playwright.sync_api import sync_playwright
import shutil

def browser_test(p):
    browser = p.chromium.launch(executable_path=shutil.which('chromium'))
    errors=[]
    for offline in [True,False]:
        t=browser.new_page(viewport=dict(width=1280,height=800))
        t.on('pageerror',lambda e:errors.append(str(e)))
        t.set_default_timeout(30000)
        t.context.set_offline(offline)
        if offline:
            t.route('https://offline.test/?mode=arcade', lambda route: route.fulfill(path='Bratatat.html',content_type='text/html'))
        t.goto('https://offline.test/?mode=arcade' if offline else 'http://localhost:3000/?mode=arcade')
        t.wait_for_selector('.turntable canvas')
        t.wait_for_function('document.querySelector(".slot img").naturalWidth>0')
        if not offline:
            t.wait_for_function('navigator.serviceWorker.controller !== null')
            t.context.set_offline(True)
            t.reload()
        t.wait_for_timeout(600)
        t.screenshot(path=f'{gettempdir()}/desktop{offline}.jpg')
        t.click('nav [data-a=Armory]')
        assert t.locator('.item').count()==294
        t.select_option('#category','Pistol')
        t.select_option('#quality','Mythic')
        t.locator('.item').first.click()
        t.click('dialog .primary')
        t.reload()
        t.wait_for_selector('h1')
        assert t.locator('h1').inner_text().lower()=='gold rush'
        t.wait_for_timeout(650)
        t.screenshot(path=f'{gettempdir()}/unlocked.jpg')
        t.click('[data-a="equip:0"]')
        t.click('.start')
        t.click('.hud button')
        t.click('dialog .primary')
        print('offline path passed',offline,flush=True)
        assert not errors,errors[:2]
        if offline:
            t.close()
            continue
        # Advance only the animation clock and follow the targets drawn by the game.
        t.evaluate('''() => {
            const cv=document.querySelector('#game canvas'),ctx=cv.getContext('2d'),draw=ctx.drawImage
            const raf=window.requestAnimationFrame
            const start=performance.now()
            window.requestAnimationFrame=fn=>raf(t=>fn(start+Math.max(0,t-start)*5))
            ctx.drawImage=function(...args){
                let m=ctx.getTransform()
                if(document.querySelector('#wave')?.textContent!=='Wave 6'){
                  cv.dispatchEvent(new PointerEvent('pointermove',{clientX:m.e,clientY:m.f}))
                  document.dispatchEvent(new KeyboardEvent('keydown',{code:'Space',bubbles:true}))
                } else document.dispatchEvent(new KeyboardEvent('keyup',{code:'Space',bubbles:true}))
                return draw.apply(this,args)
            }
        }''')
        t.wait_for_function("document.querySelector('#wave')?.textContent==='Wave 5'",timeout=30000)
        print('reached boss wave',flush=True)
        t.wait_for_selector('.rewards',timeout=25000)
        summary=t.locator('dialog').inner_text()
        print(summary,flush=True)
        assert 'Wave 6' in summary
        assert not errors,errors[:2]
    browser.close()

with sync_playwright() as p:
    browser_test(p)
