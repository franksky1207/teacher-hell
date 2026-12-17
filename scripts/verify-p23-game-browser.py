"""Stage B formal game Chromium/Worker validation on a test engineering build.
P23_BUILD=dist P23_FIXTURES=<legal V3 fixture directory> CHROMIUM_BIN=<binary> python scripts/verify-p23-game-browser.py
The optional fixture reader is isolated to this test. Do not count it as a sealed candidate.
"""
from pathlib import Path
from functools import partial
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from threading import Thread
from playwright.sync_api import sync_playwright, expect
import hashlib,json,os
dist=Path(os.environ.get('P23_BUILD','dist')).resolve();fixtures=Path(os.environ['P23_FIXTURES']).resolve()
class Quiet(SimpleHTTPRequestHandler):
 def log_message(self,*a):pass
server=ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=str(dist)))
Thread(target=server.serve_forever,daemon=True).start();base=f'http://127.0.0.1:{server.server_port}/'
files={str(f.relative_to(dist)):hashlib.sha256(f.read_bytes()).hexdigest() for f in (dist/'web/assets/private-time').rglob('*.webp')}
fixture_reader='''Object.defineProperty(document,'privateTimeAsset',{value:async(input,{signal}={})=>{
 const u=new URL(input);const key=u.pathname.slice(1),expected=FILE_MAP[key];
 if(!expected||u.origin!==location.origin||u.search||u.hash)return null;
 const r=await fetch(u,{signal,redirect:'error'});if(!r.ok)return null;
 const bytes=await r.arrayBuffer();
 const digest=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),x=>x.toString(16).padStart(2,'0')).join('');
 return digest===expected?new Blob([bytes],{type:'image/webp'}):null;
}});'''.replace('FILE_MAP',json.dumps(files))
observe='''window.audioMembers=[];
const NativeAudio=window.Audio;
window.Audio=class extends NativeAudio{constructor(src){super(src);audioMembers.push(this)}};
const NativeWorker=window.Worker;window.sent=[];
window.Worker=class extends NativeWorker{
 constructor(url,opts){super(url,opts);window.actualWorkerURL=String(url)}
 postMessage(data,...rest){if(data.request)sent.push(data.request.operations[0].type);return super.postMessage(data,...rest);}
};
localStorage.setItem('teacher-hell:daily-animation-enabled:v1','false');
'''
def ck(page,key):page.locator('[data-action="'+key+'"]').first.click(timeout=18000)
def load(page,fixture):
 page.goto(base,wait_until='domcontentloaded')
 ck(page,'slots')
 card=page.locator('.ui4-slot-card').first
 imp=card.locator('[data-action="import:1"]')
 if not imp.is_visible():card.locator('summary').click()
 with page.expect_file_chooser() as take:imp.click()
 take.value.set_files(str(fixtures/fixture))
 expect(page.get_by_text('存檔匯入成功',exact=True)).to_be_visible(timeout=30000)
 page.locator('[data-action="close"]').first.press("Enter");ck(page,'load:1')
def local(page):
 return page.evaluate('''async()=>{ const work=new Worker(actualWorkerURL,{type:'module'});
  const result=await new Promise((ok,bad)=>{work.onmessage=e=>ok(e.data);work.onerror=bad;work.postMessage({slot:1});});work.terminate();
  if(!result?.ok)throw Error(result.message);const w=result.record.payload.world,r=w.extensions['teacher-hell/world'];
  return {revision:r.revision,date:w.position.date,last:r.history.filter(h=>h.type==='private-time-v1').map(h=>h.data),pos:w.position.slotId};
 }''')
def ball(page,phone=False):
 sel=page.locator('.p23-animation-layer canvas');
 expect(sel).to_be_visible(timeout=14000)
 measure=sel.evaluate('c=>({size:[c.width,c.height],box:[c.clientWidth,c.clientHeight],fit:getComputedStyle(c).objectFit})')
 if measure['size']==[300,150]:page.wait_for_function('()=>document.querySelector(".p23-animation-layer canvas")?.width!==300')
 measure=sel.evaluate('c=>({size:[c.width,c.height],box:[c.clientWidth,c.clientHeight],fit:getComputedStyle(c).objectFit})')
 assert measure['size']==([900,1600] if phone else [1600,900]) and measure['fit']=='contain',measure
 return measure
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.environ.get('CHROMIUM_BIN'),args=['--no-sandbox','--disable-dev-shm-usage'])
 for phone,case in [(False,'success'),(True,'failure')]:
  context=b.new_context(**(p.devices['iPhone 13'] if phone else {'viewport':{'width':1280,'height':800}}))
  context.add_init_script(fixture_reader+observe)
  w=context.new_page();errors=[];w.on('pageerror',lambda e:errors.append(str(e)));w.on('dialog',lambda e:e.accept())
  load(w,case+'-night.json')
  expect(w.get_by_role('button',name='隨機事件',exact=True)).to_be_visible(timeout=25000)
  expect(w.get_by_role('button',name='進入下一天',exact=True)).to_be_visible(timeout=25000)
  orig=local(w)
  before=w.evaluate('audioMembers.map(a=>[a.currentSrc,a.currentTime])')
  p23=w.get_by_role('button',name='隨機事件',exact=True);p23.click()
  canvas=ball(w,phone=phone)
  during=w.evaluate('audioMembers.map(a=>[a.currentSrc,a.currentTime])')
  if case=='success':
   watch=w.get_by_role('button',name='觀看動畫',exact=True)
   expect(watch).to_be_visible(timeout=20000)
   assert len(local(w)['last'])==2
   assert not w.get_by_role('button',name='重播',exact=True).count()
   watch.click()
   done=w.get_by_role('button',name='繼續遊戲',exact=True)
   expect(done).to_be_visible(timeout=20000)
   snap=local(w);assert [h['count'] for h in snap['last'] if 'count'in h]==[1]
   w.get_by_role('button',name='重播',exact=True).click()
   expect(done).to_be_visible(timeout=20000)
   snap=local(w);assert [h['count'] for h in snap['last'] if 'count'in h]==[1]
   done.click()
  expect(w.locator('.p23-animation-layer')).to_have_count(0,timeout=18000)
  expect(w.get_by_role('button',name='進入下一天',exact=True)).to_be_visible()
  assert not w.get_by_role('button',name='隨機事件',exact=True).count()
  now=local(w);assert now['date']==orig['date'] and now['pos']==orig['pos']
  steps=w.evaluate('sent')
  assert steps==(['p23-roll','p23-dice-finish','p23-confirm','p23-scene-finish','p23-replay','p23-replay-finish','p23-return'] if case=='success' else ['p23-roll','p23-dice-finish']),steps
  assert not errors,errors
  if before and during:assert before[-1][0]==during[-1][0],(before,during)
  w.get_by_role('button',name='進入下一天',exact=True).click()
  expect(w.locator('.calendar-reveal')).to_be_visible(timeout=10000)
  assert local(w)['date']>orig['date']
  print(json.dumps({'case':case,'canvas':canvas,'steps':steps,'audio':[before,during],'nextDay':local(w)['date'],'chromium':b.version},ensure_ascii=False),flush=True)
  context.close()
