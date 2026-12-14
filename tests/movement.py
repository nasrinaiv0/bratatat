"""Verify movement in Practice with the hosted game on port 3000."""
from shutil import which
from playwright.sync_api import sync_playwright


def start_practice(browser, touch=False):
    viewport = dict(width=390, height=844) if touch else dict(width=1280, height=800)
    page = browser.new_page(viewport=viewport, has_touch=touch, is_mobile=touch,
                            reduced_motion='reduce')
    page.on('pageerror', lambda err: errors.append(str(err)))
    page.clock.install(time='2025-01-01T12:00:00Z')
    page.goto('http://localhost:3000/?mode=arcade')
    page.click('.selector')
    page.click('[data-a="mode:2"]')
    page.clock.pause_at('2025-01-01T12:01:00Z')
    page.click('.start')
    page.clock.run_for(1600)
    assert page.locator('#wave').inner_text() == 'Practice'
    return page


def view(page):
    # Read the rendered camera translation and zoom, independent of HUD content.
    return page.locator('#game .landscape').evaluate('''el => {
        const m = new DOMMatrix(el.style.transform)
        return [m.m41, m.m42, m.m11]
    }''')


def keyboard(page):
    keys = page.keyboard
    advance = page.clock.run_for
    x, ground, zoom = view(page)
    keys.down('d')
    advance(160)
    walked = view(page)[0]
    assert walked < x
    keys.down('Shift')
    advance(160)
    assert walked - view(page)[0] > x - walked
    keys.up('Shift')
    keys.up('d')
    keys.down('ArrowUp')
    advance(160)
    assert view(page)[2] > zoom

    # Pause while moving. Neither elapsed pause time nor a stale key may move us.
    keys.press('Escape')
    paused = view(page)
    advance(1000)
    assert view(page) == paused
    page.click('dialog .primary')
    advance(160)
    assert view(page) == paused
    keys.up('ArrowUp')
    keys.press('j')
    advance(320)
    assert view(page)[1] > ground
    advance(480)
    assert view(page)[1] == ground


def touch(page):
    stick = page.locator('#game .joystick').bounding_box()
    x, ground, _ = view(page)
    session = page.context.new_cdp_session(page)
    point = dict(x=stick['x'] + stick['width'] / 2, y=stick['y'] + stick['height'] / 2)
    session.send('Input.dispatchTouchEvent', dict(type='touchStart', touchPoints=[point]))
    point['x'] += stick['width'] * 0.45
    session.send('Input.dispatchTouchEvent', dict(type='touchMove', touchPoints=[point]))
    page.clock.run_for(160)
    assert view(page)[0] < x
    session.send('Input.dispatchTouchEvent', dict(type='touchEnd', touchPoints=[]))
    stopped = view(page)
    page.clock.run_for(160)
    assert view(page) == stopped
    page.get_by_role('button', name='Jump').tap()
    page.clock.run_for(320)
    assert view(page)[1] > ground
    page.clock.run_for(480)
    assert view(page) == stopped


with sync_playwright() as p:
    browser = p.chromium.launch(executable_path=which('chromium'))
    errors = []
    keyboard(start_practice(browser))
    touch(start_practice(browser, touch=True))
    assert not errors, errors
    browser.close()
    print('Keyboard, sprint, pause, touch controls and jumps passed')
