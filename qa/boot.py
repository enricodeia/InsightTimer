from playwright.sync_api import sync_playwright
import time
URL='file:///home/claude/insight-timer/dist/insight-timer-v2.html'
with sync_playwright() as pw:
    br=pw.chromium.launch(headless=True,args=['--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader'])
    p=br.new_page(viewport={'width':900,'height':600})
    msgs=[]
    p.on('pageerror', lambda e: msgs.append('PAGEERROR: '+str(e)[:500]))
    p.on('console', lambda m: msgs.append(f'[{m.type}] {m.text[:400]}') if m.type in ('error','warning') else None)
    p.goto(URL, wait_until='load', timeout=60000)
    time.sleep(6)
    for m in msgs[:10]: print(m)
    br.close()
