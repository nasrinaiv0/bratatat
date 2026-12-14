"""Measure natural Chromium animation-frame spacing and the actual render workload."""
import argparse
import json
from pathlib import Path
from shutil import which
from statistics import median
from playwright.sync_api import sync_playwright


def measure(browser, level):
    errors = []
    page = browser.new_page(viewport=dict(width=768, height=432))
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.on('console', lambda e: errors.append(e.text[:500]) if e.type == 'error' and '404' not in e.text else None)
    page.add_init_script(f'localStorage.bratatatArcade=JSON.stringify({{sound:false,graphics:{level}}})')
    page.goto('http://localhost:3000/?mode=tidebreak')
    page.wait_for_function("document.querySelector('.tide canvas')?.dataset.draws", timeout=180000)
    values = page.evaluate("""async () => {
        const canvas = document.querySelector('.tide canvas')
        const gl = canvas.getContext('webgl2')
        const ext = gl.getExtension('WEBGL_debug_renderer_info')
        const renderer = ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER)
        const times = [], sizes = new Set()
        for (let i=0; i<=36; i++) {
          times.push(await new Promise(requestAnimationFrame))
          sizes.add(canvas.width+'x'+canvas.height)
        }
        return {renderer, sizes:Array.from(sizes), draws:+canvas.dataset.draws,
          triangles:+canvas.dataset.triangles, times, glError:gl.getError()}
    }""")
    assert not errors and not values.pop('glError'), errors
    times = values.pop('times')
    intervals = sorted(b-a for a,b in zip(times,times[1:]))
    values.update(preset=level, browser=browser.version, viewport='768x432', intervals=len(intervals),
                  fps=round(len(intervals)*1000/sum(intervals),2), median_ms=round(median(intervals),1),
                  p95_ms=round(intervals[int(.95*len(intervals))],1))
    page.close()
    return values


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--levels', nargs='+', type=int, choices=range(6), default=[0,1])
    parser.add_argument('--output', type=Path)
    args = parser.parse_args()
    with sync_playwright() as api:
        browser = api.chromium.launch(executable_path=which('chromium'))
        results = []
        for preset in args.levels:
            results.append(measure(browser, preset))
            print(json.dumps(results[-1]), flush=True)
            if args.output:
                args.output.write_text(json.dumps(results, indent=2)+'\n')
        browser.close()
