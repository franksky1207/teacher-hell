"""Bounded integration check; use loopback or the official Pages project."""
import argparse
import json
import os
from urllib.parse import urlsplit

from playwright.sync_api import expect, sync_playwright

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument('base')
parser.add_argument('chromium')
parser.add_argument('--proxy', action='store_true')
parser.add_argument('--neighbors', action='store_true', help='Check the deployed sibling entries')
parser.add_argument('--neighbors-only', action='store_true', help='Only verify published entry points and retirement')
parser.add_argument('--long', action='store_true', help='Observe the full 12-line loop on desktop')
args = parser.parse_args()
base = args.base.rstrip('/')
site = urlsplit(base)
assert site.hostname in {'localhost', '127.0.0.1'} or base == 'https://franksky1207.github.io/teacher-hell'
SIZES = [(1280,720),(1024,768),(390,844)]
MONITOR = """(() => {
 window.probe = [];
 window.Audio = new Proxy(Audio,{construct(Target,args,newTarget){
  const audio=Reflect.construct(Target,args,newTarget), events=[];
  for(const name of ['loadstart','pause','playing'])audio.addEventListener(name,()=>events.push(name));
  probe.push({audio,events});return audio;
 }});
})()"""
AUDIO = """()=>probe.map(({audio,events})=>({time:audio.currentTime,
 paused:audio.paused,src:audio.currentSrc,volume:audio.volume,loop:audio.loop,
 loads:events.filter(e=>e==='loadstart').length,pauses:events.filter(e=>e==='pause').length}))"""

