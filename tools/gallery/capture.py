"""Capture the game's 3D turntable and build the optional offline gallery."""
import base64
import json
from pathlib import Path
from shutil import copyfile, which
import subprocess
from tempfile import TemporaryDirectory
from urllib.parse import urlparse

from playwright.sync_api import sync_playwright

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
OUT = ROOT / 'dist'


def route_asset(route):
    path = urlparse(route.request.url).path.lstrip('/')
    if not path:
        return route.fulfill(path=HERE / 'render.html')
    for folder in (ROOT, ROOT / 'public'):
        file = (folder / path).resolve()
        if folder in file.parents and file.is_file():
            return route.fulfill(path=file)
    route.abort()


def capture(browser, work):
    page = browser.new_page(viewport={'width': 760, 'height': 808})
    errors = []
    page.on('pageerror', lambda err: errors.append(str(err)))
    page.on('console', lambda msg: errors.append(msg.text) if msg.type == 'error' else None)
    page.route('http://models.local/**', route_asset)
    page.goto('http://models.local/')
    page.wait_for_function('!!window.shot')
    roster = page.evaluate('window.catalog.roster')
    frames = []
    # The additional three angles are also the fallback on machines
    # whose browsers cannot create a WebGL 2 canvas.
    for i, angle in [(i, 0) for i in range(len(roster))] + [(0, -45), (0, 180), (0, 90)]:
        frame = page.evaluate('([i,a]) => shot(i,a)', [i, angle])
        assert not errors, errors
        assert frame['name'] == roster[i]
        assert 0 < frame['x0'] < frame['x1'] < frame['w'] - 1
        assert 0 < frame['y0'] < frame['y1'] < frame['h'] - 1
        data = frame.pop('png').split(',')[1]
        frame['file'] = f'model-{i}-{angle}.png'
        (work / frame['file']).write_bytes(base64.b64decode(data))
        frames.append(frame)
        print(frame['name'], angle, flush=True)
    page.close()
    (work / 'frames.json').write_text(json.dumps(frames))
    return frames


def contact_sheet(browser, work, frames):
    sheet = (HERE / 'sheet.html').read_text().replace('FRAMEDATA', json.dumps(frames))
    (work / 'index.html').write_text(sheet)
    fonts = ROOT / 'node_modules' / '@fontsource' / 'exo-2' / 'files'
    copyfile(fonts / 'exo-2-latin-900-italic.woff2', work / 'heading.woff2')
    copyfile(fonts / 'exo-2-latin-800-normal.woff2', work / 'name.woff2')
    page = browser.new_page(viewport={'width': 1380, 'height': 1200}, device_scale_factor=2)
    page.route('http://sheet.test/**',
               lambda r: r.fulfill(path=work / Path(urlparse(r.request.url).path).name))
    page.goto('http://sheet.test/index.html')
    page.evaluate('document.fonts.ready')
    page.evaluate("Promise.all(Array.from(document.images, img => img.decode()))")
    assert page.locator('figure').count() == len(frames)
    assert not page.evaluate("Array.from(document.querySelectorAll('figcaption')).some(el => el.offsetHeight>34)")
    page.screenshot(path=OUT / 'Bratatat-Roster.png', full_page=True)
    page.screenshot(path=OUT / 'Bratatat-Roster.jpg', full_page=True, scale='css', quality=91)
    page.close()


if __name__ == '__main__':
    OUT.mkdir(exist_ok=True)
    with TemporaryDirectory() as tmp, sync_playwright() as api:
        browser = api.chromium.launch(executable_path=which('chromium'), args=['--enable-unsafe-swiftshader'])
        folder = Path(tmp)
        contact_sheet(browser, folder, capture(browser, folder))
        browser.close()
        subprocess.run(['node', str(HERE / 'bundle.mjs'), tmp], cwd=ROOT, check=True)
