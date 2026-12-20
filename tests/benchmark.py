"""Instrument a real match on the locally built game. This is not a phone benchmark."""
import argparse
import json
import shutil
import statistics
from pathlib import Path
from playwright.sync_api import sync_playwright

def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--url', default='http://127.0.0.1:3000/')
    parser.add_argument('--output')
    parser.add_argument('--seconds', default=9, type=int)
    parser.add_argument('--preset')
    parser.add_argument('--field',default='palma',choices=['palma','prism','bucana'])
    parser.add_argument('--weather',default='map',help='Use a fixed map preset for repeatability, or auto for shuffled weather.')
    parser.add_argument('--gpu', action='store_true', help='Use the machine’s default renderer.')
    parser.add_argument('--size', default='844x390')
    args = parser.parse_args()
    if args.weather == 'local':
        args.weather = 'map'
    w, h = map(int, args.size.split('x'))
    flags = [] if args.gpu else ['--enable-unsafe-swiftshader', '--use-angle=swiftshader', '--use-gl=angle']
    with sync_playwright() as p:
        browser = p.chromium.launch(executable_path=shutil.which('chromium'), args=flags)
        page = browser.new_page(viewport={'width': w, 'height': h}, has_touch=True, service_workers='block')
        errors = []
        page.set_default_timeout(90000)
        page.on('console', lambda m: errors.append(m.text[:500]) if m.type=='error' else None)
        page.add_init_script('localStorage.setItem("bratatat",JSON.stringify('+json.dumps(dict(field=args.field,weather=args.weather,sound=False))+'))')
        page.on('pageerror', lambda e: errors.append(str(e)))
        page.add_init_script("""window.framesLog=[]
        window.addEventListener('benchmark', e=>window.framesLog.push(e.detail), true)""")
        url = args.url + '?benchmark=1' + ('&quality=' + args.preset if args.preset else '')
        page.goto(url)
        for a in ('modes', 'mode:6', 'start'):
            page.locator('[data-a="' + a + '"]').first.click()
        page.wait_for_function('window.framesLog.length > 3')
        page.keyboard.down('Space')
        page.keyboard.press('q')
        page.wait_for_function('window.framesLog.at(-1).time > 2400', timeout=150000)
        start = page.evaluate('window.framesLog.length')
        page.wait_for_function('n=>window.framesLog.at(-1).time > n', arg=2400 + args.seconds*1000, timeout=240000)
        page.keyboard.up('Space')
        frames = page.evaluate('window.framesLog')
        gfx = page.evaluate("""()=>{
          const gl=document.querySelector('#game .scene3d').getContext('webgl2')
          const ext=gl.getExtension('WEBGL_debug_renderer_info')
          return ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER)
        }""")
        assert not errors, errors
        f = frames[start:]
        assert max(r['units'] for r in f) >= 3 and f[-1]['shots'] > 1, f[-1]
        assert f[-1]['district']==args.field and f[-1]['weather']==args.weather
        if args.field!='bucana':assert max(r['streamed'] for r in f)>=5
        timings = [b['frame'] - a['frame'] for a,b in zip(f, f[1:])]
        def stats(values):
            return {'median':round(statistics.median(values), 2), 'p95':round(sorted(values)[int((len(values)-1)*.95)], 2), 'max':round(max(values), 2)}
        report = {
          'browser':'Chromium '+browser.version, 'renderer':gfx,
          'physical_device':False,'scene':'Titan Hunt, sustained fire and drone input',
          'district':args.field,'weather':args.weather,'layers':max(r['streamed'] for r in f),
          'conditions':list(dict.fromkeys(r['condition'] for r in f)),
          'max_enemies':max(r['units'] for r in f),
          'viewport':[w,h], 'render_start':[f[0]['width'],f[0]['height']], 'render_end':[f[-1]['width'],f[-1]['height']],
          'quality':args.preset or 'default', 'samples':len(f), 'elapsed_ms':round(sum(timings),1),
          'simulation_ms':round(f[-1]['time']-f[0]['time'],1), 'fps':round(1000/statistics.mean(timings),2),
          'frame_ms':stats(timings), **{k:stats([r[k] for r in f]) for k in ['draws','triangles','geometries','textures','units']},
          'shots':f[-1]['shots'], 'phase':f[-1]['phase']
        }
        print(json.dumps(report, indent=2))
        if args.output:
            Path(args.output).write_text(json.dumps(report, indent=2)+'\n')
        browser.close()

if __name__ == '__main__':
    main()

