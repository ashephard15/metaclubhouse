import asyncio,base64,json,sys,subprocess
from playwright.async_api import async_playwright
items=sys.argv[1:]
async def main():
    srv=subprocess.Popen(['python3','-m','http.server','8766'],cwd='/home/claude/exp/web',stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
    await asyncio.sleep(1)
    async with async_playwright() as p:
        b=await p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
        for it in items:
            pg=await b.new_page(viewport={'width':1200,'height':1600})
            pg.on('pageerror',lambda e:print('ERR',e))
            await pg.goto(f'http://localhost:8766/index.html?item={it}')
            await pg.wait_for_function('window.RESULT',timeout=180000)
            res=await pg.evaluate('window.RESULT')
            open(f'/home/claude/exp/{it}.png','wb').write(base64.b64decode(res['png'].split(',')[1]))
            json.dump({'foot':res['foot']},open(f'/home/claude/exp/{it}.json','w'))
            print(it,res['foot']); await pg.close()
        await b.close()
    srv.kill()
asyncio.run(main())
