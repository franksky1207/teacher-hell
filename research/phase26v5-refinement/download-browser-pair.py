"""Matched formal download entry and actual sealed bytes, localhost HTTP/1.1.
The host and browser profile are isolated; no gameplay, slots, Pages or saves."""
import argparse, collections, hashlib, http.server, json, mimetypes, os, shutil, socket, tempfile, threading, time
from contextlib import contextmanager
from pathlib import Path, PurePosixPath
from urllib.parse import unquote,urlsplit
from playwright.sync_api import sync_playwright
import psutil
P=argparse.ArgumentParser(description=__doc__)
for k in ('repo','base','site','overlay','chrome','receipt'):P.add_argument('--'+k,type=Path,required=True)
P.add_argument('--scratch',type=Path,required=True)
P.add_argument('--delay-ms',type=float,default=65)
P.add_argument('--rate-mib',type=float,default=25)
P.add_argument('--arm',choices=('base','new'),action='append')
P.add_argument('--webkit',action='store_true')
a=P.parse_args()
meta=json.loads((a.site/'preview/release.json').read_bytes())
seal=json.loads((a.site/'three-page-release.json').read_bytes())
manifest=json.loads(next((a.site/'preview').glob('player-resources-*.json')).read_bytes())
selected=[r for r in manifest['files'] if r['background']!='desktop']
unique={r['sha256']:r for r in selected}
target_bytes=sum(r['size'] for r in unique.values())
paths=set(x['path'] for x in selected)
request_paths=paths|{x['path'] for x in json.loads(next((a.overlay/'preview').glob('player-resources-*.json')).read_bytes())['packs']}
ua='Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Mobile/15E148 Safari/604.1'
instrument="""(()=>{
 const stats={}, responseMetrics=new WeakSet();
 const record=(k,n,bytes=0)=>{const s=stats[k]??={calls:0,totalMs:0,maximumMs:0,bytes:0};s.calls++;s.totalMs+=n;s.maximumMs=Math.max(s.maximumMs,n);s.bytes+=bytes;};
 const original=window.fetch;
 let active=0,max=0;
 window.fetch=async(...args)=>{
  const path=new URL(args[0]?.url??args[0],location).pathname;
  const target=!path.includes('player-resources-')&&path!='/preview/release.json'&&!path.endsWith('player-resource-sw.js');
  const t=performance.now();
  if(target)max=Math.max(max,++active);
  try{const r=await original(...args);if(target){responseMetrics.add(r);record('network_headers',performance.now()-t);}return r;}
  finally{if(target)active--;}
 };
 const ab=Response.prototype.arrayBuffer;
 Response.prototype.arrayBuffer=async function(...args){const now=performance.now();const value=await ab.apply(this,args);
  if(responseMetrics.has(this))record('network_body',performance.now()-now,value.byteLength);return value;
 };
 for(const key of ['put','keys','match']){
  const original=Cache.prototype[key];
  Cache.prototype[key]=async function(...args){const t=performance.now();try{return await original.apply(this,args);}
   finally{record('cache_'+key,performance.now()-t);}
  };
 }
 let progressWrites=0,progressCallbackMs=0;
 new MutationObserver(rs=>{const t=performance.now();for(const r of rs)if(r.target.matches?.('[data-status]'))progressWrites++;progressCallbackMs+=performance.now()-t;})
 .observe(document,{subtree:true,childList:true});
 window.dlMetrics=()=>({stats,maxConcurrentHeaders:max,progressWrites,progressObserverMs:progressCallbackMs});
})();"""
class Shape:
 def __init__(self):self.lock=threading.Lock();self.after=0.;self.count=collections.Counter();self.sent=0
 def pace(self,n):
  if not a.rate_mib:return
  with self.lock:
   now=time.monotonic();self.after=max(now,self.after)+n/(a.rate_mib*1024**2);wait=self.after-now
  if wait>0:time.sleep(wait)
