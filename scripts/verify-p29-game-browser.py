"""Actual formal game UI with authoritative, cold-verified V3 fixture. No player test hook.
P29_BUILD=dist P29_FIXTURES=... CHROMIUM_BIN=... P29_BROWSER=chromium|webkit python scripts/verify-p29-game-browser.py
Not a sealed/public validation unless P29_BUILD is the actual sealed game."""
import json, os, hashlib
from pathlib import Path
from functools import partial
from threading import Thread
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from playwright.sync_api import sync_playwright, expect
base=Path(os.environ.get('P29_BUILD','dist')).resolve()
fixtures=Path(os.environ['P29_FIXTURES']).resolve()
out=Path(os.environ.get('P29_BROWSER_EVIDENCE','/tmp/p29-browser')).resolve();out.mkdir(parents=True,exist_ok=True)
class Handler(SimpleHTTPRequestHandler):
 def log_message(self,*args):pass
server=ThreadingHTTPServer(('127.0.0.1',0),partial(Handler,directory=str(base)))
Thread(target=server.serve_forever,daemon=True).start()
url=f'http://127.0.0.1:{server.server_port}/'
INIT="""(()=>{localStorage.setItem('teacher-hell:student-appearance-auto:v1','false');
 localStorage.setItem('teacher-hell:daily-animation-enabled:v1','false');
 window.NativeWorker=Worker;window.requests=[];
 window.mediaCalls=[];window.mediaElements=[];const originalAudio=window.Audio;
 window.Audio=class extends originalAudio{constructor(src){super(src);mediaElements.push(this)}};
 for(const name of ['play','pause']){const method=HTMLMediaElement.prototype[name];HTMLMediaElement.prototype[name]=function(...args){if(!mediaElements.includes(this))mediaElements.push(this);mediaCalls.push({name,url:this.currentSrc||this.src,time:this.currentTime});return method.apply(this,args)}};
 window.Worker=class extends NativeWorker{
  constructor(url,opts){super(url,opts);if(String(url).includes('progress-worker'))window.workerURL=String(url)}
  postMessage(data,...args){if(data.request)requests.push(data.request.operations.map(x=>x.type));return super.postMessage(data,...args)}
 };
})()"""
if os.environ.get('P29_AUTOPLAY')=='1':INIT=INIT.replace("'teacher-hell:student-appearance-auto:v1','false'","'teacher-hell:student-appearance-auto:v1','true'")
READ="""async()=>{ const worker=new NativeWorker(workerURL,{type:'module'});
 let r;try{r=await new Promise((yes,no)=>{const timer=setTimeout(()=>no(Error('Worker response timeout')),90000);worker.onmessage=e=>{clearTimeout(timer);yes(e.data)};worker.onerror=no;worker.postMessage({slot:1})});}finally{worker.terminate();}
 if(!r.ok)throw Error(r.message);
 const w=r.record.payload.world,m=w.extensions['teacher-hell/world'];
 return {position:w.position,revision:m.revision,rows:m.history.filter(h=>h.type==='student-appearance-v1').map(h=>h.data),
   privateTime:m.history.filter(h=>h.type==='private-time-v1').map(h=>h.data),random:w.random,numeric:w.numeric.receipts.length};
}"""
if os.environ.get('P29_ENGINEERING_READER')=='1':
 # Reuse the project's existing P23 engineering test mechanism. The read
 # path is backed by an exact SHA-256 manifest of the served WebP assets and
 # restricted to the local test origin. A sealed/public run must not use it.
 hashes={str(f.relative_to(base)):hashlib.sha256(f.read_bytes()).hexdigest() for f in (base/'web/assets/private-time').rglob('*.webp')}
 INIT+=''';Object.defineProperty(document,'privateTimeAsset',{value:async(input,{signal}={})=>{
  const u=new URL(input),expected=FILE_MAP[u.pathname.slice(1)];if(!expected||u.origin!==location.origin||u.search||u.hash)return null;
  const response=await fetch(u,{signal,redirect:'error'});if(!response.ok)return null;
  const bytes=await response.arrayBuffer(),digest=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),x=>x.toString(16).padStart(2,'0')).join('');
  return digest===expected?new Blob([bytes],{type:'image/webp'}):null;
 }});'''.replace('FILE_MAP',json.dumps(hashes))
