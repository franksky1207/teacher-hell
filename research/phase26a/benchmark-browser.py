"""26-A only: measure production Chromium player/Worker and physical codec.
Requires Python Playwright and psutil, built dist/, real raw sealed save.
No product edits, no live origin or player database, no raw files in output.
"""
import argparse, hashlib, json, os, platform, shutil, sys, tempfile, threading, time
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from playwright.sync_api import sync_playwright, expect
import psutil

ap=argparse.ArgumentParser()
for name in ('dist','save','receipt','chrome','source'):
 ap.add_argument('--'+name,required=True)
ap.add_argument('--mode',choices=('physical','player','reopened'),default='player')
ap.add_argument('--worker-probe',action='store_true',help='benchmark-only browser Worker timing wrappers')
ap.add_argument('--timeout',type=int,default=420)
ap.add_argument('--lookup',type=int,default=2,help='maximum number of optional, expensive UI lookups')
ap.add_argument('--profile-source',help='existing verified, closed engineering Chromium profile, only IndexedDB is copied')
a=ap.parse_args()
dist=Path(a.dist).resolve(); save=Path(a.save).resolve(); receipt=Path(a.receipt)
EXPECTED='2ba3f0efdce7eb796da5aca6728156b509b45260b499adabda05d5eed5df8e41'
def filehash(f):
 with open(f,'rb') as stream: return hashlib.file_digest(stream,'sha256').hexdigest()
size=save.stat().st_size
assert size==223196151 and filehash(save)==EXPECTED
class Handler(SimpleHTTPRequestHandler):
 def log_message(self,*_): pass
 def do_GET(self):
  if self.path=='/_isolated_benchmark_sample':
   self.send_response(200); self.send_header('Content-Type','application/json')
   self.send_header('Content-Length',str(size));self.end_headers()
   with save.open('rb') as f: shutil.copyfileobj(f,self.wfile)
  else: super().do_GET()
port=0
original_idb=None
if a.mode=='reopened':
 import re
 assert a.profile_source
 original_idb=Path(a.profile_source).resolve()/'Default'/'IndexedDB'
 occupied=list(original_idb.glob('http_127.0.0.1_*.indexeddb.blob'))
 assert len(occupied)==1,'expected exactly one confirmed engineering origin with gzip pages'
 port=int(re.fullmatch(r'http_127.0.0.1_(\d+)\.indexeddb\.blob',occupied[0].name)[1])
server=ThreadingHTTPServer(('127.0.0.1',port),partial(Handler,directory=str(dist)))
threading.Thread(target=server.serve_forever,daemon=True).start()
origin=f'http://127.0.0.1:{server.server_port}/'
PROCESS=psutil.Process()
result={'mode':a.mode,'source':a.source,'sample':{'sha256':EXPECTED,'bytes':size},'os':platform.platform(),
 'logicalCpuReported':os.cpu_count(),'hostMemoryBytes':psutil.virtual_memory().total,'cases':[],'workerResponses':[],'pageErrorCount':0,'workerProbe':a.worker_probe}
def save_receipt():
 receipt.parent.mkdir(parents=True,exist_ok=True)
 receipt.write_text(json.dumps(result,indent=2,ensure_ascii=False)+'\n')
probe_state={'peak':0,'latest':0,'n':0}
stop=threading.Event()
def sample_memory():
 while not stop.wait(.3):
  rss=0
  for p in PROCESS.children(recursive=True):
   try:
    if 'chrome' in p.name().lower() or 'chromium' in p.name().lower(): rss+=p.memory_info().rss
   except (psutil.NoSuchProcess,psutil.AccessDenied):pass
  probe_state['latest']=rss
  probe_state['peak']=max(probe_state['peak'],rss)
  probe_state['n']+=1
threading.Thread(target=sample_memory,daemon=True).start()
def measure(name,fn):
 t=time.perf_counter();baseline=probe_state['latest'];probe_state['peak']=baseline
 row={'name':name,'status':'started','baselineBrowserFamilyRssBytes':baseline}
 result['cases'].append(row);save_receipt();print('START',name,flush=True)
 try:
  value=fn()
  if value is not None: row['result']=value
  row['status']='ok';return value
 except Exception as e:
  row['status']='failed-or-timeout';row['errorType']=type(e).__name__
  raise
 finally:
  row['ms']=round((time.perf_counter()-t)*1000,1);row['peakBrowserFamilyRssBytes']=probe_state['peak']
  save_receipt();print(row['status'],name,row['ms'],flush=True)
