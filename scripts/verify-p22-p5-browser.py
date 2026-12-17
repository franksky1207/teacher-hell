"""Chromium P22/P5 integration. Set P22_BUILD to the engineering dist,
P22_FIXTURES to a directory containing the natural P5-002 start.v3.json
(set P22_BEFORE_DRAW=1 when the fixture is before the formal draw)
(see the P5/P-22 reports), and optionally CHROMIUM_BIN.
Uses the real game, Worker and IndexedDB; does not synthesize world state.
"""
from pathlib import Path
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from threading import Thread
from tempfile import TemporaryDirectory
from playwright.sync_api import sync_playwright, expect
import os,json
root=Path(os.environ['P22_FIXTURES']).resolve()
class Quiet(SimpleHTTPRequestHandler):
 def log_message(self,*a):pass
server=ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=str(Path(os.environ['P22_BUILD']).resolve())))
Thread(target=server.serve_forever,daemon=True).start()
base=f'http://127.0.0.1:{server.server_port}/'
inj="""(()=>{window.p5audit=[];window.animationWrites=[];
 const set=Storage.prototype.setItem;
 Storage.prototype.setItem=function(k,v){
   if(k.startsWith('teacher-hell:career-animation:v1:'))animationWrites.push([k,JSON.parse(v)]);
   return set.call(this,k,v);
 };
 window.NativeSaveWorker=window.Worker;
 window.Worker=class extends NativeSaveWorker{
   constructor(url,opts){super(url,opts);if(String(url).includes('progress-worker'))window.p5WorkerUrl=String(url);
   }
   postMessage(data,...args){
    if(data?.request){
     window.p5audit.push({id:data.request.id,revision:data.request.expectedRevision,operations:data.request.operations});
    }
    return super.postMessage(data,...args);
   }
 };
 try{localStorage.setItem('teacher-hell:daily-animation-enabled:v1','false')}catch{}
})()"""
inspect="""async slot=>{
 const w=new NativeSaveWorker(p5WorkerUrl,{type:'module'});
 const p=new Promise(resolve=>w.onmessage=e=>resolve(e.data));w.postMessage({slot});const result=await p;w.terminate();
 if(!result.ok)throw Error(result.message);
 const {world}=result.record.payload, runtime=world.extensions['teacher-hell/world'];
 const bytes=new TextEncoder().encode(JSON.stringify(result.record.payload));
 const digest=[...new Uint8Array(await crypto.subtle.digest('SHA-256',bytes))].map(b=>b.toString(16).padStart(2,'0')).join('');
 return {digest,revision:runtime.revision,position:world.position,marked:runtime.commits.filter(r=>r.id.includes('p5-transition-v1')).map(r=>r.id),
  legacy:runtime.commits.filter(r=>r.id.includes('p03-transition')).length};
}"""
with TemporaryDirectory(prefix='p5i-browser-') as td,sync_playwright() as pw:
 c=pw.chromium.launch_persistent_context(td,executable_path=os.environ.get('CHROMIUM_BIN'),args=['--no-sandbox','--disable-dev-shm-usage'],viewport={'width':1280,'height':800})
 c.add_init_script(inj); p=c.pages[0]; errors=[]; p.on('pageerror',lambda e:errors.append(str(e))); alerts=[]
 def dialog(d):
  if d.type=='alert': alerts.append(d.message)
  d.accept()
 p.on('dialog',dialog)
 p.goto(base,wait_until='domcontentloaded',timeout=60000)
 def click(k):p.locator(f'[data-action="{k}"]').first.click(timeout=60000)
 def imp(filename,slot):
  click('slots'); card=p.locator('.ui4-slot-card').nth(slot-1)
  b=card.locator(f'[data-action="import:{slot}"]')
  if not b.is_visible(): card.locator('summary').first.click(timeout=10000)
  with p.expect_file_chooser() as f: b.click(timeout=15000)
  f.value.set_files(str(root/(filename+'.v3.json')))
  expect(p.get_by_text('存檔匯入成功',exact=True)).to_be_visible(timeout=120000)
  click('close');click(f'load:{slot}')
 story=p.locator('[data-p-career] .story-view')
 imp('start',1)
 if os.environ.get('P22_BEFORE_DRAW'):
  title=p.locator('[data-story-title-reveal]')
  expect(title).to_be_visible(timeout=180000)
  expect(title.locator('h1')).to_have_text(os.environ['P22_TEACHER_TITLE'])
  assert story.count()==1 and story.locator('xpath=ancestor::main').evaluate('e=>e.inert')
  draft_count=p.evaluate('p5audit.length')
  title.get_by_role('button',name='略過標題').click()
  expect(title).to_have_count(0)
  assert p.evaluate('p5audit.length')==draft_count
 expect(story).to_be_visible(timeout=120000)
 assert p.locator('[data-p5-transition]').count()==0
 tag=lambda: [e for e in p.evaluate('p5audit') if 'p5-transition-v1' in e['id']]
 for _ in range(30):
  control=p.locator('[data-p-career] :is([data-story-action="finish"],[data-story-action="next"]):enabled').first
  expect(control).to_be_visible(timeout=25000)
  action=control.get_attribute('data-story-action')
  before=p.locator('main.game').get_attribute('data-revision')
  control.click(timeout=15000)
  if action=='finish':break
  p.wait_for_function("r=>document.querySelector('main.game')?.dataset.revision!==r",arg=before,timeout=35000)
 else: raise AssertionError('no finish')
 panel=p.locator('[data-action="panel-settlement-close"]').first
 expect(panel).to_be_visible(timeout=55000);panel.click()
 layer=p.locator('.career-animation-layer')
 expect(layer).to_be_visible(timeout=65000)
 assert not tag() and p.locator('[data-p5-transition]').count()==0
 frame=layer.locator('iframe').element_handle().content_frame()
 frame.wait_for_function("careerPhase==='playing' && time>clipStart+.1")
 assert frame.evaluate("menu.value==='B02' && !document.querySelector('input,output,#skip')")
 original=p.evaluate(inspect,1)
 replay_counts=p.evaluate('()=>[p5audit.length,animationWrites.length]')
 assert replay_counts[1]>0
 identity=frame.evaluate("()=>[menu.value,versionData.date,variant,clipStart,clipEnd,shots.map(s=>s.bg)]")
 for _ in range(2):
  frame.wait_for_selector('#continue',timeout=45000)
  p.wait_for_timeout(450)
  assert frame.evaluate("time===clipEnd && !clock && careerPhase==='ended'")
  assert frame.evaluate("Array.from(document.querySelectorAll('button:not([hidden])'),e=>e.textContent).join('|')==='重播|繼續遊戲'")
  assert p.evaluate('()=>[p5audit.length,animationWrites.length]')==replay_counts and not tag()
  assert p.locator('[data-p5-transition]').count()==0
  frame.click('#again')
  assert frame.is_hidden('#continue') and frame.is_hidden('#again')
  assert frame.evaluate("()=>[menu.value,versionData.date,variant,clipStart,clipEnd,shots.map(s=>s.bg)]")==identity
 frame.wait_for_selector('#continue',timeout=45000)
 assert p.evaluate(inspect,1)==original and p.evaluate('()=>[p5audit.length,animationWrites.length]')==replay_counts and not tag()
 p.evaluate("""()=>{const e=document.querySelector('.career-animation-layer iframe').contentDocument.querySelector('#continue');e.click();e.click();}""")
 expect(layer).to_have_count(0,timeout=35000)
 assert p.evaluate('animationWrites.length')==replay_counts[1]+1
 print('P5-002 B02 complete, two replays; same clip and durable revision; double continue accepted once',flush=True)
 n=p.locator('[data-p5-transition] [data-narration-copy]')
 # P5's two protected formal activity slots remain player-controlled.
 for expected in ('p6','p7'):
  g=p.locator('[data-action="progress"]').first
  expect(g).to_be_visible(timeout=40000)
  expect(p.locator('main.game .top')).to_contain_text('第 '+expected[1:]+' 節')
  before=p.locator('main.game').get_attribute('data-revision')
  g.click()
  p.wait_for_function("r=>document.querySelector('main.game')?.dataset.revision!==r",arg=before,timeout=45000)
 expect(n).to_contain_text('教師節活動結束了，課表和備課進度可不會跟著放假。',timeout=90000)
 assert p.locator('[data-action="progress"]').count()==0
 # Force actual blur: background tab cannot submit while narration is pending.
 p.evaluate("Object.defineProperty(document,'hasFocus',{value:()=>false,configurable:true}); window.dispatchEvent(new Event('blur'));")
 p.wait_for_timeout(3700)
 assert not tag(),tag()
 p.evaluate("delete document.hasFocus;window.dispatchEvent(new Event('focus'));")
 expect(n).to_contain_text('教師節活動結束了，課表和備課進度可不會跟著放假。',timeout=45000)
 p.wait_for_function("p5audit.filter(r=>r.id.includes('p5-transition-v1')).length===1",timeout=60000)
 expect(n).to_have_count(0,timeout=90000)
 assert tag()[0]['operations']==[{'type':'school-action','activity':'automatic'}] and tag()[0]['revision']==1377
 # No more routine clicks. The P21 owner handles empty tail slots one by one.
 q=p.locator('[data-time-boundary="day"]')
 expect(q).to_contain_text('進入下一天',timeout=55000)
 expect(p.locator('main.game')).to_contain_text('2026-09-24')
 assert len(tag())==1
 assert p.locator('[data-action="confirm-time-boundary"]').count()==1
 assert p.locator('[data-action="progress"]').count()==0
 end=p.evaluate(inspect,1)
 assert len(end['marked'])==1 and end['position']['date']=='2026-09-24' and end['legacy']==0 and not errors and not alerts,(end,errors,alerts)
 if os.environ.get('P22_BEFORE_DRAW'):
  p.evaluate("()=>{const e=document.querySelector('[data-action=confirm-time-boundary]');e.click();e.click();}")
  expect(p.locator('.calendar-reveal')).to_contain_text('9 月 25 日',timeout=55000)
  assert [r['revision'] for r in p.evaluate('p5audit') if r['revision']==end['revision']]==[end['revision']]
 print(json.dumps({'chromium':c.browser.version,'lastSlot':end,'scene':identity,'replays':2,'scope':'natural V3 fixture, real game, Worker and IndexedDB','errors':errors},ensure_ascii=False),flush=True)
