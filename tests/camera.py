"""Real Node service, two isolated Chromium contexts, synthetic QR video and GPS.
Requires npm run build, Chromium and Python Playwright. No device permissions."""
import json, os, shutil, statistics, subprocess
from pathlib import Path
from playwright.sync_api import sync_playwright

zone = dict(lat=0, lon=0, radius=40, tags=['BR1-testVenue0000001','BR1-testVenue0000002'])
base = 'http://127.0.0.1:3106'
errors = []
# The rendered media stream exercises the actual QR worker and frame transforms.
script = """
localStorage.bratatat=JSON.stringify({sound:false,graphics:'Medium',gyro:false,motion:false,gun:299,reserve:0})
window.framesLog=[]
window.addEventListener('benchmark',e=>framesLog.push(e.detail),true)
window.hideCode=false
window.opened=0
window.WebSocket=class extends WebSocket {
 constructor(...args){
  super(...args)
  this.addEventListener('open',()=>window.opened++)
 }
 send(body){
  if(window.disconnectOnce&&JSON.parse(body).op==='input'){
   window.disconnectOnce=false
   this.close()
   return
  }
  super.send(body)
 }
}
window.offset=0
window.watches=new Map()
let count=0
navigator.geolocation.watchPosition=(ok,err)=>{
 const id=++count;watches.set(id,err)
 setTimeout(()=>window.deny?err():ok({coords:{latitude:0,longitude:0,accuracy:3},timestamp:Date.now()}),50)
 return id
}
navigator.geolocation.clearWatch=id=>watches.delete(id)
navigator.mediaDevices.getUserMedia=async()=>{
 if(window.noCamera)throw new Error('Denied')
 const img=new Image()
 img.src='data:image/png;base64,IMAGE'
 await img.decode()
 const canvas=document.createElement('canvas')
 canvas.width=800;canvas.height=400
 const c=canvas.getContext('2d')
 const track=new MediaStreamTrackGenerator({kind:'video'})
 const writer=track.writable.getWriter()
 const timer=setInterval(()=>{
  if(track.readyState==='ended'){clearInterval(timer);return}
  c.fillStyle='#697782';c.fillRect(0,0,800,400)
  if(!hideCode)c.drawImage(img,300+offset,100,200,200)
  const frame=new VideoFrame(canvas,{timestamp:Math.round(performance.now()*1000)})
  writer.write(frame).catch(()=>clearInterval(timer));frame.close()
 },60)
 window.feed=new MediaStream([track])
 return feed
}
"""
def act(p,key):
    p.locator('[data-a="'+key+'"]').first.click()

def player(browser,tag=0):
    p=browser.new_page(viewport=dict(width=800,height=400),has_touch=True,service_workers='block')
    p.on('pageerror',lambda e:errors.append(str(e)))
    p.on('console',lambda msg:errors.append(msg.text[:500]) if msg.type=='error' else None)
    p.set_default_timeout(50000)
    p.add_init_script(script.replace('IMAGE',images[tag]))
    p.goto(base+'/?benchmark=1')
    p.wait_for_selector('.start')
    return p

def party(p,action):
    act(p,'modes');act(p,'mode:5');act(p,'start')
    assert p.evaluate('watches.size===0')
    act(p,'tag-duel');act(p,'party:'+action)

def ended(p):
    p.wait_for_function("window.feed&&watches.size===0&&feed.getVideoTracks()[0].readyState==='ended'")

