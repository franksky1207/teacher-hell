"""Chromium/Worker/IndexedDB on a real paused V3.
P21_BUILD=/path/dist P21_FIXTURE=/path/legal.v3.json CHROMIUM_BIN=/path/chromium python3 this-file
"""
from pathlib import Path
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from threading import Thread
from playwright.sync_api import sync_playwright, expect
import os,json

class Quiet(SimpleHTTPRequestHandler):
 def log_message(self,*_): pass

build=Path(os.environ['P21_BUILD']).resolve()
fixture=Path(os.environ['P21_FIXTURE']).resolve()
server=ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=str(build)))
Thread(target=server.serve_forever,daemon=True).start()
base=f'http://127.0.0.1:{server.server_port}/'
inj="""(()=>{
window.NativeSaveWorker=window.Worker;window.commands=[];window.reveals=[];
localStorage.setItem('teacher-hell:daily-animation-enabled:v1','false');
window.Worker=class extends NativeSaveWorker{
 constructor(url,options){super(url,options);if(String(url).includes('progress-worker'))window.workerURL=String(url)}
 postMessage(data,...args){if(data?.request)commands.push({revision:data.request.expectedRevision,id:data.request.id,ops:data.request.operations});return super.postMessage(data,...args);}
};
new MutationObserver(()=>{const reveal=document.querySelector('.calendar-reveal');if(reveal&&!reveals.includes(reveal.textContent))reveals.push(reveal.textContent);}).observe(document,{subtree:true,childList:true});
})()"""
inspect="""async()=>{
 const w=new NativeSaveWorker(workerURL,{type:'module'}),result=await new Promise(resolve=>{w.onmessage=e=>resolve(e.data);w.postMessage({slot:1});});w.terminate();
 if(!result.ok)throw Error(result.message);
 const {world}=result.record.payload,{revision,commits}=world.extensions['teacher-hell/world'];
 return {revision,position:world.position,count:commits.filter(x=>x.id.includes('p03-transition')&&x.id.includes('holiday-evening')).length};
}"""
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM_BIN'),args=['--no-sandbox','--disable-dev-shm-usage'])
 c=b.new_context(viewport={'width':1280,'height':800})
 c.add_init_script(inj)
 p=c.new_page();errors=[];dialogs=[]
 p.on('pageerror',lambda e:errors.append(str(e)))
 def handle(d):
  if d.type=='alert':dialogs.append(d.message)
  d.accept()
 p.on('dialog',handle)
 p.goto(base,wait_until='domcontentloaded')
 def click(key): p.locator('[data-action="'+key+'"]').first.click(timeout=55000)
 click('slots')
 card=p.locator('.ui4-slot-card').first
 imp=card.locator('[data-action="import:1"]')
 if not imp.is_visible():card.locator('summary').first.click(timeout=7000)
 with p.expect_file_chooser() as event:imp.click(timeout=15000)
 event.value.set_files(str(fixture))
 expect(p.get_by_text('存檔匯入成功',exact=True)).to_be_visible(timeout=90000)
 click('close');click('load:1')


 btn=p.locator('button[data-action="confirm-time-boundary"]')
 open=p.locator('[data-action="p-vacation-open"]')
 stories=[]
 for _ in range(85):
  if open.is_visible():break
  for selector in ('[data-story-title-reveal] button','.calendar-reveal button','[data-action="panel-settlement-close"]',
                   '[data-p-career] [data-story-action="finish"]:enabled','[data-p-career] [data-story-action="next"]:enabled',
                   '[data-action="progress"]:enabled'):
   n=p.locator(selector).first
   if n.is_visible() and n.is_enabled() and (not selector.startswith('[data-action="progress"]') or '開始今日校務' in n.inner_text()):
    if selector.startswith('[data-p-career]'):
     story=p.locator('[data-p-career]').first.get_attribute('data-p-career')
     if not stories or stories[-1]!=story:stories.append(story)
    n.click(timeout=5000);break
  p.wait_for_timeout(300)
 expect(open).to_be_visible(timeout=35000)
 if os.environ.get('P21_MODE')=='day':
  expect(btn).to_have_count(1)
  expect(btn).to_have_text('進入下一天')
  before=p.evaluate(inspect)
  p.wait_for_timeout(750)
  assert p.evaluate(inspect)==before and before['position']['date']=='2026-08-17'
  p.evaluate("""()=>{const e=document.querySelector('button[data-action=confirm-time-boundary]');e.click();e.click()}""")
  p.wait_for_function("reveals.some(s=>s.includes('8 月 18 日'))",timeout=65000)
  after=p.evaluate(inspect)
  writes=[o for o in p.evaluate('commands') if before['revision']<=o['revision']<after['revision']]
  assert [v['ops'][-1]['type'] for v in writes[:2]]==['finish-slot','advance-time'],writes
  assert after['position']['date']=='2026-08-18' and not dialogs and not errors,(before,after,dialogs,errors)
  print(json.dumps({'chromium':b.version,'before':before,'after':after,'writes':writes,'stories':stories,'reveal':p.evaluate('reveals')},ensure_ascii=False),flush=True)
  b.close()
  raise SystemExit(0)
 open.click()
 p.locator('[data-vacation-weeks]').fill('2')
 click('p-vacation-start:rest')
 for _ in range(85):
  if btn.is_visible() and btn.inner_text()=='進入下一週':break
  for selector in ('[data-story-title-reveal] button','.calendar-reveal button','[data-action="panel-settlement-close"]',
                   '[data-p-career] [data-story-action="finish"]:enabled','[data-p-career] [data-story-action="next"]:enabled'):
   n=p.locator(selector).first
   if n.is_visible() and n.is_enabled():
    if selector.startswith('[data-p-career]'):
     story=p.locator('[data-p-career]').first.get_attribute('data-p-career')
     if not stories or stories[-1]!=story:stories.append(story)
    n.click(timeout=5000);break
  p.wait_for_timeout(350)
 expect(btn).to_have_count(1,timeout=50000)
 try:expect(btn).to_have_text('進入下一週',timeout=12000)
 except Exception:
  print('stuck',p.locator('body').inner_text()[-2000:],'commands',p.evaluate('commands'),'errors',errors,'dialogs',dialogs,flush=True)
  raise
 assert not p.locator('[data-action="progress"]').count()
 saved=p.evaluate(inspect)
 p.wait_for_timeout(1000)
 assert p.evaluate(inspect)==saved
 p.evaluate("""()=>{const el=document.querySelector('button[data-action=confirm-time-boundary]');el.click();el.click()}""")
 p.wait_for_function('rev=>Number(document.querySelector("main.game")?.dataset.revision)>rev',arg=saved['revision'],timeout=50000)
 after=p.evaluate(inspect)
 assert after['position']['date']>saved['position']['date'],(saved,after)
 ops=p.evaluate('commands')
 assert len([o for o in ops if o['revision']==saved['revision'] and o['ops'][0]['type']=='advance-time'])==1,ops
 assert not errors and not dialogs,(errors,dialogs)
 print(json.dumps({'chromium':b.version,'weekBefore':saved,'weekAfter':after,'stories':stories,'operations':ops},ensure_ascii=False),flush=True)
