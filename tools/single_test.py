import asyncio
from playwright.async_api import async_playwright
URL = 'file:///home/claude/gamehub/GameNight.html'
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
        A = await b.new_page(viewport={'width': 400, 'height': 860}); B = await (await b.new_context(viewport={'width': 400, 'height': 860})).new_page()
        errs = []
        for pg in (A, B): pg.on('pageerror', lambda e: errs.append(str(e)[:150])); pg.on('console', lambda m: m.type == 'error' and errs.append(m.text[:150]))
        # local: chess vs Hard bot (Stockfish from inside the file) + wordsmith dictionary
        await A.goto(URL); await A.fill('input[placeholder="Your name"]', 'Jakobe'); await A.click('text=Play on this device'); await A.click('text=+ Bot')
        await A.click('.gcard:has-text("Chess")'); await A.click('.opt:has-text("Bot strength") button:has-text("Hard")'); await A.click('.pick-info button:has-text("Start")')
        sq = A.locator('.board8 .sq'); await sq.nth(52).click(); await sq.nth(36).click(); await A.wait_for_timeout(3500)
        await A.click('.ctl:has-text("Hint")'); await A.wait_for_timeout(2500)
        print('chess moves:', await A.locator('.mv').text_content(), '| hint:', await A.locator('.hinttext').text_content() if await A.locator('.hinttext').count() else None)
        await A.screenshot(path='/tmp/s1.png')
        await A.click('.topbar button >> nth=0'); await A.click('text=Back to lobby')
        await A.click('.gcard:has-text("Wordsmith")'); await A.click('.pick-info button:has-text("Start")'); await A.wait_for_timeout(2500)
        print('wordsmith loaded:', await A.locator('.ws-board').count())
        await A.click('.topbar button >> nth=0'); await A.click('text=Back to lobby'); await A.click('.topbar button >> nth=0')
        # online between two downloaded copies
        await A.click('text=Host an online room'); await A.wait_for_selector('.code-big', timeout=20000); code = await A.locator('.code-big').text_content()
        await B.goto(URL); await B.fill('input[placeholder="Your name"]', 'Guest'); await B.fill('input[placeholder="CODE"]', code); await B.click('button:has-text("Join")')
        await B.wait_for_selector('text=Waiting for the host', timeout=20000)
        await A.click('.gcard:has-text("Connect Four")'); await A.click('.pick-info button:has-text("Start")'); await A.wait_for_timeout(1200)
        await A.click('.slot >> nth=3'); await A.wait_for_timeout(1200); await B.click('.slot >> nth=4'); await A.wait_for_timeout(1500)
        print('online discs on host:', await A.locator('.disc').count(), 'on guest:', await B.locator('.disc').count())
        print('errors:', [e for e in errs if 'favicon' not in e][:6])
        await b.close()
asyncio.run(main())
