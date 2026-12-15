"""Local Chromium acceptance for /loading-test/; no player profile or save."""
import argparse
import json
from pathlib import Path
from urllib.parse import urlsplit

from playwright.sync_api import expect, sync_playwright

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument("base")
parser.add_argument("chromium")
parser.add_argument("--shots", help="Optional local screenshot directory")
args = parser.parse_args()
base = args.base.rstrip("/")
assert urlsplit(base).hostname in {"localhost", "127.0.0.1", "::1"}, "loopback only"

MONITOR = """() => {
 window.touches = [];
 for (const [proto, names] of [
  [IDBFactory.prototype,['open','deleteDatabase','databases']],
  [CacheStorage.prototype,['open','match','delete']],
  [Storage.prototype,['setItem','removeItem','clear','getItem']],
  [ServiceWorkerContainer.prototype,['register']]
 ]) for (const key of names) if (typeof proto[key] === 'function') {
  const fn=proto[key];
  proto[key]=function(...args){
   if (!(this === window.localStorage && ['getItem','setItem'].includes(key) && args[0]==='teacher-hell:music:v1'))
    touches.push([key,new Error().stack]);
   return fn.apply(this,args)
  };
 }
}"""

GEOMETRY = """({stageSelector, extra}) => {
 const stage=document.querySelector(stageSelector), rect=stage.getBoundingClientRect();
 const boxes=Array.from(stage.querySelectorAll('.wait-actor:not([hidden])')).map(el=>el.getBoundingClientRect());
 const zones=[...stage.querySelectorAll('.wait-copy'+extra)].map(e=>e.getBoundingClientRect());
 const meet=(a,b)=>a.left<b.right && a.right>b.left && a.top<b.bottom && a.bottom>b.top;
 return boxes.length===3 && boxes.every((a,i)=>a.left>=rect.left && a.top>=rect.top &&
  a.right<=rect.right && a.bottom<=rect.bottom && zones.every(b=>!meet(a,b)) &&
  boxes.slice(i+1).every(b=>!meet(a,b)));
}"""

CAST = """els => els.map(e=>[e.dataset.student, e.dataset.cell, e.style.left, e.style.top])"""


def watched_page(browser, width, height, reduced="no-preference"):
    context = browser.new_context(
        viewport={"width": width, "height": height},
        is_mobile=width == 390,
        has_touch=width <= 1024,
        reduced_motion=reduced,
    )
    page = context.new_page()
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.add_init_script("("+MONITOR+")()")
    return context, page, errors


def unchanged(page, errors):
    assert page.evaluate("window.touches") == [], page.evaluate("window.touches")
    assert errors == [], errors