spy="""(()=>{
 window.benchWorker=[];
 const real=window.Worker;
 window.Worker=new Proxy(real,{construct(C,args,T){
  const w=Reflect.construct(C,args,T), now=performance.now(),send=w.postMessage.bind(w);
  let row;
  w.postMessage=(body,...opts)=>{
   row={kind:body.reviewImport?'reviewImport':body.import?'import':body.export?'export':body.summary?'summary':body.view??'load',slot:body.slot,start:performance.now(),workerStartupToSendMs:performance.now()-now};
   window.benchWorker.push(row);return send(body,...opts);
  };
  w.addEventListener('message',e=>{if(row){
   Object.assign(row,{ms:performance.now()-row.start,ok:e.data.ok,
    stages:e.data.phase26Timing??null,sizeBlob:e.data.blob?.size??null,fullWorld:!!e.data.record?.payload?.world});
   console.debug('26A_WORKER '+JSON.stringify(row));
  }});
  return w;
 }});
})()"""
bench_physical="""async ()=>{
 const io=await import('/src/storage/indexeddb.js');
 const original=await (await fetch('/_isolated_benchmark_sample')).text();
 const rows=[];
 for(let repeat=0;repeat<3;repeat++){
  const config={};const orig=crypto.subtle.digest.bind(crypto.subtle);
  const t=performance.now();let hashes=[];
  crypto.subtle.digest=async(...arg)=>{const h=performance.now();try{return await orig(...arg);}finally{hashes.push({ms:performance.now()-h,bytes:arg[1]?.byteLength});}};
  try{
   const packed=await io.packStoredText(original),packedAt=performance.now();
   const again=await io.unpackStoredText(packed.metadata,packed.pages),unpackedAt=performance.now();
   if(again!==original)throw Error('non-lossless physical codec');
   rows.push({repeat,codec:packed.metadata.codec,rawBytes:packed.metadata.rawBytes,pages:packed.pages.length,
    pageBytesMax:Math.max(...packed.pages.map(x=>x.byteLength)),compressedBytes:packed.pages.reduce((n,p)=>n+p.byteLength,0),
    packedMs:packedAt-t,unpackedMs:unpackedAt-packedAt,hashes,sameText:true});
  }finally{crypto.subtle.digest=orig;}
 }
 return rows;
}"""
bench_idb="""async ()=>{
 const namespace='teacher-hell:test:preview-no-events:v1:slot1', rows=[];
 for(let repeat=0;repeat<3;repeat++){
   const start=performance.now();
   const db=await new Promise((resolve,reject)=>{const r=indexedDB.open(namespace,1);r.onupgradeneeded=()=>{r.transaction.abort();};r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);});
   const openAt=performance.now();
   const read=stores=>new Promise((resolve,reject)=>{
    const t=performance.now();const tr=db.transaction(stores,'readonly');
    const meta=tr.objectStore('state').get('save');const data=stores.includes('pages')?tr.objectStore('pages').getAll():null;
    tr.oncomplete=()=>resolve({ms:performance.now()-t,meta:meta.result,pages:data?.result});
    tr.onabort=()=>reject(tr.error);
   });
   try{
    const meta=await read(['state']); const joint=await read(['state','pages']);
    if(!meta.meta||joint.pages.length!==meta.meta.chunkCount)throw Error('different physical metadata');
    rows.push({repeat,openMs:openAt-start,metadataMs:meta.ms,metadataAndPagesMs:joint.ms,
     rawBytes:meta.meta.rawBytes,codec:meta.meta.codec,compressedBytes:joint.pages.reduce((n,p)=>n+p.byteLength,0),pages:joint.pages.length});
   }finally{db.close();}
 }
 return rows;
}"""
def guard(pg,sel):
 expect(pg.locator(sel).first).to_be_visible(timeout=a.timeout*1000)
def action(pg,key):
 pg.locator(f'[data-action="{key}"]').click(timeout=a.timeout*1000)
def slot_ui(page):
 action(page,'slots')
 expect(page.locator('.ui4-slot-card')).to_have_count(3,timeout=a.timeout*1000)
 return page.evaluate('window.benchWorker.splice(0)')
def local_env(p,temp):
 opts={'viewport':{'width':1366,'height':820},'accept_downloads':True,'args':['--no-sandbox','--disable-dev-shm-usage'],
       'reduced_motion':'reduce','executable_path':a.chrome}
 ctx=p.chromium.launch_persistent_context(str(temp),**opts)
 def route_resource(route):
  url=route.request.url
  if not url.startswith(origin): return route.abort()
  if a.worker_probe and url.split('?')[0].endswith('/web/progress-worker.js'):
   probe=(Path(__file__).resolve().parent/'worker-probe.js').read_text()
   official=(dist/'web/progress-worker.js').read_text()
   return route.fulfill(status=200,content_type='text/javascript',body=probe+'\n'+official)
  return route.continue_()
 ctx.route('**/*',route_resource)
 ctx.add_init_script(spy)
 pg=ctx.new_page();pg.set_default_timeout(a.timeout*1000);pg.on('dialog',lambda d:d.accept())
 def err(_):result['pageErrorCount']+=1
 def crash(_):
  result['pageCrashed']=True;save_receipt()
 pg.on('crash',crash)
 pg.on('pageerror',err)
 def rec(msg):
  if msg.text.startswith('26A_WORKER '):
   row=json.loads(msg.text.removeprefix('26A_WORKER '))
   result['workerResponses'].append(row)
   save_receipt()
   print('WORKER',row['kind'],row['slot'],round(row['ms'],1),row['ok'],flush=True)
 pg.on('console',rec)
 pg.goto(origin,wait_until='domcontentloaded',timeout=a.timeout*1000)
 result['chromium']=pg.evaluate('navigator.userAgent')
 return ctx,pg

