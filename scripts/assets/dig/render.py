import asyncio,base64,subprocess,sys
from playwright.async_api import async_playwright
async def main():
    srv=subprocess.Popen(['python3','-m','http.server','8768'],cwd='/home/claude/kit',stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
    await asyncio.sleep(1)
    async with async_playwright() as p:
        b=await p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
        for it in sys.argv[1:]:
            pg=await b.new_page(viewport={'width':1024,'height':1024}); pg.on('pageerror',lambda e:print('ERR',e))
            await pg.goto(f'http://localhost:8768/index.html?item={it}'); await pg.wait_for_function('window.RESULT',timeout=120000)
            res=await pg.evaluate('window.RESULT'); open(f'{it}.png','wb').write(base64.b64decode(res['png'].split(',')[1])); print(it, await pg.evaluate('window.SLOTS||null')); await pg.close()
        await b.close()
    srv.kill()
asyncio.run(main())