def check(browser,w,h):
    ctx = browser.new_context(viewport={'width':w,'height':h},is_mobile=w==390,has_touch=w<=1024)
    page = ctx.new_page()
    page.set_default_timeout(25000)
    page.add_init_script(MONITOR)
    errors, requests = [], []
    page.on('pageerror',lambda e:errors.append(str(e)))
    page.on('request',lambda r:requests.append(r.url))
    assert page.goto(base+'/studio/',wait_until='domcontentloaded').ok
    l=page.locator
    special=l('[data-studio-tab=special]')
    selector=l('[data-action="ui4-case:loading"]')
    expect(l('[data-art-preview-category]')).to_be_visible(timeout=50000)
    special.click()
    assert not any('studio-waiting' in u or 'loading-overlay' in u for u in requests)
    assert l('.ui4-preview__tabs button').evaluate_all('es=>es.map(e=>e.dataset.action.split(":")[1])') == [
        'phone','chat','notice','email','news','semester','annual','failure','career','warning','loading']
    selector.click()
    start,end=l('[data-wait-start]'),l('[data-wait-end]')
    layer=l('.wait-layer')
    expect(start).to_be_enabled()
    expect(l('[data-wait-status]')).to_have_text('就緒')
    assert l('.demo-background img').evaluate('e=>e.naturalWidth>0')
    assert l('[data-uniform]').evaluate_all('es=>es.length===2 && es.every(e=>e.width>300&&e.height>400)')
    expand=l('[data-music-expand]')
    toggle=l('[data-music-toggle]')
    assert l('.music-dock').count()==1
    page.wait_for_function("probe.some(x=>x.audio.currentTime>.7&&x.audio.loop)")
    original=page.evaluate(AUDIO)[0]
    assert original['src'].endswith('/school.ogg') or original['src'].startswith('blob:')
    assert not original['paused']
    quote_loop=args.long and w==1280
    if quote_loop:
        page.evaluate("""()=>{
          window.waitQuotes=[];
          const line=document.querySelector('.wait-line');
          new MutationObserver(()=>waitQuotes.push([line.textContent,performance.now()])).observe(line,{childList:true});
        }""")
    start.click()
    t=page.evaluate('performance.now()')
    expect(layer).to_be_hidden()
    expect(layer).to_be_visible(timeout=5000)
    elapsed=page.evaluate('performance.now()')-t
    assert 2650<elapsed<4150,elapsed
    assert l('.demo-underlay').evaluate('e=>e.inert')
    expect(l('.wait-line')).to_have_text('老師，等一下啦，真的有在處理。')
    actors=l('.wait-actor:not(.wait-actor--leaving)')
    expect(actors).to_have_count(3)
    cast=lambda: actors.evaluate_all('es=>es.map(e=>e.dataset.student)')
    initial=cast()
    assert len(set(initial))==3
    page.wait_for_function("""before=>{
      const a=[...document.querySelectorAll('.wait-actor:not(.wait-actor--leaving)')].map(e=>e.dataset.student);
      return a.length===3 && a[0]===before[1]&&a[1]===before[2]&&!before.includes(a[2]);
    }""",arg=initial,timeout=2200)
    expand.click()
    slider=l('[data-music-volume]')
    expect(slider).to_be_visible()
    slider.press('Home')
    slider.press('ArrowRight')
    page.wait_for_function('Math.abs(probe[0].audio.volume-.01)<.001')
    expect(l('.wait-line')).to_have_text('還沒好喔！你一直看它也不會比較快啦。',timeout=7000)
    expect(actors).to_have_count(3,timeout=1400) # FIFO exit has a built-in 200 ms fade.
    geometry=l('[data-studio-waiting]').evaluate("""mount=>{
     const box=mount.querySelector('.demo-stage').getBoundingClientRect(),copy=mount.querySelector('.wait-copy').getBoundingClientRect();
     const nodes=[...mount.querySelectorAll('.wait-actor:not(.wait-actor--leaving)')].map(e=>e.getBoundingClientRect());
     const overlap=(a,b)=>a.left<b.right-2&&a.right>b.left+2&&a.top<b.bottom-2&&a.bottom>b.top+2;
     return {width:innerWidth, scroll:document.documentElement.scrollWidth,box:box.toJSON(), copy:copy.toJSON(), nodes:nodes.map(r=>r.toJSON()), ok:document.documentElement.scrollWidth<=window.innerWidth+1&&nodes.length===3&&nodes.every((r,i)=>
       r.left>=box.left-2&&r.right<=box.right+2&&r.top>=box.top-2&&r.bottom<=box.bottom+2&&
       !overlap(r,copy)&&nodes.slice(i+1).every(o=>!overlap(r,o)))};
    }"""); assert geometry['ok'],geometry
    if quote_loop:
        page.wait_for_function('waitQuotes.length>=13',timeout=65000)
        quotes=page.evaluate("""async()=>{
         const css=[...document.querySelectorAll('link[rel=stylesheet]')].find(e=>new URL(e.href).pathname.endsWith('/loading-overlay.css'));
         const js=new URL(css.href);js.pathname=js.pathname.replace(/\\.css$/,'.js');
         return (await import(js.href)).WAITING_LINES;
        }""")
        observed=page.evaluate('waitQuotes.slice(0,13)')
        assert len(quotes)==12 and [q[0] for q in observed]==quotes+[quotes[0]],observed
        assert all(4650<b[1]-a[1]<5350 for a,b in zip(observed,observed[1:])),observed
        print(json.dumps({'publicQuoteCount':len(quotes),'firstLineReturned':True,'cycleMs':round(observed[-1][1]-observed[0][1])}),flush=True)
    expand.click()
    end.click()
    assert layer.evaluate("e=>e.classList.contains('wait-layer--ending')||e.hidden")
    expect(layer).to_be_hidden(timeout=800)
    audio=page.evaluate(AUDIO)
    assert len(audio)==1 and audio[0]['time']>original['time']+5 and not audio[0]['paused']
    assert audio[0]['src']==original['src'] and audio[0]['loads']==original['loads'] and audio[0]['pauses']==original['pauses']
    start.click()
    expect(layer).to_be_visible(timeout=5000)
    toggle.click()
    page.wait_for_function('probe[0].audio.paused')
    end.click();expect(layer).to_be_hidden(timeout=800)
    assert page.evaluate('probe[0].audio.paused')
    start.click();expect(layer).to_be_visible(timeout=5000)
    l('[data-action="ui4-case:phone"]').click()
    expect(l('[data-ui4-case=phone]')).to_be_visible()
    expect(layer).to_have_count(0)
    assert page.evaluate("!document.querySelector('link[href*=studio-waiting]')")
    selector.click();expect(start).to_be_enabled()
    expect(layer).to_be_hidden()
    start.click()
    gallery=l('[data-studio-tab=animations]')
    has_gallery=bool(gallery.count())
    if has_gallery:
        gallery.click()
        expect(l('iframe[title="2D 動畫播放器"]')).to_be_visible()
        expect(layer).to_have_count(0)
    special.click()
    expect(start).to_be_enabled()
    end_state=l('[data-wait-end]')
    expect(end_state).to_be_disabled()
    l('[data-studio-tab=music]').click()
    tracks=l('[data-action^="music-preview-track:"]')
    expect(tracks).to_have_count(7)
    for track in tracks.evaluate_all('es=>es.map(e=>e.dataset.action.split(":")[1])'):
        assert ctx.request.head(base+'/preview/web/assets/music/'+track+'.ogg').ok
    assert not errors,errors
    ctx.close()
    return {'size':[w,h],'showMs':round(elapsed),'schoolBefore':original['time'],
            'schoolAfter':audio[0]['time'],'volume':audio[0]['volume'],'jsErrors':errors,'galleryCleanup':has_gallery}

def check_neighbors(browser):
    context=browser.new_context()
    p=context.new_page()
    try:
        for path,target in [('preview/','h1'),('stories/','#search')]:
            assert p.goto(base+'/'+path,wait_until='domcontentloaded').ok
            expect(p.locator(target).first).to_be_visible(timeout=30000)
        # Use Chromium's actual navigation (and its proxy/TLS settings), not
        # the separate API transport; a redirect followed by a 404 is a fail.
        retired=p.goto(base+'/loading-test/',wait_until='domcontentloaded')
        assert retired and retired.status==404 and not retired.request.redirected_from
        print(json.dumps({'neighbors':['preview','stories'],'retiredHTTP':retired.status}),flush=True)
    finally:
        context.close()

with sync_playwright() as pw:
    options={'proxy':{'server':os.environ['HTTPS_PROXY']}} if args.proxy else {}
    browser=pw.chromium.launch(executable_path=args.chromium,args=['--no-sandbox','--disable-dev-shm-usage','--autoplay-policy=user-gesture-required'],**options)
    print(json.dumps({'chromium':browser.version},ensure_ascii=False),flush=True)
    if not args.neighbors_only:
        for width,height in SIZES:
            print(json.dumps(check(browser,width,height),ensure_ascii=False),flush=True)
    if args.neighbors or args.neighbors_only:
        check_neighbors(browser)
