"""Verify navigation in both distributions with a late city loadout selected."""
import os
from pathlib import Path
from shutil import which
from playwright.sync_api import sync_playwright

base = os.environ.get('GAME_URL', 'http://127.0.0.1:3000')
with sync_playwright() as api:
    browser = api.chromium.launch(executable_path=which('chromium'), args=['--enable-unsafe-swiftshader'])
    for standalone in (False, True):
        page = browser.new_page(viewport={'width': 844, 'height': 390}, has_touch=True)
        errors = []
        page.on('pageerror', lambda e: errors.append(str(e)))
        page.set_default_timeout(60000)
        path = base + '/'
        if standalone:
            path += 'portable.html'
            page.route(path+'**', lambda route: route.fulfill(
                body=Path('Bratatat.html').read_bytes(), content_type='text/html'))
            page.context.set_offline(True)
        page.add_init_script("""if (!localStorage.bratatat) localStorage.bratatat =
            JSON.stringify({gun:299,owned:[0,299],sound:false})""")
        page.goto(path)

        def action(name):
            page.locator('[data-a="'+name+'"]').first.tap()

        action('modes')
        action('arcade')
        page.wait_for_selector('.turntable canvas')
        action('roster')
        action('character:1')
        assert page.evaluate('JSON.parse(localStorage.bratatatArcade).gun') == 0
        action('modes')
        action('battlefields')
        page.wait_for_selector('.lobby .display canvas')
        assert page.evaluate('JSON.parse(localStorage.bratatat).gun') == 299
        action('modes')
        action('tidebreak')
        page.wait_for_selector('#game.tide canvas')
        assert not errors, errors
        page.close()
        print('Lobby routing and loadout isolation passed', 'standalone' if standalone else 'hosted', flush=True)
    browser.close()