def check_view(browser, width, height):
    context, page, errors = watched_page(browser, width, height)
    page.goto(base + "/loading-test/")
    expect(page.locator('#demo-status')).to_have_text('就緒')
    expect(page.locator('.story-speaker')).to_have_text('學生')
    expect(page.locator('.story-text')).to_contain_text('教室')
    portrait = page.locator('[data-uniform]')
    expect(portrait).to_have_count(2)
    assert portrait.evaluate_all("""els=>els.every(e=>e.width>0 && e.height>0 &&
        e.getContext('2d').getImageData(0,0,e.width,e.height).data.some((a,i)=>i%4===3 && a>0))""")
    actual_background = page.locator('#demo-background').evaluate("e=>[e.currentSrc,e.naturalWidth]")
    assert actual_background[1] > 0 and ('/mobile/' if width < height else '/desktop/') in actual_background[0]
    overlay = page.locator('.wait-layer')
    actors = page.locator('.wait-actor')
    expect(overlay).to_be_hidden()
    # A keyboard-focus/pointer probe under the demo overlay, not a new user button.
    page.evaluate("""() => {
      const e=document.createElement('button');e.id='probe';e.textContent='probe';
      Object.assign(e.style,{position:'absolute',left:'2px',top:'2px',zIndex:'9',opacity:'0'});
      window.probeClicks=0;e.onclick=()=>probeClicks++;document.querySelector('#demo-underlay').append(e);
      window.shown=[]; window.layerClosed=[];
      const layer=document.querySelector('.wait-layer');
      new MutationObserver(()=>{(layer.hidden?layerClosed:shown).push(performance.now())})
        .observe(layer,{attributes:true,attributeFilter:['hidden']});
      // Bind to actual user controls so timing does not include round-trips.
      document.querySelector('#start').addEventListener('click',()=>window.tStart=performance.now(),true);
      document.querySelector('#end').addEventListener('click',()=>window.tEnd=performance.now(),true);
    }""")
    page.locator('#start').click()
    page.wait_for_timeout(2600)
    expect(overlay).to_be_hidden()
    page.locator('#end').click()
    page.wait_for_timeout(450)
    assert page.evaluate("shown.length") == 0, "a short operation flashed the overlay"

    page.locator('#start').click()
    expect(overlay).to_be_visible(timeout=4300)
    expect(page.locator('.wait-title')).to_have_text('正在處理中…')
    expect(page.locator('.wait-line')).to_have_text('老師，等一下啦，真的有在處理。')
    expect(actors).to_have_count(3)
    delay = page.evaluate("shown.at(-1)-tStart")
    assert 2990 <= delay < 3350, delay
    assert page.locator('#demo-underlay').evaluate("e=>e.inert")
    probe = page.locator('#probe')
    probe.evaluate("e=>e.focus()")
    assert not probe.evaluate("e=>document.activeElement===e")
    xy = probe.bounding_box()
    page.mouse.click(xy['x']+2, xy['y']+2)
    if width <= 1024:
        page.touchscreen.tap(xy['x']+2, xy['y']+2)
    assert page.evaluate("probeClicks") == 0
    assert page.evaluate(GEOMETRY, {"stageSelector":"#demo-stage","extra":",.demo-dialog,.story-speaker"})
    before = actors.evaluate_all(CAST)
    assert len(set(x[0] for x in before)) == 3
    assert all(0 <= int(row[1]) <= 5 for row in before)
    stage_height = page.locator('#demo-stage').bounding_box()['height']
    target = .17 if width < height else .22 if width < 1150 else .25
    measured = actors.first.evaluate("e=>parseFloat(e.style.height)")
    assert abs(measured/stage_height-target) < .002
    if args.shots:
        page.wait_for_timeout(310)
        page.screenshot(path=f'{args.shots}/loading-test-{width}x{height}.png')
    page.wait_for_function("([id]) => document.querySelectorAll('.wait-actor').length===3 && "
                           "document.querySelector('.wait-actor').dataset.student!==id",arg=[before[0][0]])
    after = actors.evaluate_all(CAST)
    assert before[1:] == after[:2], (before, after)
    assert after[-1][0] not in [x[0] for x in before]
    page.locator('#end').click()
    expect(overlay).to_have_class('wait-layer wait-layer--ending')
    expect(overlay).to_be_hidden()
    fade = page.evaluate("layerClosed.at(-1)-tEnd")
    assert 185 <= fade < 350, fade
    assert not page.locator('#demo-underlay').evaluate("e=>e.inert")
    expect(actors).to_have_count(0)
    probe.click()
    assert page.evaluate("probeClicks") == 1
    unchanged(page, errors)
    context.close()
    return {"size":[width,height], "delayMs":round(delay,1), "fadeMs":round(fade,1), "visibleHeightRatio":target}


