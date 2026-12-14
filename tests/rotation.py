"""Exercise the lobby turntable on desktop, touch and a WebGL-disabled browser."""
from playwright.sync_api import sync_playwright
from shutil import which


with sync_playwright() as p:
    browser = p.chromium.launch(executable_path=which('chromium'))
    page = browser.new_page(viewport=dict(width=1280, height=800), has_touch=True,
                            reduced_motion='reduce')
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.goto('http://localhost:3000/?mode=arcade')
    canvas = page.locator('.turntable canvas')
    canvas.wait_for()
    assert 'Bratatat' in canvas.get_attribute('aria-label')
    page.evaluate("window.firstCanvas = document.querySelector('.turntable canvas')")
    assert canvas.evaluate("el => !!el.getContext('webgl2')")
    name = page.locator('h1').inner_text()

    def angle():
        return int(canvas.get_attribute('aria-valuenow'))

    # A complete turn must show four different views and return to the front.
    box = canvas.bounding_box()
    x, y = box['x'] + 50, box['y'] + box['height'] / 2
    page.mouse.move(x, y)
    page.mouse.down()
    views = []
    for i in range(5):
        page.mouse.move(x + i * 120, y)
        assert angle() == i * 90 % 360
        views.append(canvas.screenshot())
    page.mouse.up()
    assert len(set(views[:4])) == 4 and views[0] == views[4]
    canvas.press('ArrowLeft')
    assert angle() == 345
    canvas.press('ArrowRight')
    assert angle() == 0
    assert page.locator('h1').inner_text() == name
    page.set_viewport_size(dict(width=390, height=844))
    box = canvas.bounding_box()
    session = page.context.new_cdp_session(page)
    y = box['y'] + box['height'] / 2
    for event, points in [('touchStart', [dict(x=110, y=y)]),
                          ('touchMove', [dict(x=230, y=y)]), ('touchEnd', [])]:
        session.send('Input.dispatchTouchEvent', dict(type=event, touchPoints=points))
    turned = angle()
    assert 110 < turned < 140
    assert page.locator('h1').inner_text() == name
    page.click('.next')
    assert page.locator('h1').inner_text() != name
    page.click('nav [data-a=Armory]')
    page.click('nav [data-a=Play]')
    assert canvas.evaluate('el => el === window.firstCanvas')
    assert angle() == turned
    canvas.press('Home')
    assert angle() == 0
    # Switch through all characters on a phone, including the end of the scrollable picker.
    page.click('[data-a=roster]')
    names = [label.strip() for label in page.locator('.roster button').all_text_contents()]
    assert len(names) == 21 and names[0] == 'Bratatat' and names[-1] == 'Heavy Drone'
    assert set(names[1:]) == {
        'Volt', 'Ghost', 'Nova', 'Bulwark', 'Glitch', 'Echo', 'Pyra', 'Frost', 'Rift', 'Sol',
        'Robotic Soldier', 'Elite Android', 'Titan Guardian', 'Mini Titan', 'Colossus',
        'Recon Drone', 'Assault Drone', 'Shield Drone', 'Medic Drone', 'Heavy Drone',
    }
    for i, label in enumerate(names):
        if i:
            page.click('[data-a=roster]')
        page.click(f'[data-a="character:{i}"]')
        page.wait_for_selector('.turntable canvas[aria-busy=false]')
        assert label in canvas.get_attribute('aria-label')
        # Store names so adding a new first entry leaves existing choices intact.
        assert page.evaluate('JSON.parse(localStorage.bratatatArcade).character') == label
        canvas.press('ArrowRight')
        assert angle() == 15
    page.reload()
    canvas.wait_for()
    assert 'Heavy Drone' in canvas.get_attribute('aria-label')
    page.click('[data-a=roster]')
    page.click('[data-a="character:0"]')
    assert 'Bratatat' in canvas.get_attribute('aria-label')
    page.close()

    fallback = browser.new_page()
    fallback.on('pageerror', lambda e: errors.append(str(e)))
    fallback.add_init_script("""const original = HTMLCanvasElement.prototype.getContext
        HTMLCanvasElement.prototype.getContext = function(type, ...args) {
            return type === 'webgl2' ? null : original.call(this, type, ...args)
        }""")
    fallback.goto('http://localhost:3000/?mode=arcade')
    fallback.wait_for_selector('.hero img')
    assert not fallback.locator('.turn-hint').is_visible()
    fallback.click('.start')
    fallback.wait_for_selector('#game canvas')
    assert not errors, errors
    browser.close()
    print('360-degree rotation, touch, loadout, navigation and fallback passed')
