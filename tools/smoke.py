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
        for g in games:
            await pg.goto('http://localhost:8765/#/library'); await pg.click(f'.ln-c:has(b:text-is("{g}")) .ln-cov'); await pg.click('.ln-pic .go')
            for n in extra:
                await pg.click('text=+ Player here'); await pg.fill('.gp-add input', n); await pg.click('.gp-add button')
            for _ in range(nbots): await pg.click('text=+ Bot')
            await pg.click('.gp-go')
            await pg.wait_for_timeout(600)
            if await pg.locator('.handoff button').count(): await pg.click('.handoff button')
            await pg.wait_for_timeout(wait)
            await pg.screenshot(path=f'shot-{g.replace(" ","_").replace(chr(39),"")}.png', full_page=True)
            await pg.click('.topbar button >> nth=0'); await pg.click('text=Back to lobby'); await pg.click('.gp-x')
        print('errors:', [e for e in errs if '404' not in e])
        await b.close()
asyncio.run(main())
