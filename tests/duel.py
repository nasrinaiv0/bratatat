from tempfile import gettempdir
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
 b=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
 pages=[]
 for i in range(2):
  t=b.new_page(viewport=dict(width=1000,height=680))
  t.on('pageerror',lambda e:print('error',e,flush=True))
  t.goto('http://localhost:3000/?mode=arcade')
  t.click('.selector')
  t.click('[data-a="mode:1"]')
  t.click('.start')
  pages.append(t)
 t=pages[0]
 t.wait_for_selector('#game canvas',timeout=9000)
 t.evaluate('''() => {let ctx=document.querySelector('#game canvas').getContext('2d'), old=ctx.drawImage
 ctx.drawImage=function(...args){let m=ctx.getTransform(); window.aim=[m.e,m.f]; return old.apply(this,args)}}''')
 t.wait_for_function('window.aim')
 for i in range(4):
  x,y=t.evaluate('window.aim')
  t.mouse.click(x,y)
  t.wait_for_timeout(850)
 print([page.locator('.hud').inner_text() for page in pages],flush=True)
 t.screenshot(path=f'{gettempdir()}/duel.jpg')
 for page in pages:
  page.wait_for_selector('.rewards',timeout=52000)
  print(page.locator('dialog').inner_text(),flush=True)
 assert 'VICTORY' in pages[0].locator('dialog').inner_text()
 assert 'DEFEAT' in pages[1].locator('dialog').inner_text()
 assert [page.evaluate('JSON.parse(localStorage.bratatatArcade).rating') for page in pages]==[1020,980]
