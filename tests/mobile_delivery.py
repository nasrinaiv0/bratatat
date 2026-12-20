"""Measure the hosted lobby's first script load. Run with npm start on port 3000."""
import gzip
import json
import os
import shutil
from pathlib import Path
from urllib.request import Request, urlopen
from playwright.sync_api import sync_playwright

base = os.environ.get('GAME_URL', 'http://127.0.0.1:3000').rstrip('/')
with sync_playwright() as api:
    browser = api.chromium.launch(executable_path=shutil.which('chromium'),
        args=['--enable-unsafe-swiftshader', '--use-angle=swiftshader', '--use-gl=angle'])
    page = browser.new_page(viewport={'width':844, 'height':390}, has_touch=True,
        is_mobile=True, service_workers='block')
    page.goto(base + '/')
    page.wait_for_selector('.lobby .display canvas', timeout=60000)
    scripts = page.evaluate("""performance.getEntriesByType('resource')
        .filter(e=>e.name.endsWith('.js') && e.decodedBodySize)
        .map(e=>({file:new URL(e.name).pathname, bytes:e.encodedBodySize, decoded:e.decodedBodySize}))""")
    result = dict(browser='Chromium ' + browser.version, service_workers=False,
                  scripts=scripts, encoded_bytes=sum(s['bytes'] for s in scripts),
                  decoded_bytes=sum(s['decoded'] for s in scripts))
    print(json.dumps(result, indent=2))
    browser.close()
    assert scripts
    if not os.environ.get('BASELINE'):
        assert result['encoded_bytes'] < 480000, result
        deferred = ('decoder-', 'game-', 'GLTFLoader-', 'meshopt_decoder.')
        assert all(not Path(s['file']).name.startswith(deferred) for s in scripts)
        for script in scripts:
            address = base + script['file']
            with urlopen(Request(address,headers={'Accept-Encoding':'gzip;q=0,identity'})) as res:
                assert res.headers.get('Content-Encoding') is None
                plain = res.read()
            with urlopen(Request(address,headers={'Accept-Encoding':'br, gzip'})) as res:
                assert res.headers.get('Content-Encoding') == 'gzip'
                assert res.headers.get('Vary') == 'Accept-Encoding'
                assert 'immutable' in res.headers.get('Cache-Control', '')
                assert gzip.decompress(res.read()) == plain
