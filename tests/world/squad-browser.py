"""Use a touch viewport to create and start a full-size squad with CPU fill."""
import os,shutil
from pathlib import Path
from playwright.sync_api import sync_playwright
folder=Path('artifacts/screens')
folder.mkdir(parents=True,exist_ok=True)
errors=[]
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path=shutil.which('chromium'),args=['--enable-unsafe-swiftshader','--use-angle=swiftshader','--use-gl=angle'])
    t=b.new_page(viewport=dict(width=844,height=390),has_touch=True,is_mobile=True,service_workers='block')
    t.set_default_timeout(125000)
    t.on('pageerror',lambda e:errors.append(str(e)))
    t.on('console',lambda m:errors.append(m.text[:500]) if m.type=='error' else None)
    t.add_init_script("""window.addEventListener('benchmark',e=>window.stats=e.detail,true)
     localStorage.setItem('bratatat',JSON.stringify({motion:true,sound:false,field:'prism'}))""")
    t.goto(os.getenv('GAME_URL','http://127.0.0.1:3000')+'/?benchmark=1&quality=Ultra%20Low')
    for action in ['friends','large-room']:
        t.locator('[data-a="'+action+'"]').first.tap()
    t.wait_for_selector('.large-squad')
    assert t.locator('.large-squad .pilot').count()==20
    t.screenshot(path=folder/'lobby-10v10.png')
    t.locator('[data-a="begin"]').tap()
    t.wait_for_function('window.stats?.time>1000 && stats.streamed>=5')
    t.screenshot(path=folder/'battle-10v10.png')
    assert not errors,errors[:3]
    assert t.evaluate('stats.district')=='prism'
    assert t.evaluate("stats.weather === 'auto' && !!stats.condition")
    print('10v10 room, CPU fill, urban spawn and WebGL passed',flush=True)
    b.close()