def make_harness(page, mode, url):
    # Load the same tested module via a same-origin, resource-free document.
    page.goto(base + "/loading-test/")
    expect(page.locator('#demo-status')).to_have_text('就緒')
    page.evaluate("""async ({url,mode})=>{
      const api=await import(url+'/web/loading-overlay.js');
      const stage=document.createElement('div'), underlay=document.createElement('div');
      stage.id='harness';underlay.id='harness-underlay';
      Object.assign(stage.style,{position:'fixed',inset:'0',width:'100vw',height:'100vh',zIndex:'40'});
      stage.append(underlay);document.body.append(stage);
      window.q=api.WAITING_LINES;
      window.hits=0;
      let seed=907;
      const rng=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
      const opts={stage,underlay,base:url+'/',rng};
      if(mode==='fail')opts.loadSheet=async()=>{hits++;throw new Error('decode failed')};
      if(mode==='slow')opts.loadSheet=async(id,{signal})=>{
       hits++; return await new Promise((resolve,reject)=>{
        signal.addEventListener('abort',()=>reject(signal.reason),{once:true});
       });
      };
      window.controller=api.createWaitingOverlay(opts);
      window.samples=[];window.lines=[];
      const l=stage.querySelector('.wait-layer');
      const append=n=>{if(n.nodeType===1 && n.matches('.wait-actor'))
       samples.push([n.dataset.student,Number(n.dataset.cell),performance.now()]);};
      new MutationObserver(records=>records.forEach(record=>record.addedNodes.forEach(append)))
       .observe(l.querySelector('.wait-sprites'),{childList:true});
      const line=l.querySelector('.wait-line');
      new MutationObserver(()=>lines.push([line.textContent,performance.now()])).observe(line,{childList:true});
      window.job=controller.begin();
    }""", {"url":url,"mode":mode})


def check_boundaries(browser):
    context, page, errors = watched_page(browser, 1280, 720)
    make_harness(page, 'slow',base)
    layer = page.locator('#harness .wait-layer')
    page.wait_for_function("hits===1")
    assert page.evaluate("job.cancel()")
    expect(layer).to_be_hidden()
    page.wait_for_function("controller.inspect().pending===0")
    page.evaluate("window.old=job;window.job=controller.begin()")
    assert not page.evaluate("old.finish()"), "stale task closed a newer one"
    expect(layer).to_be_visible()
    expect(page.locator('#harness .wait-actor')).to_have_count(0)
    # Settle a long-running decode roughly 100ms after the reveal.
    page.wait_for_timeout(85)
    assert page.evaluate("job.fail()")
    expect(layer).to_be_hidden()
    stats = page.evaluate("controller.inspect()")
    assert stats['phase'] == 'idle' and stats['visible'] == stats['ready'] == stats['timers'] == stats['pending'] == 0
    assert not page.locator('#harness-underlay').evaluate("e=>e.inert")
    page.evaluate("controller.destroy();document.querySelector('#harness').remove()")
    make_harness(page, 'fail',base)
    expect(layer).to_be_visible()
    expect(page.locator('#harness .wait-title')).to_have_text('正在處理中…')
    expect(page.locator('#harness .wait-actor')).to_have_count(0)
    assert page.evaluate("hits") >= 1
    assert page.evaluate("job.finish()")
    expect(layer).to_be_hidden()
    assert page.evaluate("controller.inspect().timers") == 0
    unchanged(page, errors)
    context.close()
    return stats


def check_reduced(browser):
    context, page, errors = watched_page(browser,390,844,reduced="reduce")
    requests = []
    page.on('request',lambda r:requests.append(r.url) if '-casual.png' in r.url else None)
    page.goto(base+'/loading-test/')
    expect(page.locator('#demo-status')).to_have_text('就緒')
    page.locator('#start').click()
    expect(page.locator('.wait-layer')).to_be_visible()
    expect(page.locator('.wait-actor')).to_have_count(0)
    page.locator('#end').click()
    expect(page.locator('.wait-layer')).to_be_hidden()
    assert not requests, requests
    unchanged(page,errors)
    context.close()


