"""V5 native authority and portable V3 migration test; isolated local profile only."""
import argparse,functools,gzip,json,shutil,tempfile,threading
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from pathlib import Path
from playwright.sync_api import sync_playwright
q=argparse.ArgumentParser(description=__doc__)
for n in ('dist','chrome','save','requests','out'):q.add_argument('--'+n,type=Path,required=True)
a=q.parse_args();port=42647
r=[json.loads(line) for line in a.requests.read_text().splitlines()]
requests=[x['request'] for x in r if x.get('request') and x['request']['expectedRevision'] in (3616,3617,3618)]
assert [x['expectedRevision'] for x in requests]==[3616,3617,3618]
class Handler(SimpleHTTPRequestHandler):
 def log_message(self,*_):pass
 def end_headers(self):
  self.send_header('Cache-Control','no-store');super().end_headers()
url=f'http://127.0.0.1:{port}'
with tempfile.TemporaryDirectory(prefix='v5-isolated-cas.') as work, ThreadingHTTPServer(('127.0.0.1',port),functools.partial(Handler,directory=a.dist)) as srv:
 threading.Thread(target=srv.serve_forever,daemon=True).start()
 with sync_playwright() as pw:
  def open_page():
   ctx=pw.chromium.launch_persistent_context(work,executable_path=str(a.chrome),args=['--no-sandbox'],service_workers='block')
   pg=ctx.new_page();pg.on('console',lambda m:print(m.text,flush=True));pg.on('requestfailed',lambda req:print('network',req.url,req.failure,flush=True));pg.goto(url+'/health-fixture.json');return ctx,pg
  ctx,pg=open_page()
  fixture=Path(work)/'isolated-input.v3.json'
  with gzip.open(a.save,'rb') as src, fixture.open('wb') as output:shutil.copyfileobj(src,output)
  pg.evaluate("""()=>{const el=document.createElement('input');el.type='file';el.id='isolated-v3';document.body.append(el)}""")
  pg.locator('#isolated-v3').set_input_files(fixture)
  proof=pg.evaluate("""async qs=>{
   const {createIndexedDBStorage}=await import('/src/storage/indexeddb.js');
   const {createStoredSession}=await import('/src/storage/session.js');
   const {prepareVerifiedImport}=await import('/src/storage/verified-import.js');
   const opts={factory:indexedDB,namespace:'player'}, check=(value,name)=>{if(!value)throw Error(name);};
   const old=createIndexedDBStorage({...opts,legacyPages:true});
   const blob=document.getElementById('isolated-v3').files[0];console.log('fixture ready',blob.size);
   const copy=await prepareVerifiedImport(blob);
   console.log('portable validation passed');
   const backup=await old.writeVerified(1,copy.capsule,null,{expectedGeneration:0});
   check(backup.token.revision===3616,'source fixture');console.log('legacy write passed');await old.close();
   const s0=createIndexedDBStorage(opts),base=await s0.inspect(1,{readView:true});
   check(base.generation===1&&base.authority[0]==='legacy-pages','legacy identity retained');
   const slots=await Promise.all([s0.inspect(2),s0.inspect(3)]);
   check(slots.every(x=>x.token===null&&x.generation===0),'slot isolation');
   let fired=false;
   const aborted=createIndexedDBStorage({...opts,faults:{beforeCommit({transaction}){fired=true;transaction.abort();}}});
   const trial=await createStoredSession(aborted,1,{transactionSource:true,resident:true});
   let abortedError;
   try{await trial.execute(qs[0],{expectedToken:base.token});}catch(e){abortedError=e.code??e.name;}
   check(fired&&abortedError==='ABORT'&&!trial.canResume(),'native transaction abort');
   check(JSON.stringify(await s0.inspect(1,{readView:true}))===JSON.stringify(base),'legacy unchanged after abort');
   await aborted.close();
   const dup=await createStoredSession(s0,1,{transactionSource:true,resident:true});
   const migrated=await dup.execute(qs[0],{expectedToken:base.token});
   check(migrated.committed&&migrated.token.revision===3617&&migrated.token.generation===2&&dup.canResume(),'migration and retained source');
   const good=await s0.inspect(1,{readView:true,verifyPages:true});
   check(good.authority[0]===5&&good.summary,'materialized authoritative summary');
   const earlier=await dup.execute(qs[0],{expectedToken:base.token});
   check(earlier.committed&&earlier.duplicate&&earlier.token.generation===2,'lost reply replay');
   // After the replay, use two deliberately parallel resident sessions from
   // the same authoritative native slot; normal CAS must reject one proposal.
   const secondary=createIndexedDBStorage(opts);
   const one=await createStoredSession(s0,1,{transactionSource:true,resident:true});
   const two=await createStoredSession(secondary,1,{transactionSource:true,resident:true});
   const both=await Promise.allSettled([one.execute(qs[1],{expectedToken:good.token}),two.execute(qs[1],{expectedToken:good.token})]);
   const live=await s0.inspect(1,{readView:true});check(live.token.generation===3&&live.token.revision===3618,'one durable winning revision');
   check(both.filter(x=>x.status==='fulfilled'&&x.value.committed&&!x.value.duplicate).length===1,'one committed proposal');
   check(both.some(x=>x.status==='rejected'&&x.reason.code==='STALE'||x.status==='fulfilled'&&x.value.duplicate),'stale peer fenced or safely deduplicated');
   await secondary.close();
   // A real opening replacement uses the complete verified proposal, but
   // reuses unchanged fragments only under an all-row exact preimage fence.
   const t=createIndexedDBStorage(opts);
   const ready=await createStoredSession(t,1,{transactionSource:true,resident:true});
   const db=await new Promise((yes,no)=>{const q=indexedDB.open('teacher-hell:player:v1:slot1');q.onsuccess=()=>yes(q.result);q.onerror=()=>no(q.error);});
   const saved=await new Promise((yes,no)=>{
    const tx=db.transaction(['state','pages'],'readonly'),h=tx.objectStore('state').get('save'),c=tx.objectStore('pages').openCursor();
    let found;
    c.onsuccess=()=>{const cursor=c.result;if(!cursor)return;if(cursor.key===h.result.witness){cursor.continue();return;}found=cursor.value;};
    tx.oncomplete=()=>yes(found);tx.onabort=()=>no(tx.error);
   });
   check(saved?.key,'non-witness physical row chosen');
   async function put(row){
    await new Promise((yes,no)=>{const tx=db.transaction('pages','readwrite');tx.objectStore('pages').put(row,row.key);tx.oncomplete=yes;tx.onabort=()=>no(tx.error);});
   }
   await put({...saved,body:saved.body+' '});
   let fenced;try{await ready.execute(qs[2],{expectedToken:live.token});}catch(e){fenced=e.code;}
   check(fenced==='STALE'&&!ready.canResume(),'unrelated physical preimage fenced');
   const beforeRecovery=await s0.inspect(1,{readView:true});
   check(JSON.stringify(beforeRecovery)===JSON.stringify(live),'failed full fence did not commit');
   await put(saved);db.close();await t.close();
   const ab2=createIndexedDBStorage({...opts,faults:{beforeCommit({transaction}){transaction.abort();}}});
   const review=await createStoredSession(ab2,1,{transactionSource:true,resident:true});
   let reviewAbort;try{await review.execute(qs[2],{expectedToken:live.token});}catch(e){reviewAbort=e.code;}
   check(reviewAbort==='ABORT'&&!review.canResume(),'opening changed but native abort remains atomic');
   check(JSON.stringify(await s0.inspect(1,{readView:true}))===JSON.stringify(live),'aborted opening unchanged');
   await ab2.close();await s0.close();

   return {legacyPages:true,abortedError,legacyUnaffectedByAbort:true,historyContinuity:true,
     duplicateReplay:true,atomicWinner:true,isolatedSlots:true,physicalLayout:live.authority[0],
     revision:live.token.revision,generation:live.token.generation,nonWitnessPreimage:fenced,openingAbort:reviewAbort};
  }""",requests)
  ctx.close()
  ctx,pg=open_page()
  with pg.expect_download(timeout=300000) as event:
   re=pg.evaluate("""async()=>{
     const {createIndexedDBStorage}=await import('/src/storage/indexeddb.js');
     const {blobFromRestoredSave}=await import('/web/save-export-blob.js');
     const s=createIndexedDBStorage({factory:indexedDB,namespace:'player'});
     const current=await s.read(1,{transactionSource:true});await s.close();
     const a=document.createElement('a');a.href=URL.createObjectURL(blobFromRestoredSave(current.payload));a.download='v5-reopened.json';a.click();
     return {revision:current.token.revision,generation:current.token.generation};
   }""")
  assert re=={'revision':3618,'generation':3},re
  import hashlib
  with open(event.value.path(),'rb') as data:proof['portableSha256']=hashlib.file_digest(data,'sha256').hexdigest()
  proof['restarted']=True
  ctx.close()
a.out.write_text(json.dumps(proof,ensure_ascii=False,indent=2)+'\n')
print(json.dumps(proof))
