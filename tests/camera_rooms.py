"""Exercise the actual host QR, room scanner, consent and public queue with
isolated Chromium contexts. Uses only loopback, synthetic GPS and video."""
import base64, json, os, shutil, subprocess
from pathlib import Path
from playwright.sync_api import sync_playwright
from camera import script, act, ended

url='http://127.0.0.1:3117'
shots=Path('artifacts')
shots.mkdir(exist_ok=True)
errors=[]
def player(b,name,qr='',invite=''):
    page=b.new_page(viewport={'width':800,'height':400},has_touch=True,service_workers='block')
    page.on('pageerror',lambda e:errors.append(str(e)))
    page.on('console',lambda m:errors.append(m.text[:320]) if m.type=='error' else None)
    page.set_default_timeout(25000)
    page.add_init_script(script.replace('IMAGE',qr or blank).replace('sound:false','name:'+json.dumps(name)+',sound:false'))
    page.goto(url+('/#camera='+invite if invite else '/?benchmark=1'))
    if not invite:
        act(page,'friends');act(page,'party-menu')
    assert page.evaluate('!window.feed && watches.size===0')
    return page

def private(b):
    host=player(b,'Raven')
    host.screenshot(path=shots/'camera-menu.png')
    act(host,'camera:create')
    host.wait_for_selector('.cam-invite canvas')
    assert host.evaluate('!window.feed && watches.size===0')
    assert host.locator('.cam-invite canvas').bounding_box()['width']<=215
    assert host.locator('dialog').evaluate('d=>d.scrollHeight<=d.clientHeight')
    host.screenshot(path=shots/'camera-private.png')
    # Use the actual rendered canvas as guest camera input, no mocked decoder.
    code=host.locator('.copy-code strong').inner_text()
    qr=base64.b64encode(host.locator('.cam-invite canvas').screenshot()).decode()
    guest=player(b,'Indigo',qr)
    act(guest,'camera:scan')
    guest.wait_for_selector('#camera-code')
    ended(guest)
    assert guest.locator('#camera-code').input_value()==code
    assert host.locator('.cam-roster span').count()==1
    act(guest,'camera:join')
    guest.wait_for_selector('.cam-lobby')
    guest.evaluate('window.hideCode=true')
    manual=player(b,'Sol')
    act(manual,'camera:code')
    manual.locator('#camera-code').fill(code.lower())
    act(manual,'camera:join')
    manual.wait_for_selector('.cam-lobby')
    assert manual.evaluate('!window.feed && !watches.size')
    act(manual,'close')
    host.wait_for_function("document.querySelectorAll('.cam-roster span').length===2")
    manual.close()
    third=player(b,'Zephyr',invite=code)
    assert third.locator('#camera-code').input_value()==code
    act(third,'camera:join')
    host.wait_for_function("document.querySelectorAll('.cam-roster span').length===3")
    act(host,'camera:ready')
    host.wait_for_selector('[data-a=begin]:disabled')
    for p in (guest,third):act(p,'camera:ready')
    host.wait_for_selector('[data-a=begin]:enabled')
    host.set_viewport_size(dict(width=640,height=320))
    assert host.locator('dialog').evaluate('d=>d.scrollHeight<=d.clientHeight')
    host.set_viewport_size(dict(width=800,height=400))
    host.screenshot(path=shots/'camera-ready.png')
    act(host,'begin')
    for p in (host,guest):
        p.wait_for_function("framesLog.at(-1)?.time>150")
    third.wait_for_selector('#game.camera-play:not(.lost-lock) #shoot')
    host.screenshot(path=shots/'camera-group.png')
    assert host.locator('#game .stick.move').is_visible() is False
    host.locator('#shoot').tap()
    host.wait_for_function('framesLog.at(-1)?.shots>0')
    third.locator('#pause').tap();act(third,'home');ended(third)
    clock=host.evaluate('framesLog.at(-1).time')
    host.wait_for_function('time=>framesLog.at(-1).time>time+500',arg=clock)
    guest.evaluate('watches.values().next().value()')
    ended(guest);ended(host)
    for p in (guest,third,host):p.close()
    print('Host QR, in-app scan, manual code, deep link, 3-player ready/start, firing, leave and revocation passed',flush=True)

def public(b):
    a=player(b,'Mango')
    act(a,'camera:public')
    assert a.evaluate('!window.feed && !watches.size')
    act(a,'camera:quick')
    a.wait_for_selector('.cam-signal')
    assert not a.locator('.cam-invite').count()
    other=player(b,'Nova')
    act(other,'camera:public');act(other,'camera:quick')
    a.wait_for_function("document.querySelectorAll('.cam-roster .is-ready').length===2")
    a.screenshot(path=shots/'camera-public.png')
    for p in (a,other):p.wait_for_function("framesLog.at(-1)?.time>150")
    a.evaluate('window.disconnectOnce=true')
    a.wait_for_function('opened>=2')
    a.wait_for_selector('#game.camera-play:not(.lost-lock) #shoot')
    a.locator('#pause').tap();act(a,'home')
    ended(a);ended(other)
    print('Public venue match, auto-start, disconnect/reconnect and teardown passed',flush=True)
    for p in (a,other):p.close()

def cancel(b):
    p=player(b,'Sol')
    act(p,'camera:scan')
    p.wait_for_function('window.feed?.active')
    act(p,'camera:code')
    ended(p)
    p.locator('#camera-code').fill('123')
    act(p,'camera:join')
    assert p.locator('#camera-code').is_visible()
    act(p,'party-menu')
    p.evaluate('window.deny=true;window.feed=null')
    act(p,'camera:public');act(p,'camera:quick');ended(p)
    assert not p.locator('.cam-lobby').count()
    p.close()
    print('Canceled scan, invalid short code and location denial passed',flush=True)

if __name__=='__main__':
    env=dict(os.environ,PORT='3117',NODE_ENV='production',AR_ZONES=json.dumps([dict(lat=0,lon=0,radius=45)]))
    blank=subprocess.check_output(['node','--input-type=module','-e',
      "import sharp from 'sharp';console.log((await sharp({create:{width:100,height:100,channels:3,background:'#697782'}}).png().toBuffer()).toString('base64'))"]).decode().strip()
    server=subprocess.Popen(['node','server.js'],env=env)
    try:
        with sync_playwright() as pw:
            b=pw.chromium.launch(executable_path=shutil.which('chromium'),args=['--disable-background-timer-throttling','--disable-renderer-backgrounding','--use-angle=swiftshader','--use-gl=angle','--enable-unsafe-swiftshader'])
            try:
                private(b);public(b);cancel(b)
                assert not errors,errors
            except Exception:
                print(errors,flush=True)
                for n,c in enumerate(b.contexts):
                    if not c.pages:continue
                    p=c.pages[0]
                    print(p.locator('dialog' if p.locator('dialog').is_visible() else '#game').inner_text(),flush=True)
                    p.screenshot(path=shots/f'camera-rooms-error{n}.png')
                raise
            finally:b.close()
    finally:server.terminate();server.wait()
