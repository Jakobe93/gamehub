import sys, asyncio
from playwright.async_api import async_playwright
games = sys.argv[1].split(',')
nbots = int(sys.argv[2]); extra = sys.argv[3].split(',') if len(sys.argv) > 3 and sys.argv[3] else []
wait = int(sys.argv[4]) if len(sys.argv) > 4 else 2500
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
        pg = await b.new_page(viewport={'width': 400, 'height': 860})
        errs = []
        pg.on('pageerror', lambda e: errs.append(str(e)))
        pg.on('console', lambda m: m.type in ('error','warning') and errs.append(m.text))
        await pg.goto('http://localhost:8765/'); await pg.evaluate("localStorage.setItem('gn.name', '\"Jakobe\"')"); await pg.goto('http://localhost:8765/#/game/chess'); await pg.reload()
        await pg.click('.ln-pic .go'); await pg.click('text=Pick another game')
        for n in extra:
            await pg.fill('input[placeholder="Add a player on this device"]', n); await pg.click('text=+ Player')
        for _ in range(nbots): await pg.click('text=+ Bot')
        for g in games:
            await pg.click(f'.gcard:has-text("{g}")')
            await pg.click('.pick-info button:has-text("Start")')
            await pg.wait_for_timeout(600)
            if await pg.locator('.handoff button').count(): await pg.click('.handoff button')
            await pg.wait_for_timeout(wait)
            await pg.screenshot(path=f'shot-{g.replace(" ","_").replace(chr(39),"")}.png', full_page=True)
            await pg.click('.topbar button >> nth=0'); await pg.click('text=Back to lobby')
        print('errors:', [e for e in errs if '404' not in e])
        await b.close()
asyncio.run(main())
