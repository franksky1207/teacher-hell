"""Formal small Chromium: actual cross-tab writes, projection parity and disposal.
No player database, history rewrite, fake terminal slot or gameplay date jump."""
import argparse
import json
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from playwright.sync_api import sync_playwright, expect

p=argparse.ArgumentParser(description=__doc__)
p.add_argument('--dist',type=Path,required=True)
p.add_argument('--chrome',required=True)
p.add_argument('--receipt',type=Path,required=True)
a=p.parse_args()
class Quiet(SimpleHTTPRequestHandler):
 def log_message(self,*_):pass
 def do_GET(self):
  if self.path!='/controlled-lease-expiry.js':return super().do_GET()
  # Accelerate only this isolated small fixture's scheduled eviction, not the
  # clock or any timers/operations in the real 30s and 120s performance case.
  source=b"const timer=self.setTimeout.bind(self);self.setTimeout=(fn,ms,...args)=>timer(fn,ms===300000?1200:ms,...args);await import('/web/progress-worker.js');self.postMessage({ready:true});"
  self.send_response(200);self.send_header('Content-Type','text/javascript')
  self.send_header('Content-Length',str(len(source)));self.end_headers();self.wfile.write(source)

class TestServer(ThreadingHTTPServer):
    request_queue_size=64
    def handle_error(self,request,address):
        kind=__import__('sys').exc_info()[0]
        if kind not in (BrokenPipeError,ConnectionResetError):super().handle_error(request,address)


server=TestServer(('127.0.0.1',0),partial(Quiet,directory=a.dist.resolve()))
Thread(target=server.serve_forever,daemon=True).start()
origin=f'http://127.0.0.1:{server.server_port}'
checks=[]
def check(value,label):
 assert value,label
 checks.append(label)