def act(page,key):return page.locator(f'[data-action="{key}"]').first
def route(page,fixture=None):
 assert page.goto(url,wait_until='domcontentloaded',timeout=60000).ok
 page.bring_to_front()
 act(page,'slots').click(timeout=60000)
 if fixture is not None:
  card=page.locator('.ui4-slot-card').first;expect(card).to_be_visible(timeout=120000)
  imp=act(page,'import:1')
  if not imp.is_visible():card.locator('summary').evaluate('node=>node.click()')
  with page.expect_file_chooser() as chooser:imp.click()
  chooser.value.set_files(str(fixtures/fixture))
  expect(page.get_by_text('存檔匯入成功',exact=True)).to_be_visible(timeout=120000)
  page.locator('.phase20-save-import-dialog [data-action="close"]').first.evaluate('n=>n.click()')
 act(page,'load:1').click(timeout=60000)
def appear(page):
 sel=page.locator('main[data-student-appearance] .student-appearance__content')
 expect(sel).to_be_visible(timeout=120000)
 expect(page.locator('main[data-student-appearance] .student-appearance')).to_have_attribute('data-phase','reading',timeout=30000)
 expect(sel.locator('.student-appearance__text')).not_to_be_empty(timeout=30000)
 return sel
def media(page):return page.evaluate('()=>({calls:mediaCalls.slice(),elements:mediaElements.map(a=>({src:a.currentSrc||a.src,time:a.currentTime,paused:a.paused,volume:a.volume}))})')
def collect(page,stage):
 return {'text':stage.locator('.student-appearance__text').inner_text(),
         'identity':stage.locator('.student-appearance__identity').inner_text(),
         'art':stage.locator('canvas[data-story-portrait]').get_attribute('data-story-portrait'),
         'wear':stage.locator('canvas[data-story-portrait]').get_attribute('data-story-wear'),
         'expression':stage.locator('canvas[data-story-portrait]').get_attribute('data-expression')}
def attach_dialog(page):
 page.on('dialog',lambda d:d.accept() if d.type=='confirm' else d.dismiss())
