import asyncio,base64,json,sys,subprocess,os
from playwright.async_api import async_playwright
async def main():
    srv=subprocess.Popen(['python3','-m','http.server','8765'],cwd='/home/claude/stand/web',stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
    await asyncio.sleep(1)
    async with async_playwright() as p:
        b=await p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
        pg=await b.new_page(viewport={'width':1200,'height':1600})
        pg.on('console',lambda m:print('console',m.text))
        await pg.goto('http://localhost:8765/index.html')
        await pg.wait_for_function('window.RESULT',timeout=120000)
        res=await pg.evaluate('window.RESULT')
        open('/home/claude/stand/stand_raw.png','wb').write(base64.b64decode(res['png'].split(',')[1]))
        json.dump({'corners':res['corners'],'foot':res['foot']},open('/home/claude/stand/stand.json','w'))
        print(res['corners'],res['foot'])
        await b.close()
    srv.kill()
asyncio.run(main())
