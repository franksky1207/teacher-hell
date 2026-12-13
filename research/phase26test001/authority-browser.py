"""Small native Chromium/IndexedDB tests. Fresh loopback origin; no player files."""
import argparse, functools, json, threading
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from playwright.sync_api import sync_playwright

parser=argparse.ArgumentParser()
parser.add_argument('--chrome',required=True)
parser.add_argument('--output',required=True,type=Path)
a=parser.parse_args()
root=Path(__file__).resolve().parents[2]
class Handler(SimpleHTTPRequestHandler):
 def log_message(self,*_):pass
with ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Handler,directory=root)) as server:
 threading.Thread(target=server.serve_forever,daemon=True).start()
 with sync_playwright() as pw:
  browser=pw.chromium.launch(executable_path=a.chrome,args=['--no-sandbox','--disable-dev-shm-usage'])
  page=browser.new_page()
  page.goto(f'http://127.0.0.1:{server.server_port}/package.json')
  result=page.evaluate(r"""async()=>{
   const [{createIndexedDBStorage},{createStoredSession},{createSave,encodeSave},
     {prepareWorldOperation,prepareWorldDraftForStoredCommit},{runtimeScenario,request}]=await Promise.all([
     import('/src/storage/indexeddb.js'),import('/src/storage/session.js'),import('/src/storage/format.js'),
     import('/src/runtime/transactions.js'),import('/test/support/runtime.js')]);
   const rows=[], suite=async(name,test)=>{try{await test();rows.push({name,ok:true});}
     catch(error){rows.push({name,ok:false,code:error.code??error.name,message:error.message});}};
   const ok=(x,label)=>{if(!x)throw Error(label);};
   const rejected=async(code,f)=>{try{await f();}catch(error){ok(error.code===code,`expected ${code}, got ${error.code??error.message}`);return;}
     throw Error('unexpected acceptance '+code);};
   const w=runtimeScenario(),old=createSave(w,w),q=(tag='26i')=>request(w,tag,[{type:'sample',stream:'events',id:tag,weights:[1,2,3]}]);
   const fixture=async()=>{
     const testId=crypto.randomUUID();const make=faults=>createIndexedDBStorage({factory:indexedDB,namespace:'test',testId,faults});
     const db=make();const result=await db.write(1,old,null);return {db,make,token:result.token};};
   const open=db=>createStoredSession(db,1,{transactionSource:true});

   const residentOpen=db=>createStoredSession(db,1,{transactionSource:true,resident:true});
   const step=(world,tag)=>request(world,tag,[{type:'sample',stream:'events',id:tag,weights:[1,2,3]}]);
   await suite('formal retained session commits three exact transitions with one strict read',async()=>{
     const {db,token}=await fixture();let reads=0;
     const counted={...db,read(...args){reads++;return db.read(...args);}};
     const session=await residentOpen(counted);
     let prior=w,head=token;
     for(let i=0;i<3;i++){
       const operation=step(prior,'resident-'+i);
       const actual=await session.execute(operation,{expectedToken:head});
       const strict=prepareWorldOperation(prior,operation);
       ok(JSON.stringify(actual.receipt)===JSON.stringify(strict.receipt),'receipt diverged');
       ok(actual.token.generation===head.generation+1,'incorrect native commit generation');
       ok(session.canResume(),'authoritative result not installed');
       ok(await session.export()===encodeSave(createSave(strict.world,w)),'stored JSON changed');
       head=actual.token;prior=strict.world;
     }
     ok(reads===1,'unexpected strict read');
     const transported=session.playerSnapshot({forTransport:true}).payload.world;
     ok(Object.isFrozen(transported)&&Object.isFrozen(transported.identity)&&Object.isFrozen(transported.random),'transport gained a mutable alias');
     const exposed=session.playerSnapshot();
     exposed.payload.world.identity.careerId='career:foreign';
     ok(session.playerSnapshot().payload.world.identity.careerId===w.identity.careerId,'snapshot alias to private world');
     await db.close();
   });
   await suite('retained world rejects normal overwrite and remains stale after peer commit',async()=>{
     const {db,make,token}=await fixture();const peer=make();
     const session=await residentOpen(db);
     const settled=await session.execute(q('retained'),{expectedToken:token});
     await peer.write(1,old,settled.token);
     await rejected('STALE',()=>session.execute(step(session.playerSnapshot().payload.world,'stale-resident'),{expectedToken:settled.token}));
     ok(!session.canResume(),'stale source remained armed');
     ok((await peer.inspect(1)).token.generation===settled.token.generation+1,'stale session overwrote peer');
     await db.close();await peer.close();
   });
   await suite('same-generation corruption blocks retained duplicate acknowledgement',async()=>{
     const {db,token}=await fixture();const session=await residentOpen(db);
     const command=q('same-token');
     const okWrite=await session.execute(command,{expectedToken:token});
     const raw=await new Promise((yes,no)=>{const open=indexedDB.open(db.namespace+':slot1');open.onsuccess=()=>yes(open.result);open.onerror=()=>no(open.error);});
     try{await new Promise((yes,no)=>{
       const tx=raw.transaction('pages','readwrite'),store=tx.objectStore('pages'),get=store.get(0);
       get.onsuccess=()=>{const bytes=get.result;bytes[bytes.length-1]^=1;store.put(bytes,0);};
       tx.oncomplete=yes;tx.onabort=()=>no(tx.error);
     });}finally{raw.close();}
     await rejected('STALE',()=>session.execute(command,{expectedToken:token}));
     ok(!session.canResume(),'corrupt retained source remained active');
     await rejected('RECOVERY_REQUIRED',()=>session.execute(command,{expectedToken:token}));
     ok((await db.inspect(1)).token.generation===okWrite.token.generation,'duplicate mutated slot');
     await rejected('CORRUPT',()=>db.read(1));await db.close();
   });
   await suite('aborted retained successor never advances generation or eligibility',async()=>{
     const {db,make,token}=await fixture();let fail=false;
     const writer=make({beforeCommit(){if(fail)throw Object.assign(Error('test abort'),{code:'TEST_ABORT'});}});
     const session=await residentOpen(writer);
     const first=await session.execute(q('native-first'),{expectedToken:token});fail=true;
     await rejected('TEST_ABORT',()=>session.execute(step(session.playerSnapshot().payload.world,'native-abort'),{expectedToken:first.token}));
     ok(!session.canResume(),'aborted proof remained active');
     ok((await db.inspect(1)).token.generation===first.token.generation,'abort advanced slot');
     await writer.close();await db.close();
   });

   await suite('a successor defers page verification to CAS, while a committed replay reads exact bytes',async()=>{
     const {db,token}=await fixture();let byteReads=0;
     const measured={...db,inspectTransactionSuccessor(...args){byteReads++;return db.inspectTransactionSuccessor(...args);}};
     const session=await residentOpen(measured),one=q('deferred-one');
     const first=await session.execute(one,{expectedToken:token});
     const two=step(session.playerSnapshot().payload.world,'deferred-two');
     const written=await session.execute(two,{expectedToken:first.token});
     ok(byteReads===0&&written.committed,'new operation redundantly read bytes before CAS');
     const replay=await session.execute(two,{expectedToken:first.token});
     ok(byteReads===1&&replay.duplicate&&replay.token.generation===written.token.generation,'a replay must verify actual bytes without submitting again');
     await db.close();
   });
   await suite('corruption before a new retained operation cannot survive deferred exact CAS',async()=>{
     const {db,token}=await fixture(),session=await residentOpen(db);
     const first=await session.execute(q('data-before-draft'),{expectedToken:token});
     const raw=await new Promise((yes,no)=>{const open=indexedDB.open(db.namespace+':slot1');open.onsuccess=()=>yes(open.result);open.onerror=()=>no(open.error);});
     try{await new Promise((yes,no)=>{
       const tx=raw.transaction('pages','readwrite'),store=tx.objectStore('pages'),get=store.get(0);
       get.onsuccess=()=>{const bytes=get.result;bytes[bytes.length-1]^=1;store.put(bytes,0);};
       tx.oncomplete=yes;tx.onabort=()=>no(tx.error);
     });}finally{raw.close();}
     await rejected('STALE',()=>session.execute(step(session.playerSnapshot().payload.world,'cannot-save'),{expectedToken:first.token}));
     ok((await db.inspect(1)).token.generation===first.token.generation,'corrupt old bytes were overwritten');
     await rejected('CORRUPT',()=>db.read(1));await db.close();
   });
   await suite('above retention budget still durably saves and requires a strict restart',async()=>{
     const db=createIndexedDBStorage({factory:indexedDB,namespace:'test',testId:crypto.randomUUID(),maxRetainedRawBytes:1});
     const {token}=await db.write(1,old,null),session=await residentOpen(db);
     const next=await session.execute(q('cap'),{expectedToken:token});
     ok(next.committed&&!session.canResume(),'budget failure prevented persistence or retained anyway');
     await rejected('RECOVERY_REQUIRED',()=>session.execute(q('must-reload'),{expectedToken:next.token}));
     ok((await db.read(1)).token.generation===next.token.generation,'strict restart changed generation');
     await db.close();
   });
   await suite('same exact valid command / portable V3 / full receipt / no proof on serialized results',async()=>{
     const {db,token}=await fixture();let handed=0;
     const adapter={...db,claimTransactionSource(...args){const result=db.claimTransactionSource(...args);if(result)handed++;return result;}};
     const s=await open(adapter),operation=q(),actual=await s.execute(operation,{expectedToken:token});
     const baseline=prepareWorldOperation(w,operation);ok(handed===1,'trusted path not used');
     ok(JSON.stringify(actual.receipt)===JSON.stringify(baseline.receipt),'receipt changed');
     ok(await s.export()===encodeSave(createSave(baseline.world,w)),'portable bytes differ');
     ok(s.playerSnapshot().retryStreams.join(',')===Object.keys(w.random).join(','),'retry streams dropped');
     ok((await s.execute(operation,{expectedToken:token})).duplicate&&handed===1,'repeat did not fall back');
     await db.close();
   });
   await suite('identical-token slots are isolated and context cannot cross adapters',async()=>{
     const {db,make}=await fixture();const peer=make();await db.write(2,old,null);
     const original=await db.read(1,{transactionSource:true}),target=await db.inspect(2,{readView:true});
     ok(JSON.stringify(original.token)===JSON.stringify(target.token),'test does not have identical token');
     ok(peer.claimTransactionSource(1,original,target)===null,'new adapter accepted old context');
     await rejected('STALE',()=>db.claimTransactionSource(2,original,target));
     ok(db.claimTransactionSource(1,original,target)===null,'failed claim remained usable');
     await db.close();await peer.close();
   });
   await suite('cross-connection CAS rejects generation change immediately before publishing',async()=>{
     const {db,make,token}=await fixture(),peer=make();
     const adapter={...db,async writeVerified(...args){await peer.write(1,old,token);return db.writeVerified(...args);}};
     const s=await open(adapter);await rejected('STALE',()=>s.execute(q(),{expectedToken:token}));
     const head=await peer.read(1);ok(head.token.generation===token.generation+1,'stale writer changed generation');
     ok(encodeSave(head.payload)===encodeSave(old),'stale draft changed store');
     await db.close();await peer.close();
   });
   await suite('physical page count change under unchanged token fences commit and fails strict read',async()=>{
     const {db,token}=await fixture();
     async function removePage(){
       const native=await new Promise((resolve,reject)=>{
         const opener=indexedDB.open(db.namespace+':slot1');opener.onsuccess=()=>resolve(opener.result);opener.onerror=()=>reject(opener.error);
       });
       try{await new Promise((resolve,reject)=>{
         const tx=native.transaction('pages','readwrite');tx.objectStore('pages').delete(0);
         tx.oncomplete=resolve;tx.onabort=()=>reject(tx.error);
       });}finally{native.close();}
     }
     const adapter={...db,async writeVerified(...args){await removePage();return db.writeVerified(...args);}};
     const session=await open(adapter);
     await rejected('STALE',()=>session.execute(q(),{expectedToken:token}));
     ok((await db.inspect(1)).token.generation===token.generation,'corrupt image was overwritten');
     await rejected('CORRUPT',()=>db.read(1));await db.close();
   });
   await suite('same token, same header and same page count: changed bytes reject an opening-reuse commit',async()=>{
     const {db,token}=await fixture();let issued=false;
     async function changeOneByte(){
       const native=await new Promise((resolve,reject)=>{
         const opener=indexedDB.open(db.namespace+':slot1');opener.onsuccess=()=>resolve(opener.result);opener.onerror=()=>reject(opener.error);
       });
       try{await new Promise((resolve,reject)=>{
         const tx=native.transaction('pages','readwrite'),pages=tx.objectStore('pages'),get=pages.get(0);
         get.onsuccess=()=>{const bytes=get.result;bytes[bytes.length-1]^=1;pages.put(bytes,0);};
         tx.oncomplete=resolve;tx.onabort=()=>reject(tx.error);
       });}finally{native.close();}
     }
     const adapter={...db,claimTransactionSource(...args){
       const result=db.claimTransactionSource(...args);issued=!!result?.openingClaim;return result;
     },async writeVerified(...args){await changeOneByte();return db.writeVerified(...args);}};
     const session=await open(adapter);
     await rejected('STALE',()=>session.execute(q('changed-bytes'),{expectedToken:token}));
     ok(issued,'checkpoint reuse witness was not exercised');
     ok((await db.inspect(1)).token.generation===token.generation,'invalid image was overwritten');
     await rejected('CORRUPT',()=>db.read(1));await db.close();
   });
   await suite('native transaction abort does not mutate old slot; reload and lost-reply retry advance once',async()=>{
     const {db,make,token}=await fixture();const operation=q();
     const fault=make({beforeCommit(){throw Object.assign(Error('test abort'),{code:'TEST_ABORT'});}});
     const broken=await open(fault);await rejected('TEST_ABORT',()=>broken.execute(operation,{expectedToken:token}));
     ok(encodeSave((await db.read(1)).payload)===encodeSave(old),'aborted operation leaked');
     await fault.close();const fresh=await open(db);await fresh.execute(operation,{expectedToken:token});
     const peer=make(),restarted=await open(peer);
     ok((await restarted.execute(operation,{expectedToken:token})).duplicate,'lost reply retry wrote again');
     await rejected('CONFLICT',()=>restarted.execute({...operation,operations:[{...operation.operations[0],weights:[2,1,3]}]},{expectedToken:token}));
     ok((await db.read(1)).token.generation===token.generation+1,'retry changed generation');
     await db.close();await peer.close();
   });
   await suite('reopen/overwrite/delete invalidates adapter context; strict path never trusts unverified object',async()=>{
     const {db,make,token}=await fixture();const oldRead=await db.read(1,{transactionSource:true});const peer=make();
     const live=await db.inspect(1,{readView:true});await db.close();
     const opposite=await peer.read(1);
     ok(peer.claimTransactionSource(1,oldRead,live)===null,'recreated adapter inherited context');
     await rejected('STALE',()=>db.claimTransactionSource(1,oldRead,live));
     await rejected('UNVERIFIED_TRANSACTION',()=>prepareWorldDraftForStoredCommit(opposite.payload.world,q()));
     await peer.write(1,null,token);const again=await peer.write(1,old,null);
     ok(again.token.generation===token.generation+2,'delete/recreate reused generation');
     await rejected('STALE',()=>peer.write(1,old,token));await peer.close();
   });
   return rows;
  }""")
  result={'chromium':browser.version,'passed':sum(row['ok'] for row in result),'failed':sum(not row['ok'] for row in result),'tests':result}
  browser.close()
a.output.write_text(json.dumps(result,indent=2)+'\n')
if result['failed']:raise SystemExit(1)
