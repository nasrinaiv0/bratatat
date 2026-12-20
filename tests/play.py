"""Exercise the single file and the installed PWA with the network disabled.
Run after npm run build with npm start listening in a second terminal.
"""
import os,shutil
from pathlib import Path
from playwright.sync_api import sync_playwright

def check(browser,single):
    errors=[]
    t=browser.new_page(viewport=dict(width=844,height=390),has_touch=True)
    t.on('pageerror',lambda e:errors.append(str(e)))
    t.on('console',lambda m:errors.append(m.text[:500]) if m.type=='error' else None)
    t.set_default_timeout(90000)
    t.add_init_script("""window.addEventListener('benchmark',e=>window.last=e.detail,true)""")
    path=os.environ.get('GAME_URL','http://127.0.0.1:3000')+'/'
    if single:
        # Managed Chromium disallows file: navigation. Fulfill only this HTML
        # document in memory and leave every subresource offline.
        path+='portable.html'
        t.route(path+'**',lambda route:route.fulfill(body=Path('Bratatat.html').read_bytes(),content_type='text/html'))
    t.context.set_offline(single)
    t.goto(path+'?benchmark=1&quality=Ultra%20Low')
    if not single:
        t.wait_for_function('navigator.serviceWorker.controller !== null')
        t.context.set_offline(True)
        t.reload()
    def act(key):
        t.locator('[data-a="'+key+'"]').first.click()
    t.wait_for_selector('.lobby .display canvas')
    act('Armory')
    act('browse')
    assert t.locator('.item').count()==301
    t.select_option('#category','Pistol')
    t.select_option('#quality','Mythic')
    t.locator('.item').first.click()
    t.locator('.arm-confirm').click()
    t.wait_for_selector('.lobby .start')
    before=t.evaluate("JSON.parse(localStorage.bratatat)")
    assert before['gun'] in before['owned'] and before['coins']<1250
    t.reload()
    t.wait_for_selector('.lobby .start')
    assert t.evaluate('JSON.parse(localStorage.bratatat)')==before
    act('equip:0')
    field='palma' if single else 'prism'
    act('locations')
    act('group:'+('davao' if single else 'bgc'))
    act('field:'+field)
    act('locations')
    act('environment')
    assert t.locator('[data-setting="weather"] button[aria-pressed=true]').get_attribute('value') == 'auto'
    assert t.locator('dialog[open]').evaluate('el => el.scrollHeight <= el.clientHeight + 1')
    t.locator('[data-setting="weather"] button[value="rain"]').click()
    t.locator('#apply-city').click()
    act('modes')
    act('mode:0')
    act('start')
    try:
        t.wait_for_function("window.last?.time>300&&last.streamed>=5&&last.units>0",timeout=210000)
    except Exception:
        print("Last frame",t.evaluate('window.last'),errors[:4],t.url,flush=True)
        t.screenshot(path='/tmp/play-error.png')
        raise
    state=t.evaluate('last')
    assert state['district']==field and state['condition']=='rain' and state['wet']>.9 and state['rain']>.9,state
    t.keyboard.down('Space')
    t.wait_for_function('last.shots>0')
    t.keyboard.up('Space')
    t.locator('#pause').tap()
    act('home')
    t.wait_for_selector('.lobby .start')
    assert t.evaluate('JSON.parse(localStorage.bratatat).owned')==before['owned']
    assert not errors,errors[:3]
    print('Passed', 'single HTML' if single else 'cached PWA',field,flush=True)
    t.close()

if __name__=='__main__':
    with sync_playwright() as pw:
        b=pw.chromium.launch(executable_path=shutil.which('chromium'),args=['--enable-unsafe-swiftshader','--use-angle=swiftshader','--use-gl=angle'])
        for single in [True,False]:check(b,single)
        b.close()
