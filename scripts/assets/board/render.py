import asyncio,base64,json,subprocess
from playwright.async_api import async_playwright
async def main():
    srv=subprocess.Popen(['python3','-m','http.server','8767'],cwd='/home/claude/board',stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
    await asyncio.sleep(1)
    async with async_playwright() as p:
        b=await p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
        pg=await b.new_page(viewport={'width':1600,'height':1000}); pg.on('pageerror',lambda e:print('ERR',e))
        await pg.goto('http://localhost:8767/index.html'); await pg.wait_for_function('window.RESULT',timeout=120000)
        res=await pg.evaluate('window.RESULT')
        open('board_raw.png','wb').write(base64.b64decode(res['png'].split(',')[1])); json.dump(res['corners'],open('board.json','w')); print(res['corners'])
        await b.close()
    srv.kill()
asyncio.run(main())
