"""Exercise the real main-lobby character controls with npm start running."""
import os
from shutil import which
from playwright.sync_api import sync_playwright

base = os.environ.get('GAME_URL', 'http://127.0.0.1:3000').rstrip('/') + '/'

with sync_playwright() as api:
    browser = api.chromium.launch(executable_path=which('chromium'),
                                  args=['--enable-unsafe-swiftshader'])
    errors = []

    def phone():
        page = browser.new_page(viewport=dict(width=844, height=390), has_touch=True,
                                service_workers='block', reduced_motion='reduce')
        page.set_default_timeout(60000)
        page.on('pageerror', lambda error: errors.append(str(error)))
        return page

    p = phone()
    p.add_init_script("""
        localStorage.bratatat ??= JSON.stringify({gun:299,hero:2,coins:876,sound:false})
        localStorage.bratatatArcade ??= JSON.stringify({gun:2,coins:231,graphics:0,sound:false})
    """)

    def tap(action):
        p.locator(f'[data-a="{action}"]').tap()

    def model(name):
        canvas = p.locator('.lobby .turntable canvas[aria-busy=false]')
        canvas.wait_for()
        assert name in canvas.get_attribute('aria-label')
        return canvas

    p.goto(base)
    model('Bratatat')
    tap('prev')
    model('Heavy Drone')
    tap('next')
    model('Bratatat')
    tap('preview:1')
    model('Volt')
    tap('all-characters')
    assert p.locator('.roster button').count() == 21
    for label, count in [('Operators', 10), ('Drones', 5), ('All 21', 21), ('Robots & mechs', 5)]:
        p.locator('.character-filters').get_by_text(label, exact=True).tap()
        assert p.locator('.roster button:visible').count() == count
    p.locator('.roster').get_by_text('Titan Guardian', exact=True).tap()
    model('Titan Guardian')
    p.reload()
    model('Titan Guardian')
    assert p.evaluate('JSON.parse(localStorage.bratatat).hero') == 2
    assert p.evaluate('JSON.parse(localStorage.bratatat).gun') == 299
    tap('hero-view')
    assert p.locator('.pilot-card h1').text_content() == 'Bantay'
    tap('gun-view')
    assert p.locator('.lobby h1').text_content() == 'Gold Rush'
    tap('roster')
    tap('character:2')
    model('Ghost')
    tap('modes')
    tap('arcade')
    model('Ghost')
    tap('roster')
    tap('character:16')
    model('Recon Drone')
    tap('modes')
    tap('battlefields')
    model('Recon Drone')
    for key, expected in [('bratatat', [299, 876]), ('bratatatArcade', [2, 231])]:
        assert p.evaluate("""key => {
          const { gun, coins } = JSON.parse(localStorage[key])
          return [gun, coins]
        }""", key) == expected
    print('Main lobby, shortcuts, filters, saved choice and isolated loadouts passed', flush=True)

    p.set_viewport_size(dict(width=390, height=844))
    p.goto(base + '?mode=characters')
    p.wait_for_selector('dialog[open] .roster')
    assert p.locator('dialog').evaluate('d => d.scrollHeight <= d.clientHeight + 1')
    tap('character:1')
    canvas = model('Volt')
    # The main game rotates into landscape even if the device stays upright.
    box = canvas.bounding_box()
    x = box['x'] + box['width'] / 2
    y = box['y'] + 50
    session = p.context.new_cdp_session(p)
    for event, points in [('touchStart', [dict(x=x, y=y)]),
                          ('touchMove', [dict(x=x, y=y+120)]), ('touchEnd', [])]:
        session.send('Input.dispatchTouchEvent', dict(type=event, touchPoints=points))
    assert int(canvas.get_attribute('aria-valuenow')) == 90
    canvas.press('Home')
    canvas.press('ArrowLeft')
    assert canvas.get_attribute('aria-valuenow') == '345'
    assert p.locator('.lobby h1').text_content() == 'Volt'
    tap('play-volt')
    p.wait_for_function("document.querySelector('.tide .readout b')?.textContent === 'idle'")
    p.close()
    print('Direct roster link, rotated touch, keyboard and Volt mission launch passed', flush=True)

    p = phone()
    p.add_init_script("""
        localStorage.bratatat = JSON.stringify({xp:5000,field:'prism',sound:false})
        localStorage.bratatatArcade = JSON.stringify({character:'Frost'})
        const original = HTMLCanvasElement.prototype.getContext
        HTMLCanvasElement.prototype.getContext = function(type, ...args) {
          return type === 'webgl2' ? null : original.call(this, type, ...args)
        }
    """)
    p.goto(base)
    p.wait_for_selector('.portrait-only')
    assert p.locator('.lobby h1').text_content() == 'Frost'
    p.evaluate('document.fonts.ready')
    for width, height in [(568, 320), (568, 390), (768, 400), (816, 700),
                          (1121, 720), (1200, 675), (1280, 720), (1920, 320)]:
        p.set_viewport_size(dict(width=width, height=height))
        assert p.evaluate("""() => {
            const [rank, tools, location] = ['.profile', '.quick-tools', '.place']
              .map(s => document.querySelector(s).getBoundingClientRect())
            const prev = document.querySelector('.prev')
            const box = prev.getBoundingClientRect()
            return rank.right < tools.left && tools.right < location.left &&
              prev.contains(document.elementFromPoint(box.left + box.width/2, box.top + box.height/2))
        }"""), (width, height)
    p.set_viewport_size(dict(width=844, height=390))
    tap('roster')
    tap('character:20')
    assert p.locator('.lobby h1').text_content() == 'Heavy Drone'
    assert not p.locator('.character-stage canvas').count()
    p.close()
    assert not errors, errors
    browser.close()
    print('Legacy Arcade selection, toolbar clearance and WebGL-disabled portrait fallback passed')
