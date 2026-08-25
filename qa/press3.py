import time, json, urllib.parse
from playwright.sync_api import sync_playwright
URL='file:///home/claude/insight-timer/dist/insight-timer-v2.html#cfg='+urllib.parse.quote(json.dumps({"msaa":0,"dprCap":1,"postEnabled":False}))
SETTLED = """()=>{const s=IT.get(), n=IT.ringSlots, step=360/n;
  const want=-Math.round(IT.ring.target)*step;
  let d=(IT.anim.ringRotation-want)%360; if(d>180)d-=360; if(d<-180)d+=360;
  return Math.abs(d)<0.02 && Math.abs(IT.ring.target-Math.round(IT.ring.target))<1e-6;}"""
def rest(p, tries=120):
    for _ in range(tries):
        if p.evaluate(SETTLED): return True
        time.sleep(0.35)
    return False
AIM = """(frac)=>{
  const all=[]; IT3.scene.traverse(o=>{ if(o.textRenderInfo!==undefined) all.push(o); });
  const words=new Set(IT.entries.map(e=>e.text));
  const kids=all.filter(c=>words.has(c.text) && c.visible && c.fillOpacity>0.3);
  const grp=kids[0].parent;
  const t=kids[Math.floor(kids.length*frac)];
  const v=t.position.clone(); grp.localToWorld(v); v.project(IT3.camera);
  const el=IT3.gl.domElement, r=el.getBoundingClientRect();
  return {word:t.text, x:r.left+((v.x+1)/2)*r.width, y:r.top+(1-(v.y+1)/2)*r.height};}"""
with sync_playwright() as pw:
    br=pw.chromium.launch(headless=True,args=['--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader','--hide-scrollbars'])
    p=br.new_page(viewport={'width':1400,'height':820})
    errs=[]; p.on('pageerror', lambda e: errs.append(str(e)[:200]))
    p.goto(URL, wait_until='load', timeout=120000)
    p.wait_for_function('window.IT !== undefined', timeout=90000)
    p.evaluate("()=>{IT.gsap.ticker.lagSmoothing(0)}")
    p.wait_for_function('IT.tl && IT.tl.duration()>1', timeout=150000)
    p.evaluate("()=>{IT.tl.pause(); IT.tl.seek('nav')}")
    rest(p)
    ok=0
    for frac in (0.15,0.3,0.45,0.6,0.75,0.9):
        a=p.evaluate(AIM, frac)
        pre=p.evaluate("()=>({t:IT.ring.target, phase:IT.anim.phase, flow:IT.anim.flow, op:+IT.anim.ringOpacity.toFixed(3), rc:IT.get().ringClick})")
        p.mouse.move(a['x'], a['y']); time.sleep(0.2)
        p.mouse.down(); time.sleep(0.06); p.mouse.up()
        time.sleep(0.3)
        post=p.evaluate("()=>({t:IT.ring.target})")
        print('    ', pre, '->', post)
        rest(p)
        got=p.evaluate("()=>IT.focus")
        good = got==a['word']; ok+=good
        print('  press %-20s -> %-20s %s' % (a['word'], got, 'PASS' if good else 'FAIL'))
    print('%d/6' % ok, 'errors:', errs[:3])
    br.close()
