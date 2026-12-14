"""Small Chrome fixture using pinned real downloader/store and both navigation Workers.
Synthetic catalogs and IndexedDB sentinel: not a full Pages release or real game slots.
Requires PLAYER_MODULE_DIR, LEGACY_WORKER, CHROMIUM_BIN, OUT and optional PROFILE_PARENT.
"""
from pathlib import Path
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import urlsplit
import hashlib,json,os,threading,tempfile,collections
from playwright.sync_api import sync_playwright,expect
source=Path(os.environ['PLAYER_MODULE_DIR'])
out=Path(os.environ['OUT'])
modules=['player-download-ui.js','player-resource-store.js','player-resource-contract.js','player-resource-packs.js','device-profile.js']
sha=lambda b:hashlib.sha256(b).hexdigest()
legacy=Path(os.environ['LEGACY_WORKER']).read_bytes()
modern=(source/'player-resource-sw.js').read_bytes()
log=[];cases={};details=[];state={'version':0,'fail':False,'step':'first-install'}
data=[]
common={'stories/data/index.json':b'common source index', 'stories/formal-data/index.json':b'common official index', 'stories/p-data/index.json':b'common P index','preview/probe/common.bin':b'A'*800_000}
intentional='preview/probe/reconnect.bin'
for k in range(2):
 rid=str(k+1)*64;commit=str(k+1)*40
 assets={**common,'three-page-release.json':f'release-{k}'.encode(),f'preview/modules-{k}.json':f'modules-{k}'.encode()}
 if k: assets.update({'preview/probe/keep-during-fault.bin':b'B'*520_000,intentional:b'C'*510_000})
 worker=modern if k else legacy
 meta={'releaseId':rid,'sourceCommit':commit,'commonSHA256':sha(assets['three-page-release.json']),'moduleManifest':f'preview/modules-{k}.json','moduleManifestSHA256':sha(assets[f'preview/modules-{k}.json']),
       'tgBaseIndexSHA256':sha(assets['stories/data/index.json']),'tgIndexSHA256':sha(assets['stories/formal-data/index.json']),'pIndexSHA256':sha(assets['stories/p-data/index.json'])}
 if k:meta['playerNavigationWorkers']={'preview/player-resource-sw.js':sha(worker)}
 doc=('<!doctype html><meta charset="utf-8"><div id="app">載入</div><script type="module">import {preparePlayerResources} from "./web/player-download-ui.js";'+
  'const m='+json.dumps(meta)+'; try{await preparePlayerResources(m,m);document.querySelector("#app").textContent="fixture ready";document.documentElement.dataset.ready=m.releaseId;}catch(e){document.querySelector("#app").textContent=e.message;}</script>').encode()
 assets['preview/index.html']=doc
 manifest=json.dumps({'schema':'player-resources/1','releaseId':rid,'sourceCommit':commit,'files':[
    {'path':p,'category':'asset','sha256':sha(b),'size':len(b),'required':True,'background':'all','dependencies':[]} for p,b in assets.items()]}).encode()
 files={**assets,**{'preview/web/'+n:(source/n).read_bytes() for n in modules},'preview/player-resource-sw.js':worker,
    'preview/release.json':json.dumps(meta).encode(),f'preview/player-resources-{rid[:16]}.json':manifest,f'preview/player-resources-{rid[:16]}.json.sha256':sha(manifest).encode(),
    'stories/index.html':b'<main>Story scope fixture</main>','studio/index.html':b'<main>Studio scope fixture</main>'}
 data.append((rid,files))
class Handler(BaseHTTPRequestHandler):
 def log_message(self,*a):pass
 def do_GET(self):
  path=urlsplit(self.path).path.removeprefix('/teacher-hell/')
  if path.endswith('/'):path+='index.html'
  if path==intentional and state['fail']:
   log.append([state['step'],path,503]);return self.send_error(503)
  b=data[state['version']][1].get(path)
  if b is None:
   log.append([state['step'],path,404]);return self.send_error(404)
  log.append([state['step'],path,200])
  name='text/javascript' if path.endswith('.js') else 'text/html' if path.endswith('.html') else 'application/octet-stream'
  self.send_response(200);self.send_header('Content-Type',name);self.send_header('Content-Length',str(len(b)));self.send_header('Cache-Control','no-store')
  self.end_headers()
  try:self.wfile.write(b)
  except (OSError,ConnectionError):pass