def main():
 browser_type=os.environ.get('P29_BROWSER','chromium')
 with sync_playwright() as pw:
  browser=(pw.chromium.launch(executable_path=os.environ.get('CHROMIUM_BIN'),args=['--no-sandbox','--disable-dev-shm-usage'])
           if browser_type=='chromium' else pw.webkit.launch(headless=True))
  for phone,case in [(False,'failure'),(True,'success')]:
   if os.environ.get('P29_CASE') and os.environ['P29_CASE']!=case:continue
   opts=({'viewport':{'width':390,'height':844},'is_mobile':True,'has_touch':True}
         if phone else {'viewport':{'width':1280,'height':800}})
   ctx=browser.new_context(**opts);ctx.add_init_script(INIT)
   blocked=[]
   if os.environ.get('P29_RESOURCE_FAILURE')=='1':
    def fail_narration(route):blocked.append(route.request.url);route.abort()
    expected_art='student-034' if case=='failure' else 'student-006'
    ctx.route(f'**/{expected_art}-narrations.json',fail_narration)
   p=ctx.new_page();errors=[];attach_dialog(p);p.on('pageerror',lambda e:errors.append(str(e)))
   print('start',browser_type,case,flush=True)
   route(p,case+'-night.json');print('imported',flush=True)
   if os.environ.get('P29_RESOURCE_FAILURE')=='1':
    p.wait_for_function('()=>requests.some(ops=>ops.includes("p29-cancel"))',timeout=120000)
    expect(p.locator('main[data-student-appearance]')).to_have_count(0,timeout=60000)
    expect(p.get_by_role('button',name='進入下一天',exact=True)).to_be_visible(timeout=120000)
    after=p.evaluate(READ);assert len(blocked)==2,blocked
    assert [r['phase'] for r in after['rows']]==['reserved','cancelled'],after['rows']
    assert after['rows'][-1]['reason']=='resource-failed' and after['rows'][-1]['wasDisplayed'] is False
    assert after['position']['date']=='2026-07-20' and after['position']['slotId']=='private'
    assert not p.locator('main[data-student-appearance]').count()
    print(json.dumps({'resourceFailure':True,'blockedRequests':blocked,'rows':after['rows'],'originalPosition':after['position'],'originalBoundaryRestored':True,'noPairConsumed':True},ensure_ascii=False),flush=True)
    ctx.close();continue
   stage=appear(p);print('visible',flush=True);before=p.evaluate(READ);visual=collect(p,stage);audioBefore=media(p)
   assert [r['phase'] for r in before['rows']]==['reserved','displayed'],before['rows']
   print(json.dumps({'checkpoint':'reserved/displayed','receipt':before['rows'],'revision':before['revision']},ensure_ascii=False),flush=True)
   chosen=before['rows'][-1]
   assert visual['art']==chosen['artId'] and visual['wear']==chosen['wear'] and visual['expression']==chosen['expression'],visual
   assert visual['text']==json.loads((base/f'web/assets/characters/students/{chosen["artId"]}/{chosen["artId"]}-narrations.json').read_text())['narrations'][chosen['wear']][chosen['expression']]
   filename=out/f'{browser_type}-{case}-initial.png';p.screenshot(path=str(filename))
   if os.environ.get('P29_AUTOPLAY')=='1':
    expect(p.locator('main[data-student-appearance]')).to_have_count(0,timeout=60000)
    after=p.evaluate(READ);assert [r['phase'] for r in after['rows']]==['reserved','displayed','completed']
    assert after['position']==before['position'] and after['random']==before['random'] and after['numeric']==before['numeric']
    expect(p.get_by_role('button',name='進入下一天',exact=True)).to_be_visible(timeout=30000)
    print(json.dumps({'autoCompletion':True,'browser':browser_type,'case':case,'rows':after['rows'],'media':media(p)},ensure_ascii=False),flush=True)
    ctx.close();continue
   p.wait_for_timeout(1000);assert p.evaluate(READ)==before,'Manual mode unexpectedly completed'
   audioReading=media(p);assert audioReading['calls']==audioBefore['calls'],'Audio playback restarted while reading'
   print(json.dumps({'audioBefore':audioBefore,'audioReading':audioReading},ensure_ascii=False),flush=True)
   route(p);stage=appear(p);print('reload visible',flush=True);assert collect(p,stage)==visual
   reread=p.evaluate(READ);assert reread==before,'Reload should not redraw choice or add a receipt'
   print('reload same journal and selection',flush=True)
   if not phone:
    # A genuine concurrent second page must not create a second display or completion.
    other=ctx.new_page();attach_dialog(other);route(other);print('second tab loaded',flush=True)
    # Focus/ownership handoff may regain the saved display; inspect durable ledger in either case.
    expect(other.locator('main[data-student-appearance]')).to_have_count(1,timeout=90000)
    # Headless Chromium may keep both documents focused. If lock is retained,
    # test genuine owner close + manual retry; never manufacture a blur event.
    retry=other.get_by_role('button',name='重新檢查並繼續',exact=True)
    expect(other.locator('main[data-student-appearance] .student-appearance__content').or_(retry)).to_be_visible(timeout=90000)
    if retry.is_visible():
     assert other.evaluate(READ)==before
     print('second page safely blocked by real owner; closing owner',flush=True)
     p.close();other.bring_to_front();retry.click()
    else:
     expect(p.locator('main[data-student-appearance]')).to_have_count(0,timeout=30000)
     p.close()
    p=other
    stage=appear(p);assert collect(p,stage)==visual
    assert p.evaluate(READ)==before
    print('second tab acquired same saved selection after owner release; journal unchanged',flush=True)
   audioBeforeFinish=media(p)
   button=stage.locator('[data-student-appearance-control="skip"]')
   button.evaluate('n=>{n.click();n.click()}')
   expect(p.locator('main[data-student-appearance]')).to_have_count(0,timeout=60000)
   after=p.evaluate(READ);print('completed',flush=True)
   audioAfterFinish=media(p);assert audioAfterFinish['calls']==audioBeforeFinish['calls'],'Audio playback changed when P29 finished'
   print(json.dumps({'audioBeforeFinish':audioBeforeFinish,'audioAfterFinish':audioAfterFinish},ensure_ascii=False),flush=True)
   assert [r['phase'] for r in after['rows']]==['reserved','displayed','completed']
   assert after['position']==before['position'] and after['random']==before['random'] and after['numeric']==before['numeric']
   print('rapid skip only one completion; formal state and RNG unchanged',flush=True)
   expect(p.get_by_role('button',name='隨機事件',exact=True)).to_be_visible(timeout=30000)
   expect(p.get_by_role('button',name='進入下一天',exact=True)).to_be_visible(timeout=30000)
   p.screenshot(path=str(out/f'{browser_type}-{case}-boundary.png'))
   route(p)
   expect(p.get_by_role('button',name='進入下一天',exact=True)).to_be_visible(timeout=60000)
   assert not p.locator('main[data-student-appearance]').count()
   assert p.evaluate(READ)==after
   assert not errors,errors
   print(json.dumps({'browser':browser_type,'version':browser.version,'phone':phone,'case':case,
      'selection':visual,'initialRevision':before['revision'],'finalRevision':after['revision'],'rows':after['rows'],'screenshot':str(filename),'errors':errors},ensure_ascii=False),flush=True)
   ctx.close()
  browser.close()
try:main()
finally:server.shutdown()
