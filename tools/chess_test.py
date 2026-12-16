import asyncio
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox'])
        pg=await b.new_page(viewport={'width':400,'height':860})
        errs=[]; pg.on('pageerror',lambda e:errs.append(str(e))); pg.on('console',lambda m: m.type in ('error','warning') and errs.append(m.text))
        await pg.goto('http://localhost:8765/'); await pg.fill('input[placeholder="Your name"]','Jakobe'); await pg.click('text=Play on this device'); await pg.click('text=+ Bot')
        await pg.click('.gcard:has-text("Chess")'); await pg.click('.opt:has-text("Bot strength") button:has-text("Hard")'); await pg.click('.opt:has-text("Clock") button:has-text("5+0")')
        await pg.screenshot(path='c0.png', full_page=True)
        await pg.click('.pick-info button:has-text("Start")'); await pg.wait_for_timeout(800)
        sq=pg.locator('.board8 .sq')
        await sq.nth(52).click(); await sq.nth(36).click()
        await pg.wait_for_timeout(4000)
        await pg.click('.ctl:has-text("Hint")'); await pg.wait_for_timeout(2500)
        await pg.screenshot(path='c1.png', full_page=True)
        print('moves:', await pg.locator('.mv').text_content()); print([e for e in errs if '404' not in e][:6]); await b.close()
asyncio.run(main())
