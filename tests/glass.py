"""Check borderless controls in each view and at two viewport sizes."""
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


with sync_playwright() as p:
    browser = p.chromium.launch(executable_path=which("chromium"))
    for width, height in [(390, 844), (1440, 900)]:
        page = browser.new_page(viewport={"width": width, "height": height})
        page.goto("http://localhost:3000")
        page.wait_for_selector(".start")
        verify(page)
        for view in ["Armory", "Ranks", "Play"]:
            page.click(f'nav [data-a="{view}"]')
            verify(page)
        for button in ["[data-a=settings]", ".selector"]:
            page.click(button)
            verify(page)
            page.click("dialog .close")
        page.click(".start")
        page.wait_for_selector(".ammo")
        verify(page)
        page.click(".hud button")
        verify(page)
        page.close()
        print(f"{width}x{height} controls passed")
    browser.close()
