"""Open a legal V3 via the real game, read a locked evening G story, and cross day.
See verify-p25-p26-browser.py for common P25_SITE/CHROMIUM_BIN settings.
Use P25_EVENT_V3 pointing at the lawful seed 25025 study2 checkpoint.
To generate it with the project's formal planner/reducer:
  P25_ACTIVITY_DATE=2026-10-01 P25_CHECKPOINT=study2 P25_SEED=25025 \
    node scripts/p25-p26-fixture.mjs event /tmp/study2.v3.json
Optional final argument: an earlier compatible lawful V3 checkpoint.
Set CHROMIUM_BIN and P25_SITE (materialized game bundle), then run this script.
The sandbox profile is disposable; never point this at a production save.
"""
import json
import os
from pathlib import Path
from functools import partial
from tempfile import TemporaryDirectory
from threading import Thread
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from playwright.sync_api import sync_playwright, expect

root=Path(os.environ['P25_SITE']).resolve()
release=(json.loads((root/'three-page-release.json').read_text())['releaseId']
         if (root/'three-page-release.json').exists() else '')
phone=os.environ.get('P25_PHONE')=='1'
class Quiet(SimpleHTTPRequestHandler):
 def log_message(self,*_):pass
server=ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=str(root.parent)))
Thread(target=server.serve_forever,daemon=True).start()
url=f'http://127.0.0.1:{server.server_port}/{root.name}/'
INIT="""(()=>{
 localStorage.setItem('teacher-hell:daily-animation-enabled:v1','false');
 localStorage.setItem('teacher-hell:music:v1','{"enabled":false,"volume":0.6}');
 window.nativeP25Worker=Worker;
 window.p25Requests=[]; window.p25Sends=[];
 window.Worker=class extends window.nativeP25Worker{
  constructor(url,opts){super(url,opts);if(String(url).includes('progress-worker'))window.p25WorkerUrl=String(url);}
  postMessage(data,...args){
   if(data?.request){
    window.p25Requests.push(data.request.operations.map(op=>op.type));
    window.p25Sends.push({slot:data.slot,request:data.request,expectedToken:data.expectedToken});
   }
   return super.postMessage(data,...args);
  }
 };
})()"""
READ="""async slot=>{
 const worker=new nativeP25Worker(p25WorkerUrl,{type:'module'});
 let r;
 try{r=await new Promise((yes,no)=>{worker.onmessage=e=>yes(e.data);worker.onerror=no;worker.postMessage({slot});});}
 finally{worker.terminate();}
 if(!r.ok)throw Error(r.message);
 const payload=r.record.payload,w=payload.world,m=w.extensions['teacher-hell/world'];
 const bytes=new TextEncoder().encode(JSON.stringify(payload));
 const digest=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),b=>b.toString(16).padStart(2,'0')).join('');
 const n=w.numeric.evolution.world;
 return {digest,revision:m.revision,position:w.position,date:w.position.date,history:m.history.length,
  octRows:m.history.filter(r=>r.at.date==='2026-10-01').filter(r=>r.type.startsWith('tg-career')||r.type==='slot-complete').map(r=>[r.type,r.at.slotId,r.eventId]),
  lock:m.history.find(r=>r.at.date==='2026-10-01'&&r.type==='tg-career-draw')?.data,abilities:n.player.abilities,states:n.teacherStates};
}"""

def output(**items):print(json.dumps(items,ensure_ascii=False),flush=True)

