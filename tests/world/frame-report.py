"""Test the player-visible performance report through the real settings menu."""
import os
from pathlib import Path
import shutil
from playwright.sync_api import sync_playwright

with sync_playwright() as api:
    browser = api.chromium.launch(executable_path=shutil.which('chromium'),
        args=['--enable-unsafe-swiftshader', '--use-angle=swiftshader', '--use-gl=angle'])
    page = browser.new_page(viewport={'width':844,'height':390}, is_mobile=True, has_touch=True,
                            service_workers='block')
    page.set_default_timeout(90000)
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.add_init_script("localStorage.bratatat=JSON.stringify({field:'bucana',sound:false})")
    page.goto(os.environ.get('GAME_URL','http://127.0.0.1:3000')+'/')

    def action(key):
        page.locator('[data-a="'+key+'"]').first.tap()

    def graphics():
        action('settings')
        action('graphics')

    graphics()
    toggle = page.locator('[data-pref="showFps"]')
    report = page.locator('.frame-report')
    assert toggle.get_attribute('aria-pressed') == 'false' and report.count() == 0
    toggle.tap()
    page.locator('button[data-value="Low"]').tap()
    action('close')
    for key in ('modes','mode:2','start'):
        action(key)
    page.wait_for_function("document.querySelector('.performance')?.textContent.includes(' FPS')")
    page.tap('#pause')
    action('endPractice')
    action('home')
    graphics()
    report.wait_for()
    content = report.inner_text()
    assert '95th percentile' in content and ' FPS' in content and '×' in content
    out = Path('artifacts/mobile')
    out.mkdir(exist_ok=True,parents=True)
    page.screenshot(path=out/'graphics.png')
    toggle.tap()
    assert report.count() == 0 and not errors, errors
    print('Opt-in counter, last match timing and clear passed')
    browser.close()
