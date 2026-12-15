"""Local Chromium regression for the shared waiting overlay, without a published test page."""
import argparse
import json
from pathlib import Path
from urllib.parse import urlsplit

from playwright.sync_api import expect, sync_playwright

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument("base")
parser.add_argument("chromium")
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


def make_harness(page, mode, url):
    # Load the same tested module via a same-origin, resource-free document.
    target=url + '/__waiting-overlay-harness__/'
    page.unroute(target)
    page.route(target,lambda route:route.fulfill(content_type='text/html',body=(
        '<!doctype html><meta charset="UTF-8"><link rel="stylesheet" '
        'href="/web/loading-overlay.css"><body></body>')))
    page.goto(target)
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
    make_harness(page,'real',base)
    layer=page.locator('#harness .wait-layer')
    expect(layer).to_be_visible()
    expect(layer.locator('.wait-actor')).to_have_count(0)
    assert page.evaluate("job.finish()")
    expect(layer).to_be_hidden()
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
    print('PASS boundaries',json.dumps(check_boundaries(browser)),flush=True)
    check_reduced(browser)
    print('PASS reduced motion',flush=True)
    check_game_entry(browser)
    print('PASS original game entry',flush=True)
    print('PASS long rotation',json.dumps(check_long(browser)),flush=True)
    browser.close()