def check_long(browser):
    context,page,errors=watched_page(browser,1280,720)
    make_harness(page,'real',base)
    cdp = context.new_cdp_session(page)
    cdp.send('Performance.enable')
    page.wait_for_function("samples.length>=6")
    cdp.send('HeapProfiler.collectGarbage')
    before = dict((v['name'],v['value']) for v in cdp.send('Performance.getMetrics')['metrics'])
    observed = []
    # Real wall-clock 60-second quote loop, not a fake accelerated timer.
    for _ in range(12):
        page.wait_for_timeout(5000)
        page.wait_for_function(GEOMETRY, arg={"stageSelector":"#harness","extra":""}, timeout=1400)
        observed.append(page.evaluate("controller.inspect()"))
    page.wait_for_function("lines.length>=13",timeout=9000)
    cdp.send('HeapProfiler.collectGarbage')
    after = dict((v['name'],v['value']) for v in cdp.send('Performance.getMetrics')['metrics'])
    lines,quotes,samples,stats=page.evaluate("[lines,q,samples,controller.inspect()]")
    assert [line[0] for line in lines[:13]]==quotes+[quotes[0]],lines
    assert all(4750 <= b[1]-a[1] <= 5250 for a,b in zip(lines,lines[1:])),lines
    assert len(samples)>=58 and set(item[1] for item in samples)==set(range(6)),samples
    for index,item in enumerate(samples):
        assert item[0] not in [x[0] for x in samples[max(0,index-5):index]],samples
    for i in range(4,len(samples)):
        assert 770 <= samples[i][2]-samples[i-1][2] <= 1300,samples
    assert all(s['visible']<=3 and s['ready']<=2 and s['pending']<=1 and s['timers']<=4 for s in observed)
    assert stats['peakHeld']==5 and stats['peakPending']==1 and stats['peakTimers']<=4,stats
    assert page.evaluate("job.finish()")
    expect(page.locator('#harness .wait-layer')).to_be_hidden()
    page.wait_for_function("controller.inspect().pending===0")
    end=page.evaluate("controller.inspect()")
    assert end['phase']=='idle' and end['ready']==end['visible']==end['timers']==end['pending']==0,end
    unchanged(page,errors)
    context.close()
    return {"appearances":len(samples),"quoteUpdates":len(lines),"quoteLoopMs":round(lines[12][1]-lines[0][1],1),
            "peaks":stats,"afterFinish":end,"jsHeapAfterGcBytes":[before['JSHeapUsedSize'],after['JSHeapUsedSize']],
            "domNodes":[before['Nodes'],after['Nodes']]}


def check_game_entry(browser):
    # Original DOM entry in a separate clean context, no career or slot writes.
    context=browser.new_context(viewport={'width':1280,'height':720})
    page=context.new_page()
    loads=[]
    page.on('request',lambda r:loads.append(r.url) if 'loading-overlay' in r.url else None)
    entry=Path(__file__).resolve().parents[1]/'web/index.html'
    page.route(base+'/',lambda route:route.fulfill(path=entry,content_type='text/html; charset=utf-8'))
    page.goto(base+'/')
    expect(page.locator('h1')).to_have_text('今天也要當導師')
    page.locator('[data-action=slots]').click()
    expect(page.locator('h1')).to_have_text('選擇存檔')
    expect(page.locator('.wait-layer')).to_have_count(0)
    assert loads==[]
    context.close()


with sync_playwright() as playwright:
    browser=playwright.chromium.launch(executable_path=args.chromium,args=['--no-sandbox','--disable-dev-shm-usage'])
    for width,height in [(1280,720),(1024,768),(390,844)]:
        print('PASS viewport',json.dumps(check_view(browser,width,height)),flush=True)
    print('PASS boundaries',json.dumps(check_boundaries(browser)),flush=True)
    check_reduced(browser)
    print('PASS reduced motion',flush=True)
    check_game_entry(browser)
    print('PASS original game entry',flush=True)
    print('PASS long rotation',json.dumps(check_long(browser)),flush=True)
    browser.close()
