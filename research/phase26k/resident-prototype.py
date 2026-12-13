"""Explicitly isolated real-Worker/native-CAS research. Not the production UI.
Maintains one session on the resident arm, but still runs the complete world
validator. The stable adapter alone can derive a witness from its own completed
native write. No candidate state is published until the actual IDB oncomplete.
"""
import argparse, functools, json, threading
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from playwright.sync_api import sync_playwright

p=argparse.ArgumentParser()
p.add_argument('--dist',type=Path,required=True)
p.add_argument('--chrome',required=True)
p.add_argument('--output',type=Path,required=True)
a=p.parse_args()
root=a.dist.resolve()
def substitute(s,old,new):
 assert s.count(old)==1,old
 return s.replace(old,new,1)
def transform_storage(s):
 # Re-arm only the latest detached, already fully validated and durably written
 # record. No message or public API can supply this witness.
 s=substitute(s,'    transactionClaims.set(claim,{slot,token:source.token,pages:openingClaim?source.witnessPages:null});',
  '    transactionClaims.set(claim,{slot,token:source.token,pages:openingClaim||source.residentCommitted?source.witnessPages:null});')
 s=substitute(s,'expectedAuthority:source.authority,openingClaim});','expectedAuthority:source.authority,openingClaim,residentCommitted:!!source.residentCommitted});')
 s=substitute(s,'expectedGeneration,expectedAuthority,source?.pages);','expectedGeneration,expectedAuthority,source?.pages,true);')
 s=substitute(s,'async function writeOwned(slot,checked,expectedToken,expectedGeneration,expectedAuthority,witnessPages){',
  'async function writeOwned(slot,checked,expectedToken,expectedGeneration,expectedAuthority,witnessPages,armAfterVerifiedWrite=false){')
 old='tx.oncomplete=()=>{try{onCommit?.({slot,namespace:prefix});}catch{/* Notification cannot affect a committed write. */}resolve(result);};'
 new="""tx.oncomplete=()=>{
    if(armAfterVerifiedWrite&&result?.payload&&packed?.metadata.format===2&&packed.pages.length*PAGE_BYTES<=MAX_OPENING_WITNESS_BYTES){
     function freeze(node){if(!node||typeof node!=='object')return;for(const value of Object.values(node))freeze(value);Object.freeze(node);}
     freeze(result);
     transactionReads.set(result,{slot,world:result.payload.world,rules:result.payload.world.versions.rules,
      token:result.token,authority:Object.freeze(physicalLink(packed.metadata)),witnessPages:packed.pages,residentCommitted:true});
    }
    try{onCommit?.({slot,namespace:prefix});}catch{}resolve(result);
   };"""
 return substitute(s,old,new)
def transform_session(s):
 s=substitute(s,'try{afterPersist?.();current=saved;}','try{afterPersist?.();current=saved;sourceAvailable=transactionSource;}')
 return substitute(s,'const next=authority?prepareWorldDraftForStoredCommit','const next=authority&&!authority.residentCommitted?prepareWorldDraftForStoredCommit')
def transform_validator(s):
 s=substitute(s,'  const checked=validateWorldStateInternal(world,onVerified);',
  '  const t=performance.now(),checked=validateWorldStateInternal(world,onVerified);globalThis.phase26kLabValidator?.(world,performance.now()-t);')
 return s
patched={'/resident-lab.mjs':Path(__file__).with_name('resident-worker.mjs').read_bytes()}
for path,fn in [('src/storage/indexeddb.js',transform_storage),('src/storage/session.js',transform_session),('src/runtime/model.js',transform_validator)]:
 patched['/'+path]=fn((root/path).read_text()).encode()
class Handler(SimpleHTTPRequestHandler):
 def log_message(self,*_):pass
 def do_GET(self):
  if self.path=='/resident-lab.html':
   body=b'<!doctype html><title>Isolated resident-session lab</title>';mime='text/html'
  elif self.path in patched:
   body=patched[self.path];mime='application/javascript'
  else:return super().do_GET()
  self.send_response(200);self.send_header('Content-Type',mime);self.send_header('Content-Length',str(len(body)));self.end_headers();self.wfile.write(body)
with ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Handler,directory=root)) as server:
 threading.Thread(target=server.serve_forever,daemon=True).start()
 with sync_playwright() as w:
  browser=w.chromium.launch(executable_path=a.chrome,args=['--no-sandbox','--disable-dev-shm-usage'])
  page=browser.new_page();page.goto(f'http://127.0.0.1:{server.server_port}/resident-lab.html')
  result=page.evaluate("""async()=>{
   const run=mode=>new Promise((resolve,reject)=>{
    const worker=new Worker('/resident-lab.mjs',{type:'module'});
    const stop=()=>worker.terminate();
    worker.onmessage=e=>{stop();resolve(e.data);};
    worker.onerror=e=>{stop();reject(Error(e.message));};
    worker.postMessage({mode});
   });
   const fresh=await run('fresh'),resident=await run('resident'),tamper=await run('tamper');
   return {fresh,resident,tamper};
  }""")
  browser.close()
result['scope']='Isolated prototype only, early official fixture, no UI latency or production change; complete previous-world validation preserved'
a.output.write_text(json.dumps(result,indent=2)+'\n')
fresh,res,tamper=(result[key] for key in ['fresh','resident','tamper'])
assert fresh['ok'] and res['ok'] and tamper['ok'],result
assert fresh['portableSha256']==res['portableSha256'],result
assert [x['strictSlotReads'] for x in fresh['operations']]==[1,1,1],result
assert [x['strictSlotReads'] for x in res['operations']]==[1,0,0],result
assert [x['durableWitnessClaims'] for x in res['operations']]==[0,1,1],result
