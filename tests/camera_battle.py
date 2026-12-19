"""Camera Arena integration. Actual Node service, separate Chrome profiles.
Only GPS, orientation and the rear video input are synthetic. The empty
practice court is generated in the test, never served by the game."""
import json, math, os, shutil, subprocess
from pathlib import Path
from playwright.sync_api import sync_playwright
from camera import script, act, ended

shots = Path('artifacts')
shots.mkdir(exist_ok=True)
url = 'http://127.0.0.1:3119'
errors = []
court = """
window.tilt=90
window.pauseTracking=false
window.heading=0
window.synthetic=true
setInterval(()=>{
 if(pauseTracking)return
 const e=new Event('deviceorientation')
 Object.assign(e,{alpha:heading,beta:tilt,gamma:0})
 window.dispatchEvent(e)
},25)
function testFrame(c){
 const s=(90-tilt)*6.7
 c.save()
 c.translate(0,-s)
 const gradient=(y,h,a,b)=>{
   const g=c.createLinearGradient(0,y,0,y+h)
   g.addColorStop(0,a);g.addColorStop(1,b)
   c.fillStyle=g;c.fillRect(0,y,800,h)
 }
 function line(x,y,a,b,color,width=1){
   c.strokeStyle=color;c.lineWidth=width;c.beginPath();c.moveTo(x,y);c.lineTo(a,b);c.stroke()
 }
 gradient(0,270,'#254054','#7890a2')
 gradient(85,157,'#b4c1ce','#8997a2')
 gradient(110,91,'#e7edee','#c0d7e3')
 for(let i=0;i<=13;i++){
  const x=i*63-10
  line(x,91,x,244,'#48505b',6)
  line(x+4,91,x+4,238,'#e6ecee',1)
  line(x,85,(x-400)*1.9+400,-4,'#0b2437',8)
  line(x,85,(x-400)*1.9+400,-4,'#405765',3)
  if(i%2)line(x,70,(x-400)*1.5+400,26,'#fffae4',4)
 }
 line(0,146,800,146,'#687a86',3)
 line(0,85,800,85,'#1c2a38',9)
 line(0,89,800,89,'#586473',3)
 gradient(185,33,'#46535b','#56786c')
 gradient(210,35,'#275175','#133456')
 line(0,207,800,207,'#e4a045',5)
 gradient(245,850,'#ac8b66','#ceab87')
 for(let i=0;i<32;i++){
  const x=(i-16)*24+400
  line(x,245,(x-400)*16+400,1095,'#4d332623',2)
 }
 line(0,245,800,245,'#182731',4)
 for(const a of [-1,1])line(400+a*94,245,400+a*760,730,'#e9e2c8',4)
 for(let i=0;i<=6;i++){
   const h=265+14*i*i
   line(0,h,800,h,'#49341d30',2)
 }
 c.strokeStyle='#e9e2c8';c.lineWidth=4;c.beginPath();c.ellipse(400,395,255,77,0,0,Math.PI*2);c.stroke()
 c.restore()
}
"""
def player(b, name, gun=2, *, quality=None, density=1, origin=url):
    p=b.new_page(viewport={'width':800,'height':400},has_touch=True,service_workers='block',device_scale_factor=density)
    p.set_default_timeout(30000)
    p.on('pageerror',lambda e:errors.append(str(e)))
    p.on('console',lambda m:errors.append(m.text[:400]) if m.type=='error' else None)
    media=script[:script.index(' const img=new Image()')]+script[script.index(" const canvas=document.createElement('canvas')"):]
    media=media.replace("if(!hideCode)c.drawImage(img,300+offset,100,200,200)",'testFrame(c)')
    media=media.replace("sound:false","name:"+json.dumps(name)+",sound:false")
    media=media.replace("gun:299","gun:"+str(gun)).replace("motion:false","motion:true")
    p.add_init_script(court+media)
    p.goto(origin+'/?benchmark=1'+('&quality='+quality if quality else ''))
    act(p,'friends');act(p,'party-menu')
    return p

