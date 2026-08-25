import time, json, urllib.parse
from playwright.sync_api import sync_playwright
URL='file:///home/claude/insight-timer/dist/insight-timer-v2.html#cfg='+urllib.parse.quote(json.dumps({"msaa":0,"dprCap":1,"postEnabled":False,"navRollDur":1.2,"navRollStagger":70}))
def read(p):
    return p.evaluate("""()=>{const el=[...document.querySelectorAll('.it-btn')].find(x=>x.className.includes('ghost'));
      const rows=el.querySelectorAll('.it-btn__label:not(.it-btn__label--over) .it-btn__row');
      const g=r=>[...r.querySelectorAll('.it-btn__ch')].map(c=>+(new DOMMatrix(getComputedStyle(c).transform)).f.toFixed(1));
      const ov=el.querySelectorAll('.it-btn__label--over .it-btn__row');
      return {roll:el.dataset.roll, out:g(rows[0]), 'in':g(rows[1]), overOut:g(ov[0])};}""")
with sync_playwright() as pw:
    br=pw.chromium.launch(headless=True,args=['--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader','--hide-scrollbars'])
    p=br.new_page(viewport={'width':1400,'height':820})
    p.goto(URL, wait_until='load', timeout=120000)
    p.wait_for_function('window.IT !== undefined', timeout=90000)
    p.evaluate("()=>{IT.gsap.ticker.lagSmoothing(0)}")
    p.wait_for_function('IT.tl && IT.tl.duration()>1', timeout=150000)
    p.evaluate("()=>{IT.tl.pause(); IT.tl.seek('nav')}"); time.sleep(2.0)
    b=p.evaluate("""()=>{const el=[...document.querySelectorAll('.it-btn')].find(x=>x.className.includes('ghost'));
      const r=el.getBoundingClientRect(); return {x:r.left+4,y:r.top+r.height/2};}""")
    print('rest      ', read(p))
    p.mouse.move(b['x'], b['y'])
    p.wait_for_function("()=>[...document.querySelectorAll('.it-btn')].find(x=>x.className.includes('ghost')).dataset.roll==='1'", timeout=3000)
    for i in range(4):
        time.sleep(0.28); print('enter +%.2fs'%(0.28*(i+1)), read(p))
    time.sleep(1.2); print('settled   ', read(p))
    p.mouse.move(700,410)
    p.wait_for_function("()=>[...document.querySelectorAll('.it-btn')].find(x=>x.className.includes('ghost')).dataset.roll==='0'", timeout=3000)
    for i in range(3):
        time.sleep(0.3); print('leave +%.2fs'%(0.3*(i+1)), read(p))
    time.sleep(1.2); print('back      ', read(p))
    br.close()
