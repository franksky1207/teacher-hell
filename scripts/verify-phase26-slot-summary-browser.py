"""Real isolated Chromium IndexedDB. No player namespace, full career, or synthetic seal."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from threading import Thread
import json
import os

from playwright.sync_api import sync_playwright


class QuietHandler(SimpleHTTPRequestHandler):
    def log_message(self, *_):
        pass


server = ThreadingHTTPServer(('127.0.0.1', 0), partial(QuietHandler, directory='.'))
Thread(target=server.serve_forever, daemon=True).start()
with sync_playwright() as playwright:
    browser = playwright.chromium.launch(
        executable_path=os.environ.get('CHROMIUM_BIN'),
        args=['--no-sandbox', '--disable-dev-shm-usage'],
    )
    context = browser.new_context(service_workers='block')
    page = context.new_page()
    page.goto(f'http://127.0.0.1:{server.server_port}/package.json')
    result = page.evaluate(r"""async()=>{
      const checks=[];
      const eq=(a,b,m)=>{if(JSON.stringify(a)!==JSON.stringify(b))throw Error(m);checks.push(m);};
      async function fails(fn,code,m){try{await fn();}catch(error){
        if(error.code!==code&&error.name!==code)throw Error(m+': '+error);checks.push(m);return;
      }throw Error(m+': unexpected success');}
      const {createSave,encodeSave}=await import('/src/storage/format.js');
      const {createIntegratedDirectOpening}=await import('/src/runtime/opening.js');
      const {createDirectAbilityDraft}=await import('/src/player/direct-ability-draft.js');
      const {createIndexedDBStorage}=await import('/src/storage/indexeddb.js');
      const {prepareVerifiedImport}=await import('/src/storage/verified-import.js');
      const testId='phase26-slot-summary',opts={factory:indexedDB,namespace:'test',testId};
      const a=createIndexedDBStorage(opts),b=createIndexedDBStorage(opts);
      function make(seed,difficulty){
        const w=createIntegratedDirectOpening({seed,difficulty,subject:'數學',
          careerKey:'summary-'+seed,taipeiDate:'2026-12-12',abilityDraft:createDirectAbilityDraft(seed,difficulty)});
        return createSave(w,w);
      }
      async function direct(slot,update=null,headOnly=false){
        const db=await new Promise((res,rej)=>{const r=indexedDB.open('teacher-hell:test:'+testId+':v1:slot'+slot,1);
          r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error);});
        try{return await new Promise((res,rej)=>{
          const tx=db.transaction(['state','pages'],update?'readwrite':'readonly');
          const state=tx.objectStore('state'),pages=tx.objectStore('pages');
          const h=state.get('save'),p=headOnly?null:pages.getAll();
          h.onsuccess=()=>{if(!p&&update)update(h.result,state,pages,[]);};
          if(p)p.onsuccess=()=>update?.(h.result,state,pages,p.result);
          tx.oncomplete=()=>res({head:h.result,pages:p?.result});tx.onabort=()=>rej(tx.error);
        });}finally{db.close();}
      }
      const p=make(61,'normal'),q=make(62,'hard');
      eq(await a.inspect(1,{verifyPages:true}),{token:null,generation:0,summary:null},'blank slot with no orphan pages');
      const one=await a.write(1,p,null),first=await b.inspect(1,{verifyPages:true});
      eq(first.token,one.token,'cross-handle expected token');
      eq(first.summary.tenure,10,'formal menu tenure');
      eq(first.summary.subject,'數學','formal menu subject');
      eq(first.summary.date,p.world.position.date,'formal menu calendar');
      eq((await a.inspect(2,{verifyPages:true})).summary,null,'slot two remains empty');
      const original=(await direct(1)).head;
      eq([original.format,original.codec],[2,'gzip'],'physical gzip format unchanged');
      const oldInflate=globalThis.DecompressionStream;let inflated=0;
      globalThis.DecompressionStream=class extends oldInflate{constructor(...args){super(...args);inflated++;}};
      eq((await a.inspect(1,{verifyPages:true})).summary,first.summary,'strict metadata hit');
      eq(inflated,0,'listing never inflates verified gzip pages');
      await direct(1,(h,s)=>{delete h.slotSummary;s.put(h,'save');},true);
      eq((await a.inspect(1,{verifyPages:true})).summary,undefined,'old gzip summary missing');
      const trusted=await a.read(1);
      eq(inflated,1,'official legacy fallback inflates once');
      eq(await a.backfillSummary(2,trusted),false,'fallback cannot create cross-slot summary');
      eq(await a.backfillSummary(1,{...trusted}),false,'fallback cannot backfill unowned object');
      eq(await a.backfillSummary(1,trusted),true,'verified legacy gzip summary backfill');
      eq(await a.backfillSummary(1,trusted),false,'backfill proof is one use');
      eq((await b.inspect(1,{verifyPages:true})).token,one.token,'backfill does not increment generation');
      await direct(1,(h,s)=>{h.rawBytes++;s.put(h,'save');},true);
      eq((await a.inspect(1,{verifyPages:true})).summary,undefined,'gzip expansion metadata damage hides summary');
      await fails(()=>a.read(1),'CORRUPT','expanded save size mismatch rejected');
      await direct(1,(h,s)=>{h.rawBytes--;s.put(h,'save');},true);
      await direct(1,(h,s)=>{h.slotSummary.summary.date='2026-08-30';s.put(h,'save');},true);
      eq((await a.inspect(1,{verifyPages:true})).summary,undefined,'same-shape summary damage rejected');
      eq(await a.backfillSummary(1,await a.read(1)),true,'summary corruption repaired from verified world');
      await direct(1,(h,s)=>{h.slotSummary.token.revision++;s.put(h,'save');},true);
      eq((await a.inspect(1,{verifyPages:true})).summary,undefined,'stale summary token rejected');
      const old=await a.read(1);
      const two=await b.write(1,q,one.token);
      eq((await a.inspect(1,{verifyPages:true})).summary.tenure,1,'overwrite atomically updates summary');
      eq(await a.backfillSummary(1,old),false,'stale backfill cannot replace newer summary');
      await fails(()=>a.write(1,p,one.token),'STALE','stale write cannot replace newer summary');
      const fault=createIndexedDBStorage({...opts,faults:{beforeCommit(){throw new DOMException('isolated quota failure','QuotaExceededError');}}});
      await fails(()=>fault.write(1,p,two.token),'QuotaExceededError','atomic quota fault');
      eq((await b.inspect(1,{verifyPages:true})).token,two.token,'quota leaves old metadata and pages coherent');
      await fault.close();
      const {capsule}=await prepareVerifiedImport(new Blob([encodeSave(p)]));
      const imported=await a.writeVerified(2,capsule,null);
      eq((await b.inspect(2,{verifyPages:true})).token,imported.token,'verified read and write commit same token');
      await fails(()=>a.writeVerified(3,capsule,null),'IMPORT','consumed proof refused twice');
      await fails(()=>a.writeVerified(3,Object.freeze({}),null),'IMPORT','forged proof refused');
      await direct(2,(h,s,p,payload)=>{
        const bytes=new Uint8Array(payload[0]);bytes[0]^=1;p.put(bytes,0);
      });
      eq((await b.inspect(2,{verifyPages:true})).summary,undefined,'compressed corruption hides an otherwise linked summary');
      await fails(()=>b.read(2),'CORRUPT','official read rejects physical SHA damage');
      eq((await b.inspect(2)).token,imported.token,'retain damaged-header CAS recovery identity');
      await direct(2,(_h,_s,p)=>p.delete(0),true);
      eq((await b.inspect(2,{verifyPages:true})).summary,undefined,'missing pages hide summary');
      await fails(()=>b.read(2),'CORRUPT','missing pages rejected');
      const replacement=await a.write(2,p,imported.token);
      eq((await a.inspect(2,{verifyPages:true})).token,replacement.token,'confirmed backup can replace damaged physical payload');
      await direct(2,(h,s)=>{h.format=9;s.put(h,'save');},true);
      eq((await a.inspect(2,{verifyPages:true})).summary,undefined,'unsupported physical version hides summary');
      await fails(()=>a.read(2),'VERSION','unsupported physical version refused');
      // Existing generations are not interchangeable with the reviewed head's token.
      await direct(1,(h,s)=>s.put(h.token.generation-1,'generation'),true);
      const low=await a.inspect(1,{verifyPages:true});
      eq(low.summary,undefined,'inconsistent lower generation hides linked summary');
      eq(low.token,two.token,'counter corruption retains typed recovery identity');
      await fails(()=>a.read(1),'CORRUPT','authoritative read rejects lower generation mismatch');
      const recovered=await a.writeVerified(1,(await prepareVerifiedImport(encodeSave(q))).capsule,
        low.token,{expectedGeneration:low.generation});
      eq(recovered.token.generation,two.token.generation+1,'recovery above head generation, not merely the lower counter');
      await direct(1,(h,s)=>{delete h.slotSummary;s.put(h,'save');},true);
      const beforeCounterDamage=await a.read(1);
      await direct(1,(h,s)=>s.put(h.token.generation+3,'generation'),true);
      eq(await a.backfillSummary(1,beforeCounterDamage),false,'counter mismatch prevents summary backfill in its transaction');
      const high=await b.inspect(1,{verifyPages:true});
      await fails(()=>b.read(1),'CORRUPT','authoritative read rejects higher generation mismatch');
      const repaired=await b.write(1,q,high.token);
      eq(repaired.token.generation,high.generation+1,'recovery above the higher permanent counter');
      await direct(1,(_h,s)=>s.delete('generation'),true);
      eq((await a.inspect(1,{verifyPages:true})).summary,undefined,'legacy missing counter does not fast-display');
      eq((await a.read(1)).token,repaired.token,'legacy missing counter full read remains compatible');
      const written=await a.write(1,q,repaired.token);
      eq(written.token.generation,repaired.token.generation+1,'legacy missing counter write continues existing head lineage');
      await a.write(1,null,written.token);
      eq(await a.inspect(1,{verifyPages:true}),{token:null,generation:written.token.generation+1,summary:null},'delete clears payload and summary');
      const three=await b.write(1,p,null);
      eq(three.token.generation>two.token.generation,true,'delete/recreate generation ABA fence');
      await fails(()=>a.write(1,p,two.token),'STALE','ABA old overwrite refused');
      const empty=await a.inspect(3),reviewedEmpty=await prepareVerifiedImport(encodeSave(p));
      const formerlyEmpty=await b.write(3,p,null);
      await b.write(3,null,formerlyEmpty.token);
      await fails(()=>a.writeVerified(3,reviewedEmpty.capsule,null,{expectedGeneration:empty.generation}),'STALE','empty review cannot survive cross-tab create/delete ABA');
      eq((await a.inspect(3)).token,null,'stale empty review preserves empty slot');
      await direct(3,(_h,_s,p)=>p.put('orphan',0),true);
      await fails(()=>b.inspect(3,{verifyPages:true}),'CORRUPT','orphan pages cannot appear as empty');
      const plain=encodeSave(p),plainPages=[];
      for(let i=0;i<plain.length;i+=262144)plainPages.push(plain.slice(i,i+262144));
      await direct(3,(_h,s,pages)=>{
        pages.clear();plainPages.forEach((chunk,i)=>pages.put(chunk,i));
        s.put(three.token.generation,'generation');
        s.put({token:three.token,chunkCount:plainPages.length},'save');
      },true);
      eq((await a.inspect(3,{verifyPages:true})).summary,undefined,'legacy plaintext uses authoritative fallback');
      const readable=await a.read(3);
      eq(encodeSave(readable.payload),plain,'legacy plaintext still validates and exports unchanged');
      await a.close();await b.close();
      return {checks,passed:checks.length,failed:0};
    }""")
    print(json.dumps({'browser': browser.version, **result}, ensure_ascii=False))
    context.close()
    browser.close()
