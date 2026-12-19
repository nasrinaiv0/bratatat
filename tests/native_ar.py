"""Headless WebGL readback and a simulated native sensor bridge, no camera or network."""
import shutil
import subprocess
from playwright.sync_api import sync_playwright

bundle = subprocess.check_output(['node', '--input-type=module', '-e', """
import {build} from 'vite'
const out=await build({configFile:false,logLevel:'error',build:{
  write:false,lib:{entry:'tests/world/native-ar.js',name:'probe',formats:['iife']}}})
process.stdout.write((Array.isArray(out)?out[0]:out).output[0].code)
"""], text=True)
errors = []
with sync_playwright() as playwright:
    browser = playwright.chromium.launch(executable_path=shutil.which('chromium'), args=[
        '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'])
    page = browser.new_page()
    page.on('console', lambda m: errors.append(m.text) if m.type == 'error' else None)
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.add_script_tag(content=bundle)
    print(page.evaluate('probe.lifecycle()'))
    print(page.evaluate('probe.locations()'))
    print(page.evaluate('probe.occlusion()'))
    browser.close()
assert not errors, errors
