"""Check for accumulating texture and geometry allocations between matches."""
import os,shutil,json
from pathlib import Path
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b=p.chromium.launch(executable_path=shutil.which('chromium'),args=['--enable-unsafe-swiftshader','--use-angle=swiftshader','--use-gl=angle'])
    page=b.new_page(viewport={'width':440,'height':248},service_workers='block')
    errors=[]
    page.on('console',lambda m:errors.append(m.text[:500]) if m.type=='error' else None)
    page.on('pageerror',lambda e:errors.append(str(e)))
    page.goto(os.environ.get('VITE_URL','http://127.0.0.1:5191')+'/tests/world/lighting.html?city=prism&view=corner&quality=High&weather=rain')
    page.wait_for_function('window.loaded===true',timeout=90000)
    page.evaluate('shot(456)')
    records=page.evaluate("revisit(['palma','prism','palma','prism'])")
    print(records,flush=True)
    assert not errors,errors
    assert all(row['geometries']==0 for row in records)
    assert max(row['textures'] for row in records[1:])<=records[0]['textures']
    output=Path('artifacts/visual')
    output.mkdir(parents=True,exist_ok=True)
    (output/'release.json').write_text(json.dumps(records,indent=2)+'\n')
    b.close()