with sync_playwright() as pw:
 browser=pw.chromium.launch(executable_path=a.chrome,args=['--no-sandbox','--disable-dev-shm-usage'])
 ctx=browser.new_context(viewport={'width':1366,'height':820},service_workers='block',reduced_motion='reduce')
 ui=ctx.new_page();control=ctx.new_page();errors=[]
 for pg in [ui,control]:
  pg.on('pageerror',lambda e: errors.append(type(e).__name__))
  pg.on('dialog',lambda d:d.accept() if d.type=='confirm' else d.dismiss())
 control.goto(origin+'/manifest.json')
 data=control.evaluate(r"""async()=>{
  const {createIndexedDBStorage}=await import('/src/storage/indexeddb.js');
  const {createIntegratedDirectOpening}=await import('/src/runtime/opening.js');
  const {createDirectAbilityDraft}=await import('/src/player/direct-ability-draft.js');
  const {createSave,encodeSave}=await import('/src/storage/format.js');
  const {projectNotebookAcademicsFromStoredWorld,storedAcademicReadingContext,projectStoredAcademicReading}=await import('/web/notebook-academics.js');
  const seed=26006,difficulty='normal';
  const world=createIntegratedDirectOpening({seed,difficulty,subject:'數學',careerKey:'phase26f-reading-safety',taipeiDate:'2026-12-13',abilityDraft:createDirectAbilityDraft(seed,difficulty)});
  const save=createSave(world,world);
  const setup=createIndexedDBStorage({factory:indexedDB,namespace:'test',testId:'preview-no-events'});
  const [one,two]=await Promise.all([setup.write(1,save,null),setup.write(2,save,null)]);
  const checked=await setup.read(1,{readView:true});
  const w=checked.payload.world,source=encodeSave(checked.payload),packed=storedAcademicReadingContext(w,null);
  const same=(x,y)=>JSON.stringify(x)===JSON.stringify(y);
  const result={
   equalToken:same(one.token,two.token),
   equalPhysical:same((await setup.inspect(1,{readView:true})).authority,checked.authority),
   strictOverview:same(projectStoredAcademicReading(packed),projectNotebookAcademicsFromStoredWorld(w,null,null,{player:true})),
   strictClass:same(projectStoredAcademicReading(packed,null,null,true),projectNotebookAcademicsFromStoredWorld(w,null,null,{summary:true})),
   unpublished:projectStoredAcademicReading(packed,null,null,true).exams.every(e=>!e.published&&e.rows.length===0),
   detached:source===encodeSave(checked.payload)
  };
  try{storedAcademicReadingContext(world,null);result.durableBrand=false;}catch(error){result.durableBrand=error.code==='UNVERIFIED_VIEW';}
  window.fixture={opening:world,source,token:one.token};
  await setup.close();
  return result;
 }""")
 for label,value in data.items():check(value,label)
 ui.goto(origin)
 def action(n):ui.locator('[data-action="'+n+'"]').click(timeout=20000)
 action('slots')
 expect(ui.locator('.ui4-slot-card')).to_have_count(3)
 action('load:1')
 expect(ui.locator('main.game')).to_be_visible()
 # 25-B may mount the opening animation. Skip only the real available UI.
 skip=ui.get_by_role('button',name='略過動畫')
 if skip.is_visible():skip.click()
 # The opening tutorial can prevent optional notebook navigation; the
 # production Worker still reads the actual slot (UI may show the opening).
 check(ui.evaluate('!!document.querySelector("main.game")'),'formal main UI opened slot 1')
 r=control.evaluate(r"""async()=>{
  const worker=new Worker('/web/progress-worker.js',{type:'module'});
  window.ask=message=>new Promise(resolve=>{
   const recv=event=>resolve(event.data);worker.addEventListener('message',recv,{once:true});worker.postMessage(message);
  });
  const first=await ask({slot:1,cacheRead:true});
  const t=first.record.token,f=first.record.authority;
  const teacher=await ask({slot:1,view:'teacher',token:t,authority:f});
  const sameView=await ask({slot:1,view:'teacher',token:t,authority:f});
  const cross=await ask({slot:2,view:'teacher',token:t,authority:f});
  const invalid=await ask({slot:2,view:'academic-context',token:t,authority:f});
  return {authority:!!f, resident:teacher.reading?.mode==='resident',compact:sameView.reading?.mode==='compact',
   crossSlotStrict:cross.reading?.mode==='strict',privateContextRejected:invalid.ok===false};
 }""")
 for label,value in r.items():check(value,label)
 # Second independent tab commits through formal Worker. This emits only
 # a same-namespace slot hint; the open game must verify actual IDB metadata.
 changed=control.evaluate(r"""async()=>{
  const {source,token}=fixture;
  return ask({slot:1,import:source,expectedToken:token,confirmed:true});
 }""")
 check(changed['ok'],'second tab formal import commits')
 expect(ui.get_by_role('alert').filter(has_text='此存檔已在其他分頁更新')).to_be_visible(timeout=12000)
 check(ui.locator('main.game').count()==0,'stale visible career removed without player interaction')
 details=control.evaluate(r"""async()=>{
  const {createIndexedDBStorage}=await import('/src/storage/indexeddb.js');
  const {encodeSave}=await import('/src/storage/format.js');
  const store=createIndexedDBStorage({factory:indexedDB,namespace:'test',testId:'preview-no-events'});
  const old=fixture.token;
  const stale=await ask({slot:1,view:'teacher',token:old});
  const oldWrite=await ask({slot:1,import:fixture.source,expectedToken:old,confirmed:true});
  const [now,other,empty]=await Promise.all([store.read(1),store.read(2),store.inspect(3)]);
  const result={viewStale:stale.code==='STALE',casRejectsOld:oldWrite.code==='STALE',generationAdvanced:now.token.generation===old.generation+1,
   retainsRevision:now.token.revision===old.revision,slotTwoUnaffected:other.token.generation===old.generation,
   slotThreeEmpty:empty.token===null,exact:encodeSave(now.payload)===fixture.source&&encodeSave(other.payload)===fixture.source};
  await store.close();return result;
 }""")
 for label,value in details.items():check(value,label)
 physical=control.evaluate(r"""async()=>{
  const first=await ask({slot:2,cacheRead:true}),{token,authority}=first.record;
  const seed=await ask({slot:2,view:'teacher',token,authority});
  if(!seed.ok)throw Error('Cannot install genuine cached view in slot 2');
  const db=await new Promise((ok,bad)=>{
   const idb=indexedDB.open('teacher-hell:test:preview-no-events:v1:slot2',1);
   idb.onsuccess=()=>ok(idb.result);idb.onerror=()=>bad(idb.error);
  });
  let original;
  async function modify(f){
   await new Promise((ok,bad)=>{
    const tx=db.transaction('state','readwrite'),store=tx.objectStore('state'),get=store.get('save');
    get.onsuccess=()=>store.put(f(get.result),'save');
    tx.oncomplete=ok;tx.onabort=()=>bad(tx.error);
   });
  }
  try{
   await modify(header=>{
    original=header;
    return {...header,sha256:(header.sha256[0]==='0'?'1':'0')+header.sha256.slice(1)};
   });
   const corrupt=await ask({slot:2,view:'teacher',token,authority});
   const rejected=corrupt.code==='CORRUPT'&&!Object.hasOwn(corrupt,'projection');
   await modify(()=>original);original=null;
   const recovered=await ask({slot:2,cacheRead:true});
   return {rejectsCorruptedPhysicalHeadWithUnchangedToken:rejected,
    recoversAfterTestHeaderRestored:recovered.ok&&JSON.stringify(recovered.record.authority)===JSON.stringify(authority)};
  }finally{if(original)await modify(()=>original);db.close();}
 }""")
 for label,value in physical.items():check(value,label)
 expired=control.evaluate(r"""async()=>{
  const worker=new Worker('/controlled-lease-expiry.js',{type:'module'});
  const ask=data=>new Promise((resolve,reject)=>{
   const timer=setTimeout(()=>{cleanup();reject(Error('expiry fixture worker did not reply'));},15000);
   const cleanup=()=>{clearTimeout(timer);worker.removeEventListener('message',recv);worker.removeEventListener('error',fail);};
   const recv=e=>{cleanup();resolve(e.data);};
   const fail=()=>{cleanup();reject(Error('expiry fixture worker failed'));};
   worker.addEventListener('message',recv);worker.addEventListener('error',fail);
   if(data)worker.postMessage(data);
  });
  try{
   if(!(await ask()).ready)throw Error('expiry worker did not initialize');
   const first=await ask({slot:2,cacheRead:true}),{token,authority}=first.record;
   const a=await ask({slot:2,view:'teacher',token,authority});
   const warm=await ask({slot:2,view:'teacher',token,authority});
   await new Promise(r=>setTimeout(r,1400));
   const cold=await ask({slot:2,view:'teacher',token,authority});
   return {controlledLeaseExpiryTriggersStrictRead:warm.reading?.mode==='compact'&&cold.reading?.mode==='strict',
    expiredViewStillExact:JSON.stringify(a.projection)===JSON.stringify(cold.projection)};
  }finally{worker.terminate();}
 }""")
 for label,value in expired.items():check(value,label)
 check(not errors,'no page errors')
 a.receipt.write_text(json.dumps({'browser':browser.version,'checks':checks,'passed':len(checks),'fail':0,'scope':'small legal opening; Chromium UI/two tabs/native IDB; only expiry case accelerates the 300s callback, not the clock or formal reading benchmark'},ensure_ascii=False,indent=2)+'\n')
 ctx.close();browser.close()
server.shutdown()
