"""Replay a genuinely completed P story through the game UI.
P25_SITE serves the root of a sealed candidate (or engineering dist); EVENT_V3
comes from p25-p26-fixture.mjs. Run with P25_PHONE=1 for Chromium touch/viewport.
The only test data imported are validated V3 files, never patched world objects.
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
 window.p25Requests=[];
 window.Worker=class extends window.nativeP25Worker{
  constructor(url,opts){super(url,opts);if(String(url).includes('progress-worker'))window.p25WorkerUrl=String(url);}
  postMessage(data,...args){
   if(data?.request)window.p25Requests.push(data.request.operations.map(op=>op.type));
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
  formalFinishes:m.history.filter(r=>r.type==='p-career-complete').length,abilities:n.player.abilities,states:n.teacherStates};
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
  expect(p.locator('main.game')).to_contain_text(os.environ.get('P25_ACTIVITY_DATE','2026-09-24'),timeout=90000)
  if os.environ.get('P25_EXPECT_SLOT'):expect(p.locator('main.game .top')).to_contain_text(os.environ['P25_EXPECT_SLOT'])
  title=p.locator('[data-story-title-reveal]')
  if title.is_visible():hit(title.get_by_role('button',name='略過標題'))
  story=p.locator('[data-p-career] .story-view')
  expect(story).to_be_visible(timeout=90000)
  story_id=p.locator('[data-p-career]').get_attribute('data-p-career')
  assert story_id.startswith(os.environ.get('P25_EXPECT_CATEGORY','P5')+'-')
  if os.environ.get('P25_EXPECT_STORY'):assert story_id==os.environ['P25_EXPECT_STORY']
  before=p.evaluate(READ,1)
  output(case='legal V3 and P story opened',story=story_id,date=before['date'],revision=before['revision'],phone=phone)
  for _ in range(70):
   control=story.locator(':is([data-story-action="next"],[data-story-action="finish"]):enabled').first
   expect(control).to_be_visible(timeout=45000)
   kind=control.get_attribute('data-story-action')
   rev=p.locator('main.game').get_attribute('data-revision')
   hit(control)
   p.wait_for_function('r=>document.querySelector("main.game")?.dataset.revision!==r',arg=rev,timeout=90000)
   if kind=='finish':break
  else:raise AssertionError('actual P story did not finish')
  panel_close=action('panel-settlement-close')
  expect(panel_close).to_be_visible(timeout=90000)
  # The existing mobile panel's top-right close can sit under the music
  # dock. This step makes no claim about that unrelated pointer target.
  if phone:panel_close.press('Enter')
  else:hit(panel_close,90000)
  # The formal animation is separate; close it without accelerating any transaction.
  layer=p.locator('.career-animation-layer')
  if os.environ.get('P25_EXPECT_ANIMATION','1')=='1':expect(layer).to_be_visible(timeout=65000)
  frame=layer.frame_locator('iframe')
  for _ in range(150):
   if not layer.is_visible():break
   end=frame.locator('#continue:visible:enabled')
   if end.is_visible():hit(end);break
   silent=frame.locator('#career-watch-silent:visible:enabled')
   if silent.is_visible():hit(silent)
   p.wait_for_timeout(200)
  expect(layer).to_have_count(0,timeout=45000)
  expect(action('p-career-replay')).to_be_visible()
  boundary=action('confirm-time-boundary')
  if story_id.startswith('P3-'):
   expect(boundary).to_be_enabled(timeout=90000)
  finished=p.evaluate(READ,1)
  assert finished['date']==before['date'] and finished['formalFinishes']==before['formalFinishes']+1,(before,finished)
  if story_id.startswith('P5-') and not boundary.is_visible():
   assert finished['position']==before['position'],(before,finished)
  advance='confirm-time-boundary' if boundary.is_visible() else 'progress'
  output(case='one durable completion',date=finished['date'],revision=finished['revision'],phone=phone)
  writes=p.evaluate('p25Requests.length')
  replay=p.locator('[data-p-career-replay]')
  def open_replay():
   click('p-career-replay')
   expect(replay).to_be_visible()
   expect(replay.locator('.story-page-number')).to_contain_text('1／')
  open_replay()
  next_=replay.locator('[data-story-action="next"]')
  hit(next_)
  hit(replay.locator('[data-story-action="previous"]'))
  expect(replay.locator('.story-page-number')).to_contain_text('1／')
  click('p-career-close-replay')
  expect(replay).to_have_count(0)
  def last_page():
   for _ in range(70):
    if not next_.is_visible():return
    hit(next_)
   raise AssertionError('replay last page not reached')
  open_replay();last_page()
  hit(replay.locator('[data-story-action="finish"]'))
  expect(replay).to_have_count(0)
  expect(action(advance)).to_be_enabled()
  open_replay();last_page()
  # Double activate the same original control to test a stale detached button.
  replay.locator('[data-story-action="finish"]').evaluate('node=>{node.click();node.click();}')
  expect(replay).to_have_count(0)
  expect(action('p-career-replay')).to_be_visible()
  expect(action(advance)).to_be_enabled()
  output(case='last-page exit restored controls',phone=phone)
  assert p.evaluate('p25Requests.length')==writes
  assert p.evaluate(READ,1)==finished
  open_replay()
  go(); click('slots')
  if other:
   click('load:2')
   expect(replay).to_have_count(0)
   latest=p.evaluate(READ,2)
   assert latest['digest']!=finished['digest']
   go();click('slots')
  click('load:1')
  # Reload is another UI session; the prior replay must not reappear.
  expect(action('p-career-replay')).to_be_visible(timeout=90000)
  expect(replay).to_have_count(0)
  assert p.evaluate(READ,1)==finished
  click(advance)
  p.wait_for_function('n=>Number(document.querySelector("main.game")?.dataset.revision)>n',arg=finished['revision'],timeout=90000)
  last=p.evaluate(READ,1)
  assert last['formalFinishes']==finished['formalFinishes'] and not errors and not alerts,(errors,alerts,last)
  output(release=release or 'source',chromium=ctx.browser.version,phone=phone,firstRevision=before['revision'],
   story=story_id,completed=finished,afterReplay=finished,afterContinue=last,unchangedV3=True,otherSlot=bool(other))
  ctx.close()
finally:server.shutdown()