def run(b):
    a=player(b)
    a.evaluate('window.noCamera=true')
    party(a,'create')
    a.wait_for_selector('dialog [data-a=home]')
    assert a.evaluate('watches.size===0')
    act(a,'home')
    a.evaluate('window.noCamera=false;window.deny=true')
    party(a,'create');ended(a);act(a,'home')
    a.evaluate('window.deny=false')
    act(a,'modes');act(a,'mode:4');act(a,'start')
    a.wait_for_function("framesLog.at(-1)?.time>120")
    assert not a.locator('.stick.move').is_visible()
    a.screenshot(path='artifacts/camera-solo.png')
    a.locator('#scope').tap()
    a.wait_for_function("document.querySelector('#game').dataset.view==='scope'")
    a.screenshot(path='artifacts/camera-aim.png')
    a.locator('#scope').tap()
    a.locator('.utilities').tap();a.locator('#deploy').tap()
    a.locator('#shoot').tap()
    a.wait_for_function('framesLog.at(-1)?.shots>0')
    a.locator('#pause').tap();act(a,'home');ended(a)
    print('Camera and location denial, solo AIM/FIRE, drone, teardown passed',flush=True)
    a.close();a=player(b)
    party(a,'quick')
    a.wait_for_selector('dialog .radar')
    rival=player(b,1)
    party(rival,'quick')
    for p in [a,rival]:
        p.wait_for_function("framesLog.at(-1)?.time>150")
    a.evaluate('window.hideCode=true')
    for p in [a,rival]:p.wait_for_selector('#game.lost-lock')
    a.evaluate('window.hideCode=false;window.offset=-120')
    a.wait_for_selector('#game:not(.lost-lock) #shoot')
    a.wait_for_timeout(550)
    a.locator('#shoot').tap()
    a.wait_for_function('framesLog.at(-1).shots===1')
    a.wait_for_timeout(650)
    assert '100 AP' in rival.locator('.health span').inner_text()
    a.evaluate('window.disconnectOnce=true')
    a.wait_for_function('opened>=2')
    a.wait_for_selector('#game:not(.lost-lock) #shoot')
    assert a.evaluate('framesLog.at(-1).shots===1')
    a.evaluate('window.offset=0')
    a.wait_for_timeout(900)
    a.locator('#shoot').tap()
    rival.wait_for_function("!document.querySelector('.health span').textContent.includes('100 AP')")
    a.screenshot(path='artifacts/camera-party.png')
    count=a.evaluate('framesLog.length')
    a.wait_for_timeout(5000)
    frames=a.evaluate('n=>framesLog.slice(n)',count)
    intervals=[b['frame']-a['frame'] for a,b in zip(frames,frames[1:])]
    assert len(intervals)>=5
    report=dict(client='Chromium '+b.version,renderer='SwiftShader',physical_device=False,
                scene='Two contexts, paired synthetic QR streams, one client sampled',viewport=[800,400],
                preset='Medium, adaptive, reduced motion',frames=len(frames),fps=round(1000/statistics.mean(intervals),2),
                median_ms=statistics.median(intervals),p95_ms=sorted(intervals)[int(.95*(len(intervals)-1))],
                render_size=[frames[-1]['width'],frames[-1]['height']])
    Path('artifacts/camera-benchmark.json').write_text(json.dumps(report,indent=2)+'\n')
    print(report,flush=True)
    a.evaluate('watches.values().next().value()')
    ended(a);ended(rival)
    print('Two-player venue matching, tracking suspension/recovery, off-tag miss, disconnect/reconnect, damage and revocation passed',flush=True)
    assert not errors,errors

if __name__=='__main__':
    env=dict(os.environ,PORT='3106',AR_ZONES=json.dumps([zone]),NODE_ENV='production')
    Path('artifacts').mkdir(exist_ok=True)
    images=[subprocess.check_output(['node','--input-type=module','-e',
        "import QRCode from 'qrcode';console.log((await QRCode.toBuffer('"+tag+"',{width:400})).toString('base64'))"]).decode().strip() for tag in zone['tags']]
    service=subprocess.Popen(['node','server.js'],env=env)
    try:
        with sync_playwright() as pw:
            b=pw.chromium.launch(executable_path=shutil.which('chromium'),args=['--disable-background-timer-throttling','--disable-renderer-backgrounding','--enable-unsafe-swiftshader','--use-angle=swiftshader','--use-gl=angle'])
            try:run(b)
            except Exception:
                print(errors,flush=True)
                for i,c in enumerate(b.contexts):
                    p=c.pages[0]
                    print(p.locator('dialog').inner_text() if p.locator('dialog').is_visible() else p.locator('#game').inner_text(),flush=True)
                    print(p.evaluate("""[document.hidden, watches.size, window.feed?.active,Array.from(document.querySelectorAll("video"),v=>[v.paused,v.currentTime,v.videoWidth,!!v.srcObject])]"""),flush=True)
                    p.screenshot(path=f'artifacts/error-{i}.png')
                raise
            finally:b.close()
    finally:
        service.terminate();service.wait()
