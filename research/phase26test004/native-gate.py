"""Native Chromium DB safety and strict-output parity for the isolated validator."""
import argparse, functools, json, threading
from pathlib import Path
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from playwright.sync_api import sync_playwright
p=argparse.ArgumentParser(description=__doc__)
p.add_argument('--dist',required=True);p.add_argument('--chrome',required=True);p.add_argument('--output',required=True,type=Path)
a=p.parse_args()
class Handler(SimpleHTTPRequestHandler):
 def log_message(self,*_):pass
with ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Handler,directory=a.dist)) as server:
 threading.Thread(target=server.serve_forever,daemon=True).start()
 with sync_playwright() as pw:
  browser=pw.chromium.launch(executable_path=a.chrome,args=['--no-sandbox','--disable-dev-shm-usage'])
  page=browser.new_page()
  page.goto(f'http://127.0.0.1:{server.server_port}/health-fixture.json')
  result=page.evaluate(r"""async()=>{
  const [{createIndexedDBStorage},{createStoredSession},{createSave,encodeSave,restoreSave},
    {prepareWorldOperation},{createIntegratedDirectOpening},{createDirectAbilityDraft},{nextProgression}]=await Promise.all([
    import('/src/storage/indexeddb.js'),import('/src/storage/session.js'),import('/src/storage/format.js'),
    import('/src/runtime/transactions.js'),import('/src/runtime/opening.js'),
    import('/src/player/direct-ability-draft.js'),import('/src/runtime/progression.js')]);
  const checks=[],evidence=[],need=(x,m)=>{if(!x)throw Error(m)};
  async function test(name,fn){try{await fn();checks.push({name,ok:true});}
   catch(e){checks.push({name,ok:false,code:e.code??e.name,message:e.message,cause:e.cause?.stack,stack:e.stack});}}
  const reject=async(fn,code)=>{let caught;try{await fn();}catch(e){caught=e;}need(caught&&(!code||caught.code===code),'expected '+code+', got '+(caught?.code??caught?.message));};
  const seed=26006,difficulty='normal';
  const opening=createIntegratedDirectOpening({seed,difficulty,subject:'數學',careerKey:'test002-native-gate',
    taipeiDate:'2026-12-13',abilityDraft:createDirectAbilityDraft(seed,difficulty)});
  const initial=createSave(opening,opening),request=w=>nextProgression(w,{enablePCareer:true,enableTGCareer:true,enableP6:true}).request;
  const id='phase26test002-'+crypto.randomUUID();
  const make=faults=>createIndexedDBStorage({factory:indexedDB,namespace:'test',testId:id,faults});
  const open=db=>createStoredSession(db,1,{transactionSource:true,resident:true});
  let db=make(),s,control=opening,token,first,firstToken,secondWorld;
  const scope=[];
  globalThis.phase26gPerf=(stage,_,fields)=>scope.push({stage,...fields});
  await test('new legal opening is persisted and strict v3 readable',async()=>{
    s=await open(db);const r=await s.initialize(opening);need(r.committed,'opening not committed');token=r.token;
    need(encodeSave((await db.read(1)).payload)===encodeSave(initial),'different saved opening');await db.close();
    db=make();s=await open(db);
  });
  await test('three compiler proposals with actual delta counts and strict byte/receipt parity',async()=>{
    for(let i=0;i<3;i++){
     const q=request(control),reference=prepareWorldOperation(control,q);
     if(i===0){first=q;firstToken=token;}
     const n=scope.length,result=await s.execute(q,{expectedToken:token}),proof=scope.slice(n).filter(x=>x.stage==='experimental-delta-validation');
     need(proof.length===1&&proof[0].oldHistoryValidated===0,'no genuine delta proof');
     need(result.committed&&result.token.revision===token.revision+1&&result.token.generation===token.generation+1,'no durable successor');
     need(JSON.stringify(result.receipt)===JSON.stringify(reference.receipt),'different engine outcome');
     need(await s.export()===encodeSave(createSave(reference.world,opening)),'different portable v3');
     const persisted=scope.slice(n).find(x=>x.stage==='current-persisted');
     need(persisted?.delta&&persisted.bytes>0,'full V3 was prepared for an ordinary write');
     evidence.push({operation:q.operations[0].type,revision:result.token.revision,proof:proof[0],persisted});
     control=reference.world;token=result.token;if(i===1)secondWorld=control;
    }
  });
  await test('native journal reconstructs the exact strict V3 across browser DB connections',async()=>{
    const before=await s.export();
    await db.close();db=make();s=await open(db);
    need(await s.export()===before,'cold checkpoint + deltas differ');
    const empty=await createStoredSession(db,2);
    const review=await empty.reviewImport(before);
    const imported=await empty.import(before,{expectedToken:review.token});
    need(imported.committed&&await empty.export()===before,'cross-slot portable import mismatch');
  });
  await test('exact duplicate with original displayed token does not write',async()=>{
    const b=await db.inspect(1),r=await s.execute(first,{expectedToken:firstToken}),a=await db.inspect(1);
    need(r.duplicate&&JSON.stringify(a)===JSON.stringify(b),'duplicate wrote a new generation');
  });
  await test('mismatched duplicate is rejected',async()=>{
    s=await open(db);await reject(()=>s.execute({...first,expectedRevision:99},{expectedToken:token}),'CONFLICT');
  });
  await test('stale displayed generation cannot change progress',async()=>{
    s=await open(db);await reject(()=>s.execute({...first,id:first.id.replace(/"[^"]+"\]$/,"\"stale-gate\"]")},{expectedToken:firstToken}),'STALE');
    need((await db.inspect(1)).token.generation===token.generation,'stale wrote');
  });
  await test('aborted native write leaves old bytes and generation, reopen can continue',async()=>{
    const rewind=await db.write(1,createSave(secondWorld,opening),token);control=secondWorld;token=rewind.token;
    await db.close();db=make({beforeCommit:({transaction})=>transaction.abort()});s=await open(db);
    const before=await s.export();
    await reject(()=>s.execute(request(control),{expectedToken:token}));
    need((await db.inspect(1)).token.generation===token.generation,'aborted advanced');
    await db.close();db=make();s=await open(db);need(await s.export()===before,'failed write changed data');
    const q=request(control),r=await s.execute(q,{expectedToken:token});
    need(r.committed&&r.token.generation===token.generation+1,'could not recover');
    control=prepareWorldOperation(control,q).world;token=r.token;
  });
  await test('another connection replacement invalidates retained authority',async()=>{
    const peer=make();const r=await peer.write(1,initial,token);
    await reject(()=>s.execute({...first,id:first.id.replace(/"[^"]+"\]$/,"\"peer-gate\"]")},{expectedToken:token}),'STALE');
    need((await peer.inspect(1)).token.generation===r.token.generation,'stale overwrote peer');
    const check=restoreSave(encodeSave((await peer.read(1)).payload));
    need(encodeSave(check)===encodeSave(initial),'reopened slot not exact');
    await peer.close();
  });
  await test('one tail byte change is rejected on cold read without erasing the slot',async()=>{
    const safe=await db.inspect(1);
    const raw=await new Promise((ok,bad)=>{const q=indexedDB.open(db.namespace+':slot1',1);q.onsuccess=()=>ok(q.result);q.onerror=()=>bad(q.error);});
    try{await new Promise((ok,bad)=>{
      const tx=raw.transaction(['state','records'],'readwrite'),st=tx.objectStore('state'),j=tx.objectStore('records'),q=st.get('save');
      q.onsuccess=()=>{const k=q.result.witness,g=j.get(k);g.onsuccess=()=>{const r=g.result;r.body+=' ';j.put(r,k);};};
      tx.oncomplete=ok;tx.onabort=()=>bad(tx.error);
    });}finally{raw.close();}
    await reject(()=>db.read(1),'CORRUPT');
    need((await db.inspect(1)).generation===safe.generation,'corrupt read removed data');
  });
  await db.close();return {checks,evidence};
  }""")
  result['chromium']=browser.version
  browser.close()
a.output.write_text(json.dumps(result,ensure_ascii=False,indent=2)+'\n')
print(json.dumps(result,ensure_ascii=False))
raise SystemExit(1 if any(not r['ok'] for r in result['checks']) else 0)