server=ThreadingHTTPServer(('127.0.0.1',0),Handler)
threading.Thread(target=server.serve_forever,daemon=True).start()
root='http://127.0.0.1:'+str(server.server_port)+'/teacher-hell/'
active="""async()=>{const c=await caches.open('teacher-hell-player-files-v1'),root=new URL('/teacher-hell/',location.origin);
 const get=async k=>await (await c.match(new URL('.player-cache/'+k,root)))?.json();
 const l=await navigator.locks.query();
 return {active:(await get('active'))?.manifest.releaseId??null,pending:(await get('pending'))?.releaseId??null,keys:(await c.keys()).filter(r=>r.url.includes('/sha256/')).map(r=>r.url.split('/').at(-1)).sort(),controller:navigator.serviceWorker.controller?.state,held:l.held,pendingLocks:l.pending};
}"""
sentinel="""async (write)=>await new Promise((resolve,reject)=>{
 const req=indexedDB.open('rel18-fixture-not-game-slots',1);
 req.onupgradeneeded=()=>req.result.createObjectStore('sentinels');
 req.onerror=()=>reject(req.error);
 req.onsuccess=()=>{
 const db=req.result,t=db.transaction('sentinels',write?'readwrite':'readonly'),s=t.objectStore('sentinels');
 if(write){s.put('left',1);s.put('test-save-marker',2);s.put('right',3);}
 const q=s.getAll();t.oncomplete=()=>{db.close();resolve(q.result)};t.onerror=()=>reject(t.error);
 };})"""
result={'status':'incomplete','candidateModuleSHA256':{n:sha((source/n).read_bytes()) for n in modules+['player-resource-sw.js']},'oldWorkerSHA256':sha(legacy),'cases':cases,'snapshots':details,'requests':log}
try:
 with sync_playwright() as w, tempfile.TemporaryDirectory(dir=os.environ.get('PROFILE_PARENT')) as profile:
  ctx=w.chromium.launch_persistent_context(profile,executable_path=os.environ['CHROMIUM_BIN'],args=['--no-sandbox','--disable-dev-shm-usage'])
  result['browser']=ctx.browser.version
  old=ctx.new_page();old.goto(root+'preview/',wait_until='domcontentloaded')
  old.get_by_role('button',name='確認下載',exact=True).click(timeout=12000)
  expect(old.locator('#app')).to_have_text('fixture ready',timeout=12000)
  before=old.evaluate(active);details.append({'step':'old-active',**before})
  assert before['active']==data[0][0]
  mark=old.evaluate(sentinel,True);old.close()
  state.update(version=1,fail=True,step='interrupt')
  live=ctx.new_page();live.goto(root+'preview/',wait_until='domcontentloaded')
  retry=live.get_by_role('button',name='重新檢查並下載',exact=True);retry.wait_for(timeout=15000)
  half=live.evaluate(active);details.append({'step':'interrupted','UI':live.locator('body').inner_text(),**half})
  assert half['active']==data[0][0] and half['pending']==data[1][0]
  kept=sha(data[1][1]['preview/probe/keep-during-fault.bin'])
  assert kept in half['keys']
  cases['old-active-and-verified-part-retained']=True
  state.update(step='offline');ctx.set_offline(True)
  off=ctx.new_page();off.goto(root+'preview/',wait_until='domcontentloaded')
  expect(off.locator('body')).to_contain_text('已有待完成的資源更新',timeout=12000)
  cases['pending-denies-offline-downgrade']=True;off.close()
  state.update(fail=False,step='reconnect')
  ctx.set_offline(False)
  retry.click(timeout=5000)
  expect(live.locator('#app')).to_have_text('fixture ready',timeout=15000)
  final=live.evaluate(active);details.append({'step':'new-active',**final})
  assert final['active']==data[1][0] and final['pending'] is None
  assert sha(common['preview/probe/common.bin']) in final['keys'] and kept in final['keys']
  assert not any(e[0]=='reconnect' and e[1].endswith(('keep-during-fault.bin','common.bin')) for e in log)
  assert ['reconnect',intentional,200] in log
  assert live.evaluate(sentinel,False)==mark
  for p in ('stories/','studio/'):
   tab=ctx.new_page();r=tab.goto(root+p);assert r and r.ok and not r.from_service_worker
   assert tab.evaluate('navigator.serviceWorker.controller===null');tab.close()
  cases['retry-activates-without-refetching-kept-bytes']=True
  cases['idb-sentinels-and-tool-scopes-intact']=True
  result['status']='pass'
except Exception as e:
 result['error']=(str(e).splitlines() or [type(e).__name__])[0]
 raise
finally:
 out.write_text(json.dumps(result,ensure_ascii=False,indent=2)+'\n')
 server.shutdown()
