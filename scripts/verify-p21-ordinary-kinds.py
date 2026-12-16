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

 kind=os.environ['P21_KIND']
 expected={'P1':'2026-07-25','P3':'2026-09-25','spring':'2027-02-05'}[kind]
 baseline=p.evaluate(inspect)
 btn=p.locator('button[data-action="confirm-time-boundary"]')
 storyBrowsed=[]
 prompted=False
 for _ in range(65):
  if btn.is_visible():break
  for selector in ('[data-story-title-reveal] button','.calendar-reveal button','[data-action="panel-settlement-close"]',
                   '[data-p-career] [data-story-action="finish"]:enabled','[data-p-career] [data-story-action="next"]:enabled'):
   n=p.locator(selector).first
   if n.is_visible() and n.is_enabled():
    if selector.startswith('[data-p-career]'):
     story=p.locator('[data-p-career]').first.get_attribute('data-p-career')
     if not storyBrowsed or storyBrowsed[-1]!=story:storyBrowsed.append(story)
    n.click(timeout=5000);break
  idle=p.locator('button[data-action="progress"]:enabled').first
  if idle.is_visible() and not p.locator('[data-ordinary-line]').count():
   raise AssertionError('Unexpected manually advanced slot: '+idle.inner_text()+': '+p.locator('body').inner_text()[-800:])
  p.wait_for_timeout(350)
 expect(btn).to_have_count(1,timeout=40000)
 expect(btn).to_have_text('進入下一天')
 end=p.evaluate(inspect)
 assert end['position']['date']==expected,end
 sent=p.evaluate('commands')
 assert not errors and not dialogs,(errors,dialogs)
 if kind!='P1':
  assert storyBrowsed and any(x.startswith('P3-') for x in storyBrowsed)
  assert end['count']==baseline['count'],(baseline,end)
 else:
  assert end['count']>=baseline['count']
 print(json.dumps({'chromium':b.version,'kind':kind,'storyBrowsed':storyBrowsed,'baseline':baseline,'end':end,'commands':sent,'errors':errors},ensure_ascii=False),flush=True)
 b.close()