def handler(arm,shape):
 src=a.base/'web' if arm=='base' else a.repo/'web'
 sw=(src/'player-resource-sw.js').read_bytes()
 digest=hashlib.sha256(sw).hexdigest()
 release={**seal,**meta,'playerNavigationWorkers':{'preview/player-resource-sw.js':digest}}
 html=('<!doctype html><html lang="zh-Hant"><meta charset="utf-8"><main id="app"></main><script type="module">\n'
       "import {preparePlayerResources} from '/probe/player-download-ui.js';\n"
       f"const release={json.dumps(release)};\n"
       "const started=performance.now();window.downloadClock={started};\n"
       "preparePlayerResources(release,{commonSHA256:release.commonSHA256},{root:new URL('/',location)})"
       ".then(()=>{window.downloadClock.finished=performance.now();document.querySelector('#app').textContent='下載完成';})"
       ".catch(e=>{window.errorText=e.stack;document.querySelector('#app').textContent=e.message;});</script>").encode()
 class Handler(http.server.BaseHTTPRequestHandler):
  protocol_version='HTTP/1.1'
  def setup(self):
   super().setup();self.connection.setsockopt(socket.IPPROTO_TCP,socket.TCP_NODELAY,1)
  def log_message(self,fmt,*details):pass
  def do_GET(self):
   parsed=urlsplit(self.path);path=unquote(parsed.path).lstrip('/')
   delay=path in request_paths and path!='preview/index.html'
   if delay:time.sleep(a.delay_ms/1000)
   typ=None
   if path=='preview/':b=html;typ='text/html; charset=utf-8'
   elif path=='preview/player-resource-sw.js':b=sw;typ='text/javascript'
   elif path.startswith('probe/') and path.split('/')[-1] in ('player-download-ui.js','player-resource-store.js','player-resource-contract.js','device-profile.js','player-resource-packs.js'):
    b=(src/path.split('/')[-1]).read_bytes();typ='text/javascript'
   else:
    if '..' in PurePosixPath(path).parts:return self.send_error(404)
    p=a.overlay/path if arm=='new' and (a.overlay/path).is_file() else a.site/path
    if not p.is_file():return self.send_error(404)
    b=p.read_bytes()
   self.send_response(200)
   self.send_header('Content-Type',typ or ('text/javascript' if path.endswith('.js') else mimetypes.guess_type(path)[0] or 'application/octet-stream'))
   self.send_header('Content-Length',str(len(b)));self.send_header('Cache-Control','no-store');self.end_headers()
   if delay:
    with shape.lock:shape.count[path]+=1
   try:
    for offset in range(0,len(b),64*1024):
     body=b[offset:offset+64*1024]
     if delay:shape.pace(len(body))
     self.wfile.write(body)
     if delay:
      with shape.lock:shape.sent+=len(body)
   except (BrokenPipeError,ConnectionResetError):pass
 return Handler
class Server(http.server.ThreadingHTTPServer):
 daemon_threads=True
 request_queue_size=32
@contextmanager
def endpoint(arm):
 shape=Shape()
 with Server(('127.0.0.1',0),handler(arm,shape)) as server:
  thread=threading.Thread(target=server.serve_forever,daemon=True);thread.start()
  try:yield f'http://127.0.0.1:{server.server_port}',shape
  finally:server.shutdown();thread.join()
res={'sourceRelease':manifest['releaseId'],'scope':'local shaped HTTP/1.1, actual pinned manifest and bytes, official download UI with iPhone device selection; no hardware Safari claim',
 'settings':{'addedHeaderLatencyMs':a.delay_ms,'sharedMiBPerSecondCap':a.rate_mib,'browser':'Playwright WebKit' if a.webkit else str(a.chrome.name)},
 'files':len(selected),'selectedBytes':sum(r['size'] for r in selected),'uniqueBytes':target_bytes,'runs':{}}
