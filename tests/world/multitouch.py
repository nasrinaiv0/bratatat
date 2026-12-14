"""Use independent contacts in Practice. MOVE stays down across repeated taps."""
import os
from pathlib import Path
import shutil
from playwright.sync_api import sync_playwright

url = os.environ.get('GAME_URL', 'http://127.0.0.1:3000')


def exercise(browser, portrait):
    width, height = (390, 844) if portrait else (844, 390)
    page = browser.new_page(viewport=dict(width=width, height=height), has_touch=True,
                            is_mobile=True, service_workers='block')
    page.set_default_timeout(90000)
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.add_init_script("""window.gaits = new Set()
        window.addEventListener('benchmark', e => {
          window.f = e.detail
          gaits.add(f.gait)
          if (document.querySelector('.ammo span')?.textContent==='Reload') window.reloading = true
        },true)
        localStorage.bratatat = JSON.stringify({sound:false, density:0, field:'palma',
          profile:PROFILE, profiles:{2:{left:true}}})""".replace('PROFILE', '2' if portrait else '0'))
    page.goto(url+'/?benchmark=1&quality=Ultra%20Low')
    for name in ('modes', 'mode:2', 'start'):
        page.locator('[data-a="'+name+'"]').first.click()
    page.wait_for_function('window.f?.time > 100')
    photos = Path('artifacts/screens')
    photos.mkdir(parents=True, exist_ok=True)
    page.screenshot(path=photos/f'practice-{width}.png')
    client = page.context.new_cdp_session(page)
    fingers = {}

    def send(event, points):
        client.send('Input.dispatchTouchEvent', {'type':'touch'+event, 'touchPoints':list(points)})

    def down(selector, index):
        rect = page.locator(selector).bounding_box()
        assert rect, selector
        fingers[index] = dict(x=rect['x']+rect['width']/2, y=rect['y']+rect['height']/2, id=index)
        send('Start', fingers.values())

    def up(index):
        send('End', [fingers.pop(index)])

    def tap(selector):
        print('Touch',selector,flush=True)
        down(selector, 4)
        up(4)
        if selector != '#pause':
            assert page.locator('.stick.move.active').count() == 1, selector

    def pressed(selector):
        return page.locator(selector).get_attribute('aria-pressed') == 'true'

    def check(condition):
        try:
            page.wait_for_function(condition, timeout=15000)
        except Exception:
            print(condition, page.evaluate('[f.gait, f.gun, f.shots, f.ammo, f.vehicle, f.aim]'), errors)
            raise

    down('.stick.move', 1)
    fingers[1]['x' if portrait else 'y'] += 16 if portrait else -16
    send('Move', fingers.values())
    check("f.gait==='walk'")
    tap('#ride')
    check('f.vehicle>=0')
    tap('#ride')
    check('f.vehicle===-1')
    check("f.gait==='walk'")
    start = page.evaluate('f.z')
    down('.stick.aim', 2)
    fingers[2]['y' if portrait else 'x'] += 16
    send('Move', fingers.values())
    down('#shoot2' if portrait else '#shoot', 3)
    check(f'f.z>{start} && f.shots>0 && f.yaw>0.01')
    shots = page.evaluate('f.shots')
    page.screenshot(path=photos/f'move-fire-{width}.png')
    tap('#scope')
    assert pressed('#scope'), 'scope while walking, aiming and firing'
    tap('#zoom')
    assert page.locator('#zoom small').text_content() == '3×'
    laser = pressed('#laser')
    tap('#laser')
    assert pressed('#laser') != laser
    check(f'f.shots>{shots} && f.aim.scope')
    up(2)
    check('f.aim.scope')
    yaw = page.evaluate('f.yaw')
    fingers[3]['y' if portrait else 'x'] -= 37
    send('Move', fingers.values())
    check(f'Math.abs(f.yaw - ({yaw})) > 0.02')
    up(3)
    tap('#scope')
    assert not pressed('#scope')
    tap('.ammo')
    check('window.reloading')
    tap('#crouch')
    check("f.gait==='crouch'")
    tap('#crouch')
    check("f.gait==='walk'")
    tap('#jump')
    check("gaits.has('jump')")
    tap('#sprint')
    check("f.gait==='sprint'")
    tap('#sprint')
    tap('#view')
    check("document.querySelector('#game').dataset.view==='third'")
    tap('#view')
    tap('#swap')
    check('f.gun===5')
    tap('#deploy')
    check("document.querySelector('#deploy').getAttribute('aria-pressed')==='true'")
    tap('#skill')
    check("document.querySelector('#skill').getAttribute('aria-pressed')==='true'")
    up(1)
    check("f.gait==='idle'")
    # Primary touch emits a compatibility click on some browsers.
    page.locator('#scope').tap()
    assert pressed('#scope')
    page.locator('#scope').press('Enter')
    assert not pressed('#scope')
    down('.stick.move', 1)
    down('#shoot', 3)
    send('Cancel', [])
    fingers.clear()
    assert page.locator('.stick.active, #shoot.held').count() == 0
    down('.stick.move', 1)
    tap('#flight')
    check("document.querySelector('#game').classList.contains('flying')")
    tap('#pause')
    page.wait_for_selector('dialog[open]')
    assert page.locator('.stick.active').count() == 0
    up(1)
    assert not errors, errors
    page.close()
    print('Multitouch passed', width, height, flush=True)


if __name__ == '__main__':
    with sync_playwright() as api:
        browser = api.chromium.launch(executable_path=shutil.which('chromium'),
            args=['--enable-unsafe-swiftshader','--use-angle=swiftshader','--use-gl=angle'])
        exercise(browser, False)
        exercise(browser, True)
        browser.close()
