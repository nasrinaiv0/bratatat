"""Check Auto in two real Chromium clients of the local 90-second squad room."""
import os
from shutil import which
from playwright.sync_api import sync_playwright

base = os.getenv('GAME_URL', 'http://127.0.0.1:3000').rstrip('/')


def enter(browser, name, errors):
    page = browser.new_page(viewport={'width': 564, 'height': 320}, has_touch=True, service_workers='block')
    page.set_default_timeout(120000)
    page.on('pageerror', lambda error: errors.append(str(error)))
    page.on('console', lambda m: errors.append(m.text[:500]) if m.type == 'error' else None)
    page.add_init_script("""
        localStorage.bratatat = JSON.stringify({field:'prism', sound:false, name:'NAME'})
        window.skyLog = []
        addEventListener('benchmark', ({detail:s}) => {
            if (s.time > 0) skyLog.push([s.time, s.district, s.weather, s.condition, s.rain])
        }, true)
    """.replace('NAME', name))
    page.goto(base + '/?benchmark=1&quality=Ultra%20Low')
    page.locator('[data-a="friends"]').first.tap()
    return page


def forecast(page):
    page.wait_for_function('skyLog.at(-1)?.[0] >= 45500')
    samples = page.evaluate('skyLog')
    assert all(city == 'prism' and mode == 'auto' and sky for _, city, mode, sky, _ in samples)
    # The first change starts between 24s and 40s. Allow 4s for the blend.
    # Even the shortest two holds can't start a second change before 48s.
    early = {sky for t, _, _, sky, _ in samples if 2000 <= t < 23000}
    late = {(sky, rain) for t, _, _, sky, rain in samples if 44000 <= t < 48000}
    assert len(early) == len(late) == 1, (early, late)
    old = early.pop()
    new, rain = late.pop()
    assert new != old
    change = next(t for t, _, _, sky, _ in samples if t >= 2000 and sky != old)
    print(old, 'to', new, 'first frame after change', round(change), 'ms', flush=True)
    return old, new, rain


with sync_playwright() as api:
    flags = ['--enable-unsafe-swiftshader', '--use-angle=swiftshader', '--use-gl=angle']
    browser = api.chromium.launch(executable_path=which('chromium'), args=flags)
    errors = []
    host = enter(browser, 'First', errors)
    guest = enter(browser, 'Second', errors)
    host.locator('[data-a="create"]').tap()
    guest.locator('#join-code').fill(host.locator('.copy-code strong').inner_text())
    guest.locator('[data-a="join"]').tap()
    guest.locator('.teams .self').wait_for()
    host.locator('.teams').get_by_text('Second').wait_for()
    host.locator('[data-a="begin"]').tap()
    host_sky = forecast(host)
    guest_sky = forecast(guest)
    assert host_sky == guest_sky, (host_sky, guest_sky)
    assert not errors, errors[:4]
    browser.close()
    print('Two-player weather passed')
