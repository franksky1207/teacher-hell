"""Reproduce P27/P28 read-only research using isolated legal V3 and game Worker/IndexedDB."""
import json
import os
from pathlib import Path
from functools import partial
from tempfile import TemporaryDirectory
from threading import Thread
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from playwright.sync_api import sync_playwright, expect

root=Path(os.environ['AUDIT_SITE']).resolve()
release=(json.loads((root/'three-page-release.json').read_text())['releaseId']
         if (root/'three-page-release.json').exists() else '')
phone=os.environ.get('AUDIT_PHONE')=='1'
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
  examRows:m.history.filter(r=>r.type==='academic'&&r.data.input.action==='assess').map(r=>[r.at.date,r.at.slotId,r.data.input.termId,r.data.input.round])};
}"""

def output(**items):print(json.dumps(items,ensure_ascii=False),flush=True)

try:
 with TemporaryDirectory(prefix='p25-ui-',dir=os.environ.get('AUDIT_PROFILE_ROOT')) as profile,sync_playwright() as pw:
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
  fixture=os.environ['AUDIT_V3']
  imp(fixture,1)
  click('load:1')
  mode=os.environ.get('AUDIT_CASE','exam')
  top=p.locator('main.game .top')
  if mode=='exam':
   notice=p.get_by_text('第undefined次段考',exact=True)
   expect(notice).to_be_visible(timeout=90000)
   started=p.evaluate(READ,1)
   assert started['position']['slotId']=='p2' and started['date']=='2026-10-05'
   assert action('progress').inner_text()=='繼續活動／課程'
   assert p.locator('[data-ordinary-line]').count()==0 and not p.evaluate('p25Requests.length')
   btn=action('progress')
   btn.evaluate('node=>{node.click();node.click();}')
   expect(top).to_contain_text('第 3 節',timeout=90000)
   result=p.evaluate(READ,1)
   assert result['revision']==started['revision']+1 and result['position']['slotId']=='p3'
   assert p.evaluate('p25Requests')==[['school-action']]
   assert result['examRows']==started['examRows']
   go();click('slots');click('load:1')
   expect(top).to_contain_text('第 3 節',timeout=90000)
   expect(notice).to_be_visible()
   assert p.evaluate(READ,1)==result
   click('progress');expect(top).to_contain_text('第 4 節',timeout=90000)
   assert not errors and not alerts
   output(case='P27 first exam reproduced in real game: two distinct buttons, double click single write, reload',phone=phone,before=started,reloaded=result)
  else:
   expect(top).to_contain_text('2026-10-07',timeout=90000)
   expect(action('notebook')).to_be_enabled(timeout=90000)
   for _ in range(50):
    if action('notebook-tab:classSummary').count():break
    layer=p.locator('.career-animation-layer').first
    if layer.is_visible():
     frame=p.frame_locator('.career-animation-layer iframe')
     for sel in ['#continue','#career-watch-silent','#play']:
      control=frame.locator(sel).first
      if control.is_visible() and control.is_enabled():
       hit(control);break
    elif p.locator('.calendar-reveal [data-action="skip-date-reveal"]').is_visible():
     click('skip-date-reveal')
    elif not p.locator('.overlay, .operation-status, [data-p-career-auto], [data-tg-career-loading], .story-view').count():
     hit(action('notebook'),timeout=2500)
    p.wait_for_timeout(650)
   click('notebook-tab:classSummary')
   table=p.locator('.phase20-class-summary .notebook-academic-table')
   expect(table).to_be_visible(timeout=90000)
   headers=table.locator('thead th').all_text_contents()
   assert all(x in headers for x in ['體育','音樂','生命教育','加權平均','班級排名','年級排名']),headers
   count=table.locator('tbody tr').count();assert count==40
   assert not errors and not alerts
   saved=p.evaluate(READ,1)
   output(case='P28 published first exam; nonexam subjects actually visible in official roster',phone=phone,headers=headers,rows=count,saved=saved)
  ctx.close()
finally:server.shutdown()