try:
 with TemporaryDirectory(prefix='p25-ui-',dir=os.environ.get('P25_PROFILE_ROOT')) as profile,sync_playwright() as pw:
  args=dict(pw.devices['iPhone 13']) if phone else {'viewport':{'width':1280,'height':800}}
  args.pop('default_browser_type',None)
  ctx=pw.chromium.launch_persistent_context(profile,executable_path=os.environ['CHROMIUM_BIN'],
   args=['--no-sandbox','--disable-dev-shm-usage'],**args)
  ctx.add_init_script(INIT)
  p=ctx.pages[0]; errors=[];alerts=[]
  p.on('pageerror',lambda e:errors.append(str(e)))
  def dialog(d):
   if d.type=='confirm' and d.message.startswith('匯入生涯'):d.accept()
   else:alerts.append(d.message);d.dismiss()
  p.on('dialog',dialog)
  def go():assert p.goto(url,wait_until='domcontentloaded',timeout=60000).ok
  def action(key):return p.locator(f'[data-action="{key}"]').first
  def hit(node,timeout=45000):(node.tap if phone else node.click)(timeout=timeout)
  def click(key):hit(action(key))
  def imp(v3,slot):
   if not action(f'import:{slot}').count():click('slots')
   card=p.locator('.ui4-slot-card').nth(slot-1)
   a=action(f'import:{slot}')
   if not a.is_visible():hit(card.locator('summary').first)
   with p.expect_file_chooser() as chooser:hit(a)
   chooser.value.set_files(v3)
   expect(p.get_by_text('存檔匯入成功',exact=True)).to_be_visible(timeout=120000)
   import_dialog=p.locator('.phase20-save-import-dialog')
   # Import setup is not a test of the global mobile dialog hit target.
   import_dialog.locator('[data-action="close"]').evaluate('node=>node.click()')
   expect(import_dialog).to_have_count(0)
  go()
  if release:
   hit(p.locator('.player-download [data-start]'),60000)
   p.wait_for_function('(id)=>document.documentElement.dataset.releaseId===id&&!!document.querySelector("[data-action=slots]")',arg=release,timeout=360000)
   assert p.evaluate('navigator.serviceWorker.controller?.scriptURL')==url+'player-resource-sw.js'
  if phone:assert p.evaluate('document.documentElement.dataset.gameDevice')=='phone'
  other=os.environ.get('P25_OTHER_V3')
  if other:imp(other,2)
  imp(os.environ['P25_EVENT_V3'],1)
  click('load:1')
  if release:expect(p.locator('html')).to_have_attribute('data-release-id',release)
  expect(p.locator('main.game .top')).to_contain_text('晚自習第 2 節',timeout=90000)
  expect(action('tg-career-start')).to_be_enabled(timeout=60000)
  expect(action('progress')).to_have_count(0)
  first=p.evaluate(READ,1)
  output(stage='G0168 pending after study1',phone=phone,revision=first['revision'])
  assert first['revision']==1360 and first['date']=='2026-10-01'
  assert [row['storyId'] for row in first['lock']['selected'] if row['slotId'].startswith('study')]==['G0168']
  assert ['slot-complete','study1',None] in first['octRows']
  def reopen():
   go()
   click('slots');click('load:1')
  reopen()
  expect(action('tg-career-start')).to_be_enabled(timeout=90000)
  assert p.evaluate(READ,1)==first
  click('tg-career-start')
  story=p.locator('[data-tg-career="G0168"]')
  expect(story.locator('[data-story-action="next"]')).to_be_visible(timeout=60000)
  p.locator('[data-story-title-reveal]').wait_for(state='hidden',timeout=15000)
  expect(p.locator('main.game.game--story.game--active-dialogue')).to_have_count(1)
  expect(p.locator('main.game .top')).to_contain_text('2026-10-01')
  expect(p.locator('main.game .top')).to_contain_text('晚自習第 2 節')
  assert p.evaluate("Array.from(document.styleSheets).some(sheet=>/[/]story-view(?:[.]r-[a-f0-9]+)?[.]css$/.test(new URL(sheet.href ?? location.href).pathname))")
  hit(story.locator('[data-story-action="next"]'))
  started=p.evaluate(READ,1)
  assert started['revision']==first['revision']+1
  expect(p.locator('main.game')).to_have_attribute('data-revision',str(started['revision']))
  # Make a NEW operation ID but retain the exact old CAS token from the
  # genuine start. The independent native Worker must reject it as stale.
  rejected=p.evaluate("""async () => {
   const sent = p25Sends.find(x=>x.request.operations.some(op=>op.type==='tg-career-start'));
   if(!sent || !sent.expectedToken)throw Error('no authoritative token sent on story entry');
   const worker=new nativeP25Worker(p25WorkerUrl,{type:'module'});
   let timeout;
   try{return await new Promise((resolve,reject)=>{
    timeout=setTimeout(()=>reject(Error('stale reply was not received')),60000);
    worker.onmessage=e=>resolve(e.data);worker.onerror=reject;
    worker.postMessage({...sent,storySourceBase:document.baseURI,
     request:{...sent.request,id:'operation:["p25-real-stale-regression"]'}});
   });}
   finally{clearTimeout(timeout);worker.terminate();}
  }""")
  assert not rejected['ok'] and rejected['code']=='STALE',rejected
  assert p.evaluate(READ,1)==started
  reopen()
  expect(story).to_be_visible(timeout=90000)
  assert p.evaluate(READ,1)==started
  output(stage='G0168 already started after cold reload',phone=phone,revision=started['revision'])
  def until(target):
   for _ in range(80):
    p.wait_for_function("""(target)=>document.querySelector(target)||document.querySelector('[data-tg-career] [data-story-action="next"]')""",arg=target,timeout=45000)
    if p.locator(target).count():return p.locator(target).first
    hit(p.locator('[data-tg-career] [data-story-action="next"]'))
   raise AssertionError(target)
  hit(until('[data-tg-career="G0168"] [data-story-action="select"]'))
  hit(story.locator('[data-story-action="confirm"]'))
  finish=until('[data-tg-career="G0168"] [data-story-action="finish"]')
  finish.evaluate('node=>{node.click();node.click();}')
  expect(story).to_have_count(0,timeout=120000)
  output(stage='G0168 finished',phone=phone)
  boundary=action('confirm-time-boundary')
  # Any remaining routine slots are either P21 auto or their existing controls.
  for _ in range(22):
   if boundary.is_visible():break
   panel=p.locator("[data-panel-settlement] [data-action=panel-settlement-close]")
   if panel.is_visible():
    hit(panel);expect(panel).to_have_count(0,timeout=90000);continue
   if action('tg-career-start').is_visible():
    # The same lawful day lock has an independent private-time G story.
    # It is not a second study event and must not be skipped.
    click('tg-career-start')
    private=p.locator('[data-tg-career="G1479"]')
    expect(private).to_be_visible(timeout=90000)
    p.locator('[data-story-title-reveal]').wait_for(state='hidden',timeout=15000)
    hit(until('[data-tg-career="G1479"] [data-story-action="select"]'))
    hit(private.locator('[data-story-action="confirm"]'))
    hit(until('[data-tg-career="G1479"] [data-story-action="finish"]'))
    expect(private).to_have_count(0,timeout=120000)
    continue
   if action('progress').is_visible() and action('progress').is_enabled():click('progress')
   p.wait_for_timeout(2500)
  expect(boundary).to_be_enabled(timeout=120000)
  settled=p.evaluate(READ,1)
  assert settled['lock']==first['lock']
  for op in ['tg-career-start','tg-career-confirm','tg-career-finish']:
   assert sum(row[0]==op and row[1]=='study2' for row in settled['octRows'])==1
  assert p.evaluate("()=>p25Requests.filter(ops=>ops.includes('tg-career-finish')).length")==2
  assert any(row[:2]==['slot-complete','study3'] for row in settled['octRows'])
  reopen()
  expect(boundary).to_be_visible(timeout=90000)
  assert p.evaluate(READ,1)==settled
  click('confirm-time-boundary')
  expect(p.locator('main.game .top')).to_contain_text('2026-10-02',timeout=90000)
  advanced=p.evaluate(READ,1)
  assert advanced['date']=='2026-10-02' and advanced['lock']==first['lock']
  assert not errors and not alerts,(errors,alerts)
  output(case='G0168 UI after ordinary study1; cold restores, double finish, study3 and next day',phone=phone,before=first,finished=settled,nextDay=advanced['date'])
  ctx.close()
finally:server.shutdown()
