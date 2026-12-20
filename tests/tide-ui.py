"""Tidebreak settings, portrait touch controls, and a High scene with a live mirror."""
from pathlib import Path
import os
from shutil import which
from tempfile import gettempdir
from playwright.sync_api import sync_playwright

base = 'http://localhost:3000/'
images = Path(os.environ.get('TIDEBREAK_FRAMES',gettempdir()))
images.mkdir(exist_ok=True,parents=True)

with sync_playwright() as api:
    browser = api.chromium.launch(executable_path=which('chromium'),args=['--enable-unsafe-swiftshader'])
    errors = []
    def make(width,height,touch):
        p = browser.new_page(viewport=dict(width=width,height=height),has_touch=touch)
        p.set_default_timeout(80000)
        p.on('pageerror', lambda e: errors.append(str(e)))
        p.on('console', lambda m: errors.append(m.text[:350]) if m.type=='error' and '404' not in m.text else None)
        return p
    p = make(390,844,True)
    p.goto(base+'?mode=arcade')
    p.click('[data-a=settings]')
    p.select_option('.graphics select','0')
    p.click('.pilot summary')
    p.fill('[data-option=fov]','62')
    p.fill('[data-option=sensitivity]','115')
    p.select_option('[data-option=bindings][data-slot="1"]','KeyV')
    p.select_option('[data-option=emotes][data-slot="0"]','Victory')
    settings = p.evaluate('JSON.parse(localStorage.bratatatArcade)')
    assert settings['bindings'][2] == 'KeyF' and settings['emotes'][5] == 'Wave'
    assert [settings['fov'], settings['sensitivity']] == [62,115]
    p.goto(base+'?mode=tidebreak')
    p.wait_for_function("document.querySelector('.tide .readout b')?.textContent==='idle'")
    assert p.locator('.condition svg').is_visible()
    assert p.locator('.condition span').text_content() == 'Auto'
    assert p.locator('.condition').evaluate('button => button.getBoundingClientRect().right <= innerWidth')
    p.keyboard.press('v')
    p.wait_for_selector('.reticle:visible')
    p.tap('[data-key=KeyF]')
    p.wait_for_selector('.reticle',state='hidden')
    p.tap('[data-key=KeyG]')
    p.tap('[data-key=Digit1]')
    p.wait_for_function("document.querySelector('.readout b').textContent==='Victory'")
    pad = p.locator('.pad').bounding_box()
    assert pad
    point = dict(x=pad['x']+pad['width']*.5,y=pad['y']+pad['height']*.14)
    session = p.context.new_cdp_session(p)
    session.send('Input.dispatchTouchEvent', dict(type='touchStart',touchPoints=[point]))
    p.wait_for_function("['run','sprint'].includes(document.querySelector('.readout b').textContent)")
    session.send('Input.dispatchTouchEvent', dict(type='touchEnd',touchPoints=[]))
    p.screenshot(path=images/'Tidebreak-phone.jpg',quality=93)
    p.tap('.mission .square')
    p.tap('dialog .secondary')
    p.wait_for_selector('.turntable canvas[aria-busy=false]')
    assert p.locator('.tide canvas').count() == 0
    print('Touch, remapping, settings persistence and exit passed',flush=True)
    p.close()
    p = make(1200,675,False)
    p.add_init_script('localStorage.bratatatArcade=JSON.stringify({graphics:2,sound:false})')
    p.goto(base+'?mode=arcade')
    p.click('[data-a=explore]')
    p.wait_for_function("document.querySelector('.tide .readout b')?.textContent==='idle'")
    p.evaluate("() => new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve(true))))")
    p.screenshot(path=images/'Tidebreak-high.jpg',quality=95)
    # Orbit from the beach to the front of the stationary character.
    p.mouse.move(300,360)
    p.mouse.down()
    p.mouse.move(906,360)
    p.mouse.up()
    p.keyboard.press('f')
    p.wait_for_selector('.reticle:visible')
    p.evaluate("() => new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve(true))))")
    p.screenshot(path=images/'Tidebreak-orbit.jpg',quality=94)
    assert not errors,errors
    print('High launch, 3D canvas and orbit passed',flush=True)
    browser.close()
