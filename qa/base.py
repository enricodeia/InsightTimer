import time, json, urllib.parse
from playwright.sync_api import sync_playwright
URL='file:///home/claude/insight-timer/dist/insight-timer-v2.html#cfg='+urllib.parse.quote(json.dumps({"msaa":0,"dprCap":1,"postEnabled":False}))
with sync_playwright() as pw:
    br=pw.chromium.launch(headless=True,args=['--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader','--hide-scrollbars'])
    p=br.new_page(viewport={'width':1400,'height':820})
    msgs=[]; p.on('console', lambda m: msgs.append(m.type+': '+m.text) if m.type=='error' else None)
    p.goto(URL, wait_until='load', timeout=120000)
    p.wait_for_function('window.IT !== undefined', timeout=90000)
    p.evaluate("()=>{IT.gsap.ticker.lagSmoothing(0)}")
    p.wait_for_function('IT.tl && IT.tl.duration()>1', timeout=150000)
    p.evaluate("()=>{IT.tl.pause(); IT.tl.seek('nav'); IT.set('screen','signup');}"); time.sleep(3.0)
    print(p.evaluate("""()=>{
      const pre = document.querySelector('.it-ask__prefix');
      const r = pre.getBoundingClientRect();
      const cs = getComputedStyle(pre);
      // real ink baseline of the DOM text, measured with canvas metrics
      const c = document.createElement('canvas').getContext('2d');
      c.font = `${cs.fontStyle} ${cs.fontWeight} ${parseFloat(cs.fontSize)}px ${cs.fontFamily}`;
      const m = c.measureText(pre.textContent);
      const fs = parseFloat(cs.fontSize);
      const asc = m.fontBoundingBoxAscent, desc = m.fontBoundingBoxDescent;
      const scale = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--s'))||1;
      const baselineFromTop = ((fs - (asc+desc))/2 + asc) * scale;
      const domBase = r.top + baselineFromTop;
      // the selected wheel word: the mesh nearest wheelPos
      let sel=null, bestD=1e9;
      const wheel=[];
      IT3.scene.traverse(o=>{ if(o.textRenderInfo!==undefined && o.parent && o.parent.children.length>3) wheel.push(o); });
      // find the group that holds the wheel: the one whose children are all texts and count == wheelWords
      let grp=null;
      IT3.scene.traverse(o=>{ if(o.isGroup && o.children.length>2 && o.children.every(ch=>ch.textRenderInfo!==undefined) && o.visible) grp=o; });
      if(!grp) return {err:'no wheel group', domBase};
      const cands = grp.children.filter(ch=>ch.visible);
      let best=null; let bs=-1;
      for(const ch of cands){ const sc=ch.scale.x; if(sc>bs){bs=sc;best=ch;} }
      const v = new (Object.getPrototypeOf(best.position).constructor)();
      v.set(0,0,0); best.localToWorld(v);
      const cam = IT3.camera; const el = IT3.gl.domElement;
      const rect = el.getBoundingClientRect();
      v.project(cam);
      const meshY = rect.top + (1 - (v.y+1)/2) * rect.height;
      const meshX = rect.left + ((v.x+1)/2) * rect.width;
      return {word: best.text, anchorY: best.anchorY, scale:+bs.toFixed(3),
              domBaselineY:+domBase.toFixed(2), meshBaselineY:+meshY.toFixed(2),
              deltaCSSpx: +(meshY-domBase).toFixed(2),
              prefixRight:+r.right.toFixed(1), meshX:+meshX.toFixed(1),
              askBaseY:+IT.anim.askBaseY.toFixed(2), obWheelX:IT.get().obWheelX};}"""))
    p.screenshot(path='/home/claude/qa/ASK.png')
    print('errors:', msgs[:4])
    br.close()
