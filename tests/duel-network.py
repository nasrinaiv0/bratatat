"""Two Chromium contexts and the real /duel endpoint, with adverse delivery.

Requires Playwright 1.48+, Chromium and a freshly built app on an empty queue.
WebSockets run over reliable TCP. Simulate jitter and a lost application input,
not a measurement of IP packet loss.
"""

import asyncio
import json
import os
import shutil
from playwright.async_api import async_playwright


async def main():
    port = int(os.getenv('PORT', '3000'))
    errors, inputs, snapshots, opponent = [], [], [], []

    def route(socket):
        server = socket.connect_to_server()

        async def to_server(message):
            data = json.loads(message)
            if 'hit' in data:
                inputs.append(data['hit'])
                if len(inputs) == 2:
                    return  # One event lost prior to transport.
            await asyncio.sleep((.040, .125, .080, .155)[len(inputs) % 4])
            server.send(message)

        async def to_page(message):
            data = json.loads(message)
            if isinstance(data.get('score'), dict):
                snapshots.append(data['score']['mine'])
            await asyncio.sleep(.070)
            socket.send(message)

        socket.on_message(lambda message: asyncio.create_task(to_server(message)))
        server.on_message(lambda message: asyncio.create_task(to_page(message)))

    async with async_playwright() as p:
        browser = await p.chromium.launch(executable_path=shutil.which('chromium'))
        a, b = [await browser.new_page(viewport=dict(width=960, height=620)) for _ in range(2)]
        await a.route_web_socket('**/duel', route)
        for page in (a, b):
            page.on('pageerror', lambda error: errors.append(str(error)))
            await page.goto(f'http://localhost:{port}/?mode=arcade')
            await page.click('.selector')
            await page.click('[data-a="mode:1"]')
            await page.click('.start')

        await a.wait_for_selector('#game canvas')
        # Read a rendered drone position just as the existing duel test does.
        # Use genuine pointer events. No changes to scores or clocks.
        await a.evaluate('''() => {
          const ctx = document.querySelector('#game canvas').getContext('2d')
          const draw = ctx.drawImage
          ctx.drawImage = function (...args) {
            const m = ctx.getTransform()
            window.lastDrone = [m.e, m.f]
            return draw.apply(ctx, args)
          }
        }''')
        await a.wait_for_function('window.lastDrone')
        for _ in range(4):
            await a.mouse.click(*(await a.evaluate('window.lastDrone')))
            await asyncio.sleep(.86)
            opponent.append(await b.locator('#health').inner_text())

        assert len(inputs) == 4 and all(isinstance(i, dict) for i in inputs), inputs
        assert snapshots == [100, 200, 300], snapshots
        assert opponent == ['Rival 100', 'Rival 100', 'Rival 200', 'Rival 300'], opponent
        assert await a.locator('.points').inner_text() == '300'
        print('Delayed inputs, missing input and score reconciliation passed', snapshots, opponent)
        await b.click('.hud .square')
        await b.click('dialog [data-a=home]')
        await a.get_by_text('Your rival left.', exact=False).wait_for(timeout=6000)
        assert 'rating is unchanged' in await a.locator('dialog').inner_text()
        for page in (a, b):
            assert await page.evaluate("JSON.parse(localStorage.bratatatArcade || '{}').rating ?? 1000") == 1000
        assert not errors, errors
        print('Disconnect before settlement left both ratings unchanged')
        await browser.close()


if __name__ == '__main__':
    asyncio.run(main())
