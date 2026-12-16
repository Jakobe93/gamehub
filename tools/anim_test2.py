import asyncio
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox'])
        pg=await b.new_page(viewport={'width':400,'height':860})
        errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)[:200]))
        await pg.goto('http://localhost:8765/'); await pg.fill('input[placeholder="Your name"]','J'); await pg.click('text=Play on this device')
        for _ in range(3): await pg.click('text=+ Bot')
        await pg.click('.gcard:has-text("Euchre")'); await pg.click('.pick-info button:has-text("Start")')
        # wait until it's my turn to play a card, then play and measure
        for _ in range(60):
            await pg.wait_for_timeout(500)
            st = await pg.locator('.status').text_content()
            if 'Pick it up' in st or 'Order it up' in st: await pg.click('button:has-text("Pass")'); continue
            if 'Name trump' in st: await pg.click('.row.center button >> nth=0'); continue
            if 'Discard' in st: await pg.locator('.hand .card.clickable').first.click(force=True); continue
            if st.strip() == 'Your turn': break
        card = pg.locator('.hand .card.clickable:not(.dim)').last
        k = await card.get_attribute('data-k'); y0 = (await card.bounding_box())['y']
        await card.click(force=True)
        await pg.wait_for_timeout(90)
        mid = await pg.evaluate(f"(() => {{ const e = document.querySelector('[data-k=\"{k}\"]'); const r = e.getBoundingClientRect(); return [r.y, document.getAnimations().filter(a => a.effect && a.effect.target === e).length]; }})()")
        await pg.wait_for_timeout(700)
        end = await pg.evaluate(f"document.querySelector('[data-k=\"{k}\"]')?.getBoundingClientRect().y")
        print('card', k, 'hand y', round(y0), 'mid y', round(mid[0]), 'anims on it', mid[1], 'final y', end and round(end))
        await pg.wait_for_timeout(3000)
        print('errors', errs)
        await b.close()
asyncio.run(main())