# tempfile in the receipt directory; all actual IndexedDB / downloads private
# and ephemeral. Receipts only contain elapsed times, sizes, and booleans.
try:
 with sync_playwright() as p, tempfile.TemporaryDirectory(prefix='.isolated-browser-',dir=receipt.resolve().parent) as temp:
  profile=Path(temp)/'profile'
  if original_idb is not None:shutil.copytree(original_idb,profile/'Default'/'IndexedDB')
  ctx,pg=local_env(p,profile)
  if a.mode=='physical':
   measure('physical-codec-3x',lambda:pg.evaluate(bench_physical))
  elif a.mode=='reopened':
   measure('cold-two-large-slots-menu',lambda:slot_ui(pg))
   expect(pg.locator('.ui4-slot-card').nth(1)).to_contain_text('唯讀查閱',timeout=a.timeout*1000)
   def observed_action(key,selector):
    pg.evaluate('window.benchWorker.length=0')
    action(pg,key);guard(pg,selector)
    return pg.evaluate('window.benchWorker.slice()')
   measure('cold-load-prior-cross-slot-2',lambda:{
    'worker':observed_action('load:2','.phase20-completion'),
    'readonly':'三年完成・唯讀' in pg.locator('.phase20-completion').inner_text(),
    'hasMutationButtons':pg.locator('[data-action="progress"],[data-action="ending-seal"],[data-action^="summer-advance:"]').count()>0})
   measure('player-first-notebook',lambda:observed_action('notebook','[data-action="notebook-tab:career"]'))
   measure('player-first-career',lambda:observed_action('notebook-tab:career','.phase20-career__terms'))
   measure('player-album-same-token',lambda:observed_action('notebook-career-mode:album','.notebook-album-spread'))
   pg.get_by_role('dialog',name='筆記本').get_by_role('button',name='關閉',exact=True).click()
   measure('player-farewell-first',lambda:observed_action('ending-open','[data-phase22-ending]'))
  else:
   for i in range(3):
    if i:action(pg,'home')
    measure(f'empty-menu-{i+1}',lambda:slot_ui(pg))
   card=pg.locator('.ui4-slot-card').nth(0)
   def do_import(slot,filename):
    sc=pg.locator('.ui4-slot-card').nth(slot-1)
    if not sc.locator('summary').evaluate('(el)=>el.parentElement.open'):sc.locator('summary').click()
    pg.evaluate('window.benchWorker.length=0')
    with pg.expect_file_chooser() as picker:action(pg,f'import:{slot}')
    picker.value.set_files(filename)
    expect(sc).to_contain_text('唯讀查閱',timeout=a.timeout*1000)
    return pg.evaluate('window.benchWorker.slice()')
   measure('player-import-empty-slot-1-including-menu',lambda:do_import(1,save))
   measure('idb-native-existing-slot-3x',lambda:pg.evaluate(bench_idb))
   path=Path(temp)/'export.private.json'
   def export():
    if not card.locator('summary').evaluate('(el)=>el.parentElement.open'):card.locator('summary').click()
    j=pg.evaluate('window.benchWorker.length')
    with pg.expect_download(timeout=a.timeout*1000) as download:action(pg,'export:1')
    download.value.save_as(path)
    return {'sameSha256':filehash(path)==EXPECTED,'bytes':path.stat().st_size,'worker':pg.evaluate('(j)=>window.benchWorker.slice(j)',j)}
   measure('player-export',export)
   # Cross-slot first, then the same persistent profile is reopened on same origin.
   if a.lookup>=3:
    measure('player-cross-slot-import',lambda:do_import(2,path))
    slot=2
   else: slot=1
   ctx.close();ctx,pg=local_env(p,profile)
   measure('cold-populated-menu',lambda:slot_ui(pg))
   def load():
    pg.evaluate('window.benchWorker.length=0')
    action(pg,f'load:{slot}');guard(pg,'.phase20-completion')
    return {'readonly':pg.locator('.phase20-completion').get_by_text('三年完成・唯讀').count()==1,
            'worker':pg.evaluate('window.benchWorker.slice()')}
   measure('player-cold-load-sealed',load)
   def panel(key,selector):
    j=pg.evaluate('window.benchWorker.length');action(pg,key);guard(pg,selector)
    return pg.evaluate('(j)=>window.benchWorker.slice(j)',j)
   if a.lookup>=1:
    measure('player-notebook',lambda:panel('notebook','[data-action="notebook-tab:career"]'))
    measure('player-farewell',lambda:(action(pg,'close'),panel('ending-open','[data-phase22-ending]'))[1])
   if a.lookup>=2:
    action(pg,'close');action(pg,'notebook')
    measure('player-career-notebook',lambda:panel('notebook-tab:career','.phase20-career__terms'))
    measure('player-album',lambda:panel('notebook-career-mode:album','.notebook-album-spread'))
  ctx.close()
finally:
 server.shutdown();stop.set();save_receipt()
