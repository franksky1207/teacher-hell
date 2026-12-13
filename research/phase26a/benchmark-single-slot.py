#!/usr/bin/env python3
"""Measure one formal in-progress transaction through actual Worker + native IDB.
Usage: python benchmark-single-slot.py <checkout> <discardable-input-dir>
       <chromium binary> <redacted-report.json> [--runs 3]
All input saves are read-only. No public networking, player's profile, or dates skipped.
Use prepare-ordinary.mjs first. This probe measures APIs, not rendering/UI.
"""
import argparse, json, threading, hashlib, os, platform, statistics
from functools import partial
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from pathlib import Path
from playwright.sync_api import sync_playwright
p=argparse.ArgumentParser(description=__doc__); p.add_argument('checkout',type=Path);p.add_argument('inputs',type=Path);p.add_argument('browser');p.add_argument('output',type=Path);p.add_argument('--runs',type=int,default=3);args=p.parse_args()
asset_names={'/inputs/prepared.json':'prepared.json','/inputs/request.json':'request.json'}
class Server(SimpleHTTPRequestHandler):
 def do_GET(self):
  if self.path=='/probe':
   self.send_response(200);self.send_header('Content-Type','text/html');self.end_headers();self.wfile.write(b'<!doctype html><title>Isolated engineering measurement</title>');return
  if self.path in asset_names:
   raw=(args.inputs/asset_names[self.path]).read_bytes()
   self.send_response(200);self.send_header('Content-Type','application/json');self.send_header('Content-Length',str(len(raw)));self.end_headers();self.wfile.write(raw);return
  if not self.path.startswith(('/web/','/src/')) or not self.path.endswith('.js'):
   self.send_error(404);return
  super().do_GET()
 def log_message(self,*_): pass
s=ThreadingHTTPServer(('127.0.0.1',0),partial(Server,directory=str(args.checkout.resolve())))
threading.Thread(target=s.serve_forever,daemon=True).start()
runner=r'''async () => {
 const {requestSaveWorker}=await import('/web/save-worker-request.js');
 const {createIndexedDBStorage,unpackStoredText,packStoredText}=await import('/src/storage/indexeddb.js');
 const {restoreSave}=await import('/src/storage/format.js');
 const locationBase=location.href;
 const worker=opts=>requestSaveWorker(()=>new Worker('/web/progress-worker.js',{type:'module'}),{slot:1,...opts,storySourceBase:locationBase});
 const times={};
 const t=async(label,fn)=>{const begin=performance.now(); const v=await fn(); times[label]=performance.now()-begin;return v};
 const req=o=>new Promise((resolve,reject)=>{o.onsuccess=()=>resolve(o.result);o.onerror=()=>reject(o.error);});
 const done=tx=>new Promise((resolve,reject)=>{tx.oncomplete=resolve;tx.onabort=()=>reject(tx.error);});
 const invariant=(x,m)=>{if(!x)throw Error(m);};
 const [file,request]=await Promise.all([fetch('/inputs/prepared.json').then(r=>r.blob()),fetch('/inputs/request.json').then(r=>r.json())]);
 const blank=await t('empty_summary_cold',()=>worker({summary:true}));
 invariant(blank.summary===null,'isolated slot must be empty');
 const checked=await t('import_review',()=>worker({reviewImport:file}));
 await t('import_commit',()=>worker({import:file,expectedToken:checked.review.token,confirmed:true}));
 const summary=await t('occupied_summary_before',()=>worker({summary:true}));
 invariant(summary.token.revision===request.expectedRevision,'fixture revision drift');
 const committed=await t('ordinary_finish_slot_worker_full_reply',()=>worker({request,expectedToken:summary.token}));
 invariant(committed.record.token.generation===summary.token.generation+1 &&
     committed.record.token.revision===summary.token.revision+1,'save does not advance exactly once');
 await t('duplicate_same_command_worker',()=>worker({request,expectedToken:summary.token,summary:true})).then(r=>{
   invariant(r.token.generation===committed.record.token.generation,'duplicate wrote data');
 });
 const stale={...request,id:request.id.replace('perf26','perf26-stale')};
 stale.id=request.id.replace(/.$/,'x'); // distinct operation ID; no write may happen
 let staleCode;
 await t('stale_request_worker',()=>worker({request:stale,expectedToken:summary.token,summary:true}).catch(e=>{staleCode=e.code}));
 invariant(staleCode==='STALE','stale token was not rejected');
 const reopened=await t('occupied_summary_after',()=>worker({summary:true}));
 invariant(JSON.stringify(reopened.token)===JSON.stringify(committed.record.token),'actual native IDB does not match committed token');
 await t('events_projection',()=>worker({view:'events',token:reopened.token}));
 const exported=await t('export_worker',()=>worker({export:true}));
 const blob=exported.blob, text=await t('export_Blob_to_text',()=>blob.text());
 const transferredWorld=JSON.stringify(committed.record.payload.world);
 invariant(restoreSave(text).world.extensions['teacher-hell/world'].revision===reopened.token.revision,'formal export failed validation');
 // Existing store API, metadata-only vs fully validated; warmed and freshly created v3 adapter.
 const store=createIndexedDBStorage({factory:indexedDB,namespace:'test',testId:'preview-no-events'});
 await t('idb_inspect_metadata',()=>store.inspect(1));
 await t('idb_read_full',()=>store.read(1)); await store.close();
 const db=await t('native_idb_open',()=>req(indexedDB.open('teacher-hell:test:preview-no-events:v1:slot1',1)));
 const [head,pages]=await t('head_and_pages_one_transaction',async()=>{
   const tx=db.transaction(['state','pages'],'readonly'),d=done(tx);
   const both=Promise.all([req(tx.objectStore('state').get('save')),req(tx.objectStore('pages').getAll())]);
   await d; return both;
 });
 db.close();
 const unpacked=await t('adapter_unpack_including_digest',()=>unpackStoredText(head,pages));
 invariant(unpacked===text,'physical versus export bytes differ');
 const [meta,pagesSizes]=[head,pages.map(p=>p.byteLength)];
 await t('adapter_pack_including_digest',()=>packStoredText(text));
 return {timesMs:times,physical:{pageCount:pages.length,compressedBytes:pagesSizes.reduce((x,y)=>x+y,0),rawBytes:meta.rawBytes,codec:meta.codec},
 exportBytes:blob.size,defaultWorkerWorldJSONBytes:new TextEncoder().encode(transferredWorld).byteLength,
 generationDelta:reopened.token.generation-summary.token.generation,
 revisionDelta:reopened.token.revision-summary.token.revision,staleCode};
}'''
with sync_playwright() as pw:
 browser=pw.chromium.launch(executable_path=args.browser,headless=True,args=['--no-sandbox','--disable-dev-shm-usage'])
 outputs=[]
 for i in range(args.runs):
  ctx=browser.new_context()
  page=ctx.new_page()
  page.goto(f'http://127.0.0.1:{s.server_port}/probe',timeout=15000)
  outputs.append(page.evaluate(runner))
  ctx.close()
 result=dict(scope='actual Worker/IndexedDB APIs, small short prefix, one ordinary finish-slot per fresh isolation', browser=browser.version,os=platform.platform(),publicNetwork=False,
   source=json.loads((args.inputs/'source-receipt.json').read_text()),runs=outputs,
   aggregatesMs={k:dict(min=min(v),median=statistics.median(v),max=max(v)) for k in outputs[0]['timesMs'] for v in [[run['timesMs'][k] for run in outputs]]})
 browser.close()
s.shutdown()
args.output.write_text(json.dumps(result,indent=2)+'\n')