def align(p,distance):
    act(p,'camera:ready')
    p.wait_for_selector('.alignment')
    p.evaluate('tilt=>window.tilt=tilt',90-math.degrees(math.atan(1.5/4)))
    p.wait_for_selector('.tracked .mark:enabled')
    p.wait_for_timeout(230)
    p.locator('.mark').tap()
    p.wait_for_function('document.querySelector(".mark").textContent.startsWith("Set B")')
    p.evaluate('tilt=>window.tilt=tilt',90-math.degrees(math.atan(1.5/distance)))
    p.wait_for_timeout(240)
    if distance>4:p.screenshot(path=shots/'camera-alignment.png')
    p.locator('.mark').tap()
    p.wait_for_selector('.cam-lobby')
    p.evaluate('tilt=90')

def party(b,mode,tracked=False):
    a=player(b,'Raven')
    a.locator('#camera-mode').select_option(mode)
    if tracked:a.locator('#camera-floor').check()
    act(a,'camera:create')
    room=a.locator('.copy-code strong').inner_text()
    assert a.evaluate('!window.feed&&!watches.size')
    other=player(b,'Nova',5)
    act(other,'camera:code')
    other.locator('#camera-code').fill(room)
    act(other,'camera:join')
    a.wait_for_function('document.querySelectorAll(".cam-roster span").length===2')
    if tracked:
        align(a,5);align(other,3)
    else:
        for p in (a,other):act(p,'camera:ready')
    a.wait_for_selector('[data-a=begin]:enabled')
    act(a,'begin')
    for p in (a,other):
        p.wait_for_function('mode=>framesLog.at(-1)?.time>350&&framesLog.at(-1).camera?.mode===mode',arg=mode)
        assert p.evaluate('framesLog.at(-1).camera.cores===2&&!document.querySelector(".map").checkVisibility()')
    return a,other

def exit_match(a,other):
    a.locator('#pause').tap()
    act(a,'home')
    ended(a)
    # Duel ends for both when the first seat leaves. A cooperative team
    # can finish the encounter even after the host has left.
    if other.evaluate("framesLog.at(-1).camera.mode==='titan'"):
        other.locator('#pause').tap()
        act(other,'home')
    ended(other)
    for p in (a,other):p.close()

