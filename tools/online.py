import asyncio
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
        A = await b.new_page(viewport={'width': 400, 'height': 860}); B = await (await b.new_context(viewport={'width': 400, 'height': 860})).new_page()
        errs=[]
        for pg in (A,B): pg.on('console', lambda m: errs.append(m.text)); pg.on('pageerror', lambda e: errs.append(str(e)))
        await A.goto('http://localhost:8765/'); await A.fill('input[placeholder="Your name"]', 'Host'); await A.click('text=Host an online room')
        await A.wait_for_timeout(8000)
        code = await A.locator('.code-big').text_content() if await A.locator('.code-big').count() else None
        print('code', code); await A.screenshot(path='on-a.png')
        if code:
            await B.goto('http://localhost:8765/'); await B.fill('input[placeholder="Your name"]', 'Guest'); await B.fill('input[placeholder="CODE"]', code); await B.click('button:has-text("Join")')
            await B.wait_for_timeout(8000); await B.screenshot(path='on-b.png')
            await A.click('.gcard:has-text("Connect Four")'); await A.click('.pick-info button:has-text("Start")'); await A.wait_for_timeout(1500)
            await A.click('.slot >> nth=3'); await A.wait_for_timeout(1500)
            await B.click('.slot >> nth=4'); await A.wait_for_timeout(1500)
            await A.screenshot(path='on-a2.png'); await B.screenshot(path='on-b2.png')
        print([e for e in errs if '404' not in e][:8])
        await b.close()
asyncio.run(main())
