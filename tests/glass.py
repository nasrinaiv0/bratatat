"""Check flat, borderless controls on desktop and touch screens."""
from playwright.sync_api import sync_playwright
from shutil import which


def verify(page):
    buttons = page.locator("button:visible")
    assert buttons.count()
    outlined = buttons.evaluate_all("""els => els.filter(el =>
      ['Top','Bottom','Left','Right'].some(side =>
        parseFloat(getComputedStyle(el)['border' + side + 'Width']) !== 0
      )).map(el => el.outerHTML.slice(0,100))""")
    assert not outlined, outlined
    controls = page.locator(
        "button, nav, .coin, .hud > *, .tip, .joystick, .joystick i, "
        ".mission > *, .bearing, .guide, .pad, .pad i, .readout, .vitals"
    )
    gradients = controls.evaluate_all("""els => els.filter(el =>
      [null, '::before', '::after'].some(pseudo =>
        getComputedStyle(el, pseudo).backgroundImage.includes('gradient(')
      )).map(el => el.outerHTML.slice(0,100))""")
    assert not gradients, gradients


with sync_playwright() as p:
    browser = p.chromium.launch(executable_path=which("chromium"), args=['--enable-unsafe-swiftshader'])
    for width, height in [(390, 844), (1440, 900)]:
        page = browser.new_page(viewport={"width": width, "height": height}, has_touch=width == 390)
        page.add_init_script('localStorage.bratatatArcade=JSON.stringify({graphics:0,sound:false})')
        page.goto("http://localhost:3000/")
        page.wait_for_selector(".character-stage canvas")
        verify(page)
        page.click("[data-a=roster]")
        verify(page)
        page.goto("http://localhost:3000/?mode=arcade")
        page.wait_for_selector(".start")
        verify(page)
        for view in ["Armory", "Ranks", "Play"]:
            page.click(f'nav [data-a="{view}"]')
            verify(page)
        for button in ["[data-a=settings]", ".selector", ".place", "[data-a=roster]"]:
            page.click(button)
            verify(page)
            page.click("dialog .close")
        page.click(".start")
        page.wait_for_selector(".ammo")
        verify(page)
        page.click(".hud button")
        verify(page)
        page.goto("http://localhost:3000/?mode=tidebreak")
        page.wait_for_selector(".tide .bearing", timeout=60000)
        verify(page)
        page.click(".pulse-tools [data-key=KeyG]")
        page.wait_for_selector(".emotes button")
        verify(page)
        page.close()
        print(f"{width}x{height} controls passed")
    browser.close()
