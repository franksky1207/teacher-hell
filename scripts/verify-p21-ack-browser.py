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
window.NativeSaveWorker=window.Worker;window.commands=[];window.reveals=[];window.dropped=[];
localStorage.setItem('teacher-hell:daily-animation-enabled:v1','false');
window.Worker=class extends NativeSaveWorker{
 constructor(url,options){
   super(url,options);if(String(url).includes('progress-worker'))window.workerURL=String(url);
   EventTarget.prototype.addEventListener.call(this,'message',e=>{
    if(!this.dropCommand||!e.data?.ok)return;
    dropped.push(this.dropCommand);this.dropCommand=null;e.stopImmediatePropagation();
    queueMicrotask(()=>this.dispatchEvent(new MessageEvent('message',{data:{ok:false,code:'UNKNOWN',message:'ACK lost after durable commit'}})));
   },{capture:true});
 }
 postMessage(data,...args){
   if(data?.request){
    commands.push({revision:data.request.expectedRevision,id:data.request.id,ops:data.request.operations});
    const types=data.request.operations.map(op=>op.type).join(',');
    if(types==='campus,finish-slot'||types==='advance-time')this.dropCommand=data.request.id;
   }
   return super.postMessage(data,...args);
 }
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
 expect(btn).to_have_count(1,timeout=90000)
 expect(btn).to_have_text('進入下一天')
 assert not p.locator('[data-action="progress"]').count()
 before=p.evaluate(inspect)
 assert before['revision']==865 and before['position']['date']=='2026-09-05' and before['position']['slotId']=='evening',before
 sent=p.evaluate('commands')
 assert len(p.evaluate('dropped'))==1
 assert len(sent)==1 and sent[0]['ops'][0]['type']=='campus' and sent[0]['ops'][-1]['type']=='finish-slot',sent
 p.wait_for_timeout(1000)
 assert p.evaluate(inspect)==before
 p.reload(wait_until='domcontentloaded');click('slots');click('load:1')
 expect(btn).to_have_count(1,timeout=90000)
 expect(btn).to_have_text('進入下一天')
 assert p.evaluate(inspect)==before and p.evaluate('commands')==[]
 p.evaluate("""()=>{const el=document.querySelector('button[data-action=confirm-time-boundary]');el.click();el.click()}""")
 p.wait_for_function("reveals.some(s=>s.includes('9 月 6 日'))",timeout=60000)
 after=p.evaluate(inspect)
 assert after['revision']==866 and after['position']['date']=='2026-09-06',after
 outcome=p.evaluate('commands')
 assert [x['revision'] for x in outcome if x['ops'][0]['type']=='advance-time']==[865],outcome
 assert len(p.evaluate('dropped'))==1
 assert not errors and not dialogs,(errors,dialogs)
 print(json.dumps({'chromium':b.version,'savedBeforeDayConfirm':before,'afterDoubleClick':after,'finishCommands':sent,'crossDayCommands':outcome,'reveal':p.evaluate('reveals'),'errors':errors},ensure_ascii=False),flush=True)
 b.close()
