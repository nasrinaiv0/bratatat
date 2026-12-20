"""Tidebreak UI and keyboard smoke test. Use --record DIR for deterministic QA frames.
Play one 125 ms tick per captured frame (8 fps playback). Use tide-benchmark.py for wall time.
"""
from argparse import ArgumentParser
from pathlib import Path
from shutil import which
import subprocess

from playwright.sync_api import sync_playwright

parser = ArgumentParser()
parser.add_argument('--record', type=Path)
parser.add_argument('--mission', action='store_true', help='Complete all three relays via the skimmer')
parser.add_argument('--offline', action='store_true')
parser.add_argument('--level', type=int, default=0, choices=range(6))
args = parser.parse_args()
if args.record:
    args.record.mkdir(parents=True, exist_ok=True)

# Advance the game's actual frame callback. Leave the browser clock, skinning,
# input handlers, collisions, materials and framebuffer untouched.
clock = """
localStorage.bratatatArcade = JSON.stringify({sound:false,graphics:LEVEL})
const raf = window.requestAnimationFrame.bind(window)
const cancel = window.cancelAnimationFrame.bind(window)
const callbacks = new Map()
let frame = -1, now = 0
window.requestAnimationFrame = fn => {
  if (!document.querySelector('#game.tide')) return raf(fn)
  callbacks.set(--frame, fn)
  return frame
}
window.cancelAnimationFrame = id => id < 0 ? callbacks.delete(id) : cancel(id)
window.ready = () => callbacks.size > 0
window.advance = () => {
  const current = Array.from(callbacks.values())
  callbacks.clear()
  now += 125
  for (const fn of current) fn(now)
  const q = s => document.querySelector(s)
  if (!q('.tide canvas')) {
    if (q('dialog[open]')?.textContent.includes('Signal restored')) return ['complete']
    throw new Error('Tidebreak closed before all relays were linked')
  }
  return [q('.readout b').textContent, q('.mission small span').textContent,
    q('[data-key=KeyR] span').textContent, q('.link').hidden ? '' : q('.link span').textContent]
}
"""

with sync_playwright() as api:
    browser = api.chromium.launch(executable_path=which('chromium'), args=['--enable-unsafe-swiftshader'])
    page = browser.new_page(viewport=dict(width=896, height=504))
    errors = []
    page.on('pageerror', lambda err: errors.append(str(err)))
    page.on('console', lambda msg: errors.append(msg.text[:600]) if msg.type == 'error' and '404' not in msg.text else None)
    page.add_init_script(clock.replace('LEVEL', str(args.level)))
    if args.offline:
        page.context.set_offline(True)
        page.route('https://offline.test/**',lambda route: route.fulfill(path='Bratatat.html',content_type='text/html'))
    page.goto(('https://offline.test/' if args.offline else 'http://localhost:3000/')+'?mode=tidebreak')
    page.wait_for_function('window.ready()', polling=100, timeout=60000)
    sequence = []
    def play(n, *keys):
        for k in keys:
            page.keyboard.down(k)
        for _ in range(n):
            state = page.evaluate('window.advance()')
            if args.record:
                page.screenshot(path=args.record / f'{len(sequence):04}.jpg', quality=92)
            sequence.append(state[0])
        for k in reversed(keys):
            page.keyboard.up(k)
        print(len(sequence), *state, flush=True)
        assert not errors, errors
        return state
    assert play(3)[0] == 'idle'
    condition = page.locator('.condition')
    initial = condition.get_attribute('data-weather')
    assert initial in ('Clear', 'Rain', 'Night')
    assert condition.locator('span').text_content() == 'Auto'
    page.keyboard.press('Escape')
    page.wait_for_selector('dialog[open]')
    page.locator('dialog .primary').click()
    if args.mission:
        play(1)  # Resume resets the frame timestamp before the timed walk.
        # Stay on the walkable pier, leave it between the posts, then cross
        # the lagoon on the skimmer. A final dive reaches the sunken relay.
        play(12,'w')
        play(3)
        assert play(1,'e')[1] == '1 of 3'
        play(6,'s')
        play(16,'d')
        play(4)
        play(20,'w','Shift')
        play(3)
        assert play(1,'e')[1] == '2 of 3'
        play(6,'s')
        play(6,'a')
        assert play(7)[3] == 'Ride skimmer'
        assert play(1,'e')[0] == 'mount'
        assert play(5)[0] == 'ride'
        assert play(7,'w')[0] == 'ride'
        assert play(1,'e')[0] == 'dismount'
        assert play(6)[0] == 'swim'
        assert play(28,'a','Shift')[0] == 'swim'
        submerged = play(8,'c')
        assert submerged[0] == 'dive' and submerged[3] == 'Link relay'
        assert play(1,'c','e')[0] == 'complete'
        assert 'linked all three relays' in page.locator('dialog[open]').text_content()
    else:
        assert play(4,'Control','w')[0] == 'walk'
        play(4,'w')
        play(3,'Shift','w')
        play(3)
        play(4,'Space')
        play(6)
        play(3,'c')
        play(4,'z')
        play(6)
        assert 'link' in play(1)[3].lower()
        assert play(1,'e')[1] == '1 of 3'
        page.keyboard.press('f')
        play(4)
        assert play(4, 'x', 'v')[2] != '12 / 12'
        assert play(2,'r')[2] == 'Charging'
        assert play(7)[2] == '12 / 12'
        page.keyboard.press('f')
        play(2)
        page.keyboard.press('g')
        assert not page.locator('.emotes').is_hidden()
        page.locator('[data-key=Digit5]').click()
        assert play(6)[0] == 'Taunt'
        assert play(7,'6')[0] == 'Victory'
        play(6,'w')
        play(9,'w','Shift')
        assert play(6,'w')[0] == 'swim'
        assert play(8,'c')[0] == 'dive'
        play(8)
        for name in ['Clear', 'Rain']:
            condition.click()
            assert condition.get_attribute('data-weather') == name
            assert condition.locator('span').text_content() == name
        play(10,'s','Shift')
        play(9,'s','Shift')
        play(5)
        assert set(['idle','walk','run','sprint','jump','fall','land','prone','crouch','swim','dive']).issubset(sequence)
        assert sequence[-1] == 'idle'
        condition.click()
        assert condition.get_attribute('data-weather') == 'Night'
        condition.click()
        assert condition.locator('span').text_content() == 'Auto'
        assert condition.get_attribute('data-weather') == initial
    assert not errors, errors
    browser.close()
    if args.record:
        subprocess.run(['ffmpeg','-loglevel','error','-y','-framerate','8','-i',str(args.record / '%04d.jpg'),
                        '-frames:v',str(len(sequence)),'-c:v','libx264','-pix_fmt','yuv420p',
                        '-crf','19','-movflags','+faststart',str(args.record / ('Mission.mp4' if args.mission else 'Tidebreak.mp4'))],check=True)
    print('Tidebreak passed', flush=True)