for arm in a.arm or ['base','new']:
 with endpoint(arm) as (origin,shaped),sync_playwright() as p:
  scratch=Path(tempfile.mkdtemp(prefix='teacher-dl-',dir=a.scratch))
  try:
   if a.webkit:ctx=p.webkit.launch_persistent_context(str(scratch),headless=True,viewport={'width':390,'height':844},user_agent=ua)
   else:ctx=p.chromium.launch_persistent_context(str(scratch),headless=True,executable_path=str(a.chrome),viewport={'width':390,'height':844},user_agent=ua,
     args=['--no-sandbox','--disk-cache-size=1048576','--disable-gpu','--renderer-process-limit=2'])
   page=ctx.pages[0];page.add_init_script(instrument)
   page.on('pageerror',lambda e:print('browser',str(e),flush=True))
   page.goto(origin+'/preview/',wait_until='domcontentloaded')
   page.wait_for_function("document.querySelector('[data-start]')||window.errorText",timeout=20000)
   error=page.evaluate('window.errorText')
   if error:raise RuntimeError(error)
   print(arm,'ready',flush=True)
   started=page.evaluate("""() => {const t=performance.now();document.querySelector('[data-start]').click();return t;}""")
   launching=time.time();observations=[]
   for _ in range(50):
    try:
     page.wait_for_function("window.downloadClock.finished||window.errorText||!document.querySelector('[data-start]')||(document.querySelector('[data-status]')?.textContent.startsWith('下載未完成'))",timeout=10000)
     break
    except Exception as exc:
     rss=sum(c.memory_info().rss for c in psutil.Process().children(recursive=True) if c.is_running())
     row={'wallSeconds':round(time.time()-launching,1),'requests':sum(shaped.count.values()),'actualBytes':shaped.sent,
        'childRSSMiB':round(rss/1024**2,1),'scratchFreeMiB':round(shutil.disk_usage(str(scratch)).free/1024**2,1)}
     print(arm,row,flush=True);observations.append(row)
     if 'timeout' not in str(exc).lower():raise
   else:raise RuntimeError('Download timed out with no completion')

   result=page.evaluate("""async ({started})=>{
    if(!window.downloadClock.finished)throw new Error(window.errorText||document.querySelector('[data-status]').textContent);
    const c=await caches.open('teacher-hell-player-files-v1'),k=await c.keys();
    const actual=k.filter(x=>x.url.includes('/sha256/')).map(x=>x.url.split('/sha256/')[1]).sort();
    const active=await(await c.match(location.origin+'/.player-cache/active')).json();
    return {elapsedMs:window.downloadClock.finished-started,uiReadyMs:started-window.downloadClock.started,keys:actual,
      activeId:active.manifest.releaseId,pathCount:Object.keys(active.paths).length,metrics:window.dlMetrics()};
   }""",{'started':started})
   assert result['keys']==sorted(unique) and result['pathCount']==len(selected) and result['activeId']==manifest['releaseId'],str(len(result['keys']))
   del result['keys']
   result['observations']=observations
   result['networkRequests']=sum(shaped.count.values());result['duplicateRequests']=sum(n-1 for n in shaped.count.values())
   result['actualBytes']=shaped.sent
   result['actualMiBps']=result['actualBytes']/1024**2/(result['elapsedMs']/1000)
   result['confirmedFilesPerSecond']=len(selected)/(result['elapsedMs']/1000)
   res['runs'][arm]=result
   a.receipt.write_text(json.dumps(res,ensure_ascii=False,indent=2)+'\n')
   print(arm,result['elapsedMs'],result['networkRequests'],flush=True)
   ctx.close()
  except Exception as error:
   res['error']={'arm':arm,'detail':str(error),'requests':sum(shaped.count.values()),'bytes':shaped.sent,
     'scratchFreeMiB':shutil.disk_usage(scratch).free/1024**2}
   a.receipt.write_text(json.dumps(res,ensure_ascii=False,indent=2)+'\n')
   raise
  finally:shutil.rmtree(scratch)