def duel(b):
    a,other=party(b,'duel',True)
    assert abs(a.evaluate('framesLog.at(-1).z')+4)<.28
    assert abs(other.evaluate('framesLog.at(-1).z')-4)<.28
    a.wait_for_function('framesLog.at(-1).visor===true')
    a.screenshot(path=shots/'camera-arena.png')
    a.locator('#scope').tap()
    a.wait_for_function('framesLog.at(-1).aim.zoom>1.85')
    a.screenshot(path=shots/'camera-visor.png')
    a.locator('#shoot').tap()
    a.wait_for_function('framesLog.at(-1).camera.damage>0')
    other.wait_for_function('framesLog.at(-1).camera.armor<100')
    a.screenshot(path=shots/'camera-hit.png')
    other.screenshot(path=shots/'camera-armor.png')
    value=a.evaluate('framesLog.at(-1).camera.damage')
    assert value==200-other.evaluate('framesLog.at(-1).camera.armor+framesLog.at(-1).hp')
    a.locator('#scope').tap()
    a.wait_for_function('framesLog.at(-1).aim.zoom<1.05')
    a.evaluate('window.tilt=90-Math.atan2(1.5,1.95)*180/Math.PI')
    a.wait_for_selector('#collect:visible')
    assert a.locator('#collect').inner_text()=='Collect magazine'
    assert a.evaluate('framesLog.at(-1).pads>=7')
    a.screenshot(path=shots/'camera-supplies.png')
    a.locator('#collect').tap()
    a.wait_for_function('framesLog.at(-1).camera.packs===3')
    other.wait_for_function('framesLog.at(-1).camera.items[0]>0')
    assert not a.locator('#collect').is_visible()
    assert a.evaluate('framesLog.at(-1).camera.items[0]')==other.evaluate('framesLog.at(-1).camera.items[0]')
    a.locator('.ammo').tap()
    a.wait_for_function("document.querySelector('.ammo span').textContent==='Reload'")
    a.wait_for_timeout(220)
    a.screenshot(path=shots/'camera-reload.png')
    a.wait_for_function('framesLog.at(-1).camera.packs===2')
    a.evaluate('window.tilt=90;window.pauseTracking=true')
    for p in (a,other):p.wait_for_selector('#game.lost-lock')
    last=a.evaluate('framesLog.at(-1).time')
    assert not other.locator('#shoot').is_visible()
    a.wait_for_timeout(300)
    a.evaluate('window.pauseTracking=false')
    for p in (a,other):p.wait_for_selector('#game:not(.lost-lock) #shoot')
    a.wait_for_function('n=>framesLog.at(-1).time>n+250',arg=last)
    a.evaluate('window.disconnectOnce=true')
    a.wait_for_function('opened>=2')
    a.wait_for_function('n=>framesLog.at(-1).time>n+1400',arg=last)
    a.locator('.utilities').tap();a.locator('#deploy').tap()
    a.wait_for_function("document.querySelector('.utilities span').textContent.includes('%')")
    a.locator('.utilities').tap()
    assert 'HP' in a.locator('.drone-report').inner_text()
    assert a.locator('.drone-report').evaluate('e=>e.checkVisibility({opacityProperty:true})')
    assert a.locator('#deploy small').inner_text()=='Return'
    a.screenshot(path=shots/'camera-companion.png')
    a.locator('#formation').tap()
    a.wait_for_function('framesLog.at(-1).camera.wing?.hold')
    a.wait_for_timeout(300)
    a.locator('.utilities').tap()
    assert a.locator('#formation small').inner_text()=='Follow'
    a.locator('#formation').tap()
    a.wait_for_function('framesLog.at(-1).camera.wing?.hold===false')
    a.locator('.utilities').tap();a.locator('#swap').tap()
    a.wait_for_function('framesLog.at(-1).gun===0')
    a.wait_for_timeout(530)
    a.locator('#shoot').hover()
    a.mouse.down()
    try:
        other.wait_for_function('framesLog.at(-1).hp===0')
    finally:a.mouse.up()
    a.wait_for_function("document.querySelector('.points').textContent.startsWith('100')")
    other.wait_for_function('framesLog.at(-1).hp===100&&framesLog.at(-1).camera.armor===100')
    exit_match(a,other)
    print('PASS  Two floor origins, duel, AIM, damage, shared supplies, reload, stale tracking, reconnect, drone formation, swap, elimination and respawn',flush=True)

def titan(b):
    a,other=party(b,'titan')
    for p in (a,other):
        p.wait_for_function('framesLog.at(-1).phase>0&&framesLog.at(-1).time>3500')
        assert p.locator('.boss-bar').is_visible()
    a.screenshot(path=shots/'camera-titan.png')
    a.locator('#shoot').hover()
    a.mouse.down()
    try:
        a.wait_for_function('framesLog.at(-1).camera.damage>0')
    finally:a.mouse.up()
    other.wait_for_function("!document.querySelector('.boss-bar b').textContent.includes('100%')")
    assert other.locator('.voice').is_visible()
    exit_match(a,other)
    print('PASS  Stationary cooperative Titan encounter, phase HUD, shared damage and team audio controls',flush=True)

if __name__=='__main__':
    env=dict(os.environ,PORT='3119',NODE_ENV='production',AR_ZONES=json.dumps([dict(lat=0,lon=0,radius=45)]))
    server=subprocess.Popen(['node','server.js'],env=env)
    try:
        with sync_playwright() as pw:
            b=pw.chromium.launch(executable_path=shutil.which('chromium'),args=['--disable-background-timer-throttling','--disable-renderer-backgrounding','--use-angle=swiftshader','--use-gl=angle','--enable-unsafe-swiftshader'])
            try:
                duel(b)
                titan(b)
                assert not errors,errors
            except Exception:
                print(errors,flush=True)
                for i,ctx in enumerate(b.contexts):
                    if not ctx.pages:continue
                    p=ctx.pages[0]
                    print(p.evaluate("""[document.querySelector('dialog[open]')?.innerText??document.querySelector('#game').innerText,framesLog.at(-1)]"""),flush=True)
                    p.screenshot(path=shots/f'camera-battle-error{i}.png')
                raise
            finally:b.close()
    finally:server.terminate();server.wait()
