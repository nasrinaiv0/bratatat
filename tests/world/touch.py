"""Use simultaneous CDP touch points, not sequential button clicks."""
import os, shutil
from pathlib import Path
from playwright.sync_api import sync_playwright

base=os.environ.get('GAME_URL','http://127.0.0.1:3000')
photos=Path('artifacts/screens')
photos.mkdir(parents=True,exist_ok=True)

def contact(t,client,selector,i):
    box=t.locator(selector).bounding_box()
    return {'id':i,'x':box['x']+box['width']*.5,'y':box['y']+box['height']*.5}

def test(t,profile,field):
    c=t.context.new_cdp_session(t)
    def send(event,*points):
        c.send('Input.dispatchTouchEvent',{'type':'touch'+event,'touchPoints':list(points)})
    def act(a):
        t.locator('[data-a="'+a+'"]').first.click()
    t.on('pageerror',lambda e:errors.append(str(e)))
    t.on('console',lambda m:errors.append(m.text[:380]) if m.type=='error' else None)
    t.set_default_timeout(120000)
    t.add_init_script("""window.addEventListener('benchmark',e=>{window.f=e.detail},true)
     localStorage.setItem('bratatat',JSON.stringify({motion:true,sound:false,density:0,profile:"""+str(profile)+""",field:'"""+field+"""'}))""")
    t.goto(base+'/?benchmark=1&quality=Ultra%20Low')
    act('modes');act('mode:8');act('start')
    t.wait_for_function('window.f?.time>95')
    left=contact(t,c,'.stick.move',1)
    right=contact(t,c,'.stick.aim',2)
    press=contact(t,c,'#shoot2' if profile==2 else '#shoot',3)
    if profile==0:
        left={'id':1,'x':156,'y':182}
    send('Start',left)
    send('Start',left,right)
    send('Start',left,right,press)
    left['y']-=32
    right['x']+=17
    send('Move',left,right,press)
    t.wait_for_function('f.z>-18.7&&f.yaw>.01&&f.shots>0')
    live=t.evaluate('[f.x,f.z,f.gait,f.yaw,f.shots,f.ammo]')
    send('End')
    t.screenshot(path=photos/f'touch-{field}.png')
    t.wait_for_function('f.gait==="idle"')
    assert live[2] in ('walk','sprint') and live[-1]<24
    t.locator('#swap').tap()
    t.wait_for_function('f.gun===5')
    t.locator('#scope').tap()
    t.wait_for_function("document.querySelector('#game').dataset.view==='scope'")
    t.locator('#scope').tap()
    t.locator('#ride').tap()
    t.wait_for_function('f.vehicle>=0')
    t.screenshot(path=photos/f'ride-{field}.png')
    t.locator('#ride').tap()
    t.wait_for_function('f.vehicle===-1')
    t.locator('#pause').tap();act('home')
    assert t.locator('.start').is_visible()
    print(field,profile,live,flush=True)
    t.close()

if __name__=='__main__':
    errors=[]
    with sync_playwright() as pw:
        b=pw.chromium.launch(executable_path=shutil.which('chromium'),args=['--enable-unsafe-swiftshader','--use-angle=swiftshader','--use-gl=angle'])
        for i,zone in enumerate(os.environ.get('DISTRICTS','palma prism').split()):
            t=b.new_page(viewport=dict(width=736,height=358),has_touch=True,service_workers='block',is_mobile=True)
            test(t,(2*i)%3,zone)
        b.close()
    assert not errors,errors
