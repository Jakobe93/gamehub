import asyncio
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox'])
        pg=await b.new_page(viewport={'width':400,'height':860})
        errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)[:200]))
        await pg.goto('http://localhost:8765/'); await pg.fill('input[placeholder="Your name"]','J'); await pg.click('text=Play on this device'); await pg.click('text=+ Bot')
        await pg.click('.gcard:has-text("Chess")'); await pg.click('.opt:has-text("Bot strength") button:has-text("Easy")'); await pg.click('.pick-info button:has-text("Start")'); await pg.wait_for_timeout(600)
        sq=pg.locator('.board8 .sq'); await sq.nth(51).click(); await sq.nth(35).click()
        await pg.wait_for_timeout(110); await pg.screenshot(path='/tmp/a1.png', clip={'x':0,'y':60,'width':400,'height':480})
        await pg.wait_for_timeout(1300)
        # count running animations when the bot replies
        n = await pg.evaluate("document.getAnimations().length")
        await pg.screenshot(path='/tmp/a2.png', clip={'x':0,'y':60,'width':400,'height':480})
        print('anims after bot move window:', n, errs)
        await pg.click('.topbar button >> nth=0'); await pg.click('text=Back to lobby'); await pg.click('text=+ Bot'); await pg.click('text=+ Bot')
        await pg.click('.gcard:has-text("Hearts")'); await pg.click('.pick-info button:has-text("Start")'); await pg.wait_for_timeout(300)
        hand=pg.locator('.hand .card'); 
        for k in range(3): await hand.nth(k).click()
        await pg.click('button:has-text("Pass")'); await pg.wait_for_timeout(140)
        await pg.screenshot(path='/tmp/a3.png')
        print('anims during pass:', await pg.evaluate("document.getAnimations().length"), errs)
        await b.close()
asyncio.run(main())
