import asyncio
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox'])
        pg=await b.new_page(viewport={'width':400,'height':860})
        errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
        await pg.goto('http://localhost:8765/'); await pg.wait_for_timeout(700); await pg.screenshot(path='h0.png')
        await pg.fill('input[placeholder="Your name"]','Jakobe'); await pg.click('text=Play on this device')
        for _ in range(3): await pg.click('text=+ Bot')
        await pg.click('.chip-f:has-text("Casino")'); await pg.click('.gcard:has-text("Hold")'); await pg.wait_for_timeout(700)
        await pg.screenshot(path='h1.png')
        print(errs); await b.close()
asyncio.run(main())
