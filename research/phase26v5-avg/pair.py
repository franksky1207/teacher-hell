"""Paired official gallery with actual sealed assets. No player saves or deployment."""
import argparse, hashlib, http.server, json, mimetypes, re, threading, time, tempfile
from pathlib import Path
from urllib.parse import unquote, urlsplit
from contextlib import contextmanager
from playwright.sync_api import sync_playwright
import psutil

P=argparse.ArgumentParser(description=__doc__)
for name in ('site','base','candidate','receipt'): P.add_argument('--'+name,type=Path,required=True)
P.add_argument('--chrome',type=Path)
P.add_argument('--webkit',action='store_true')
a=P.parse_args()
rid=json.loads((a.site/'three-page-release.json').read_bytes())['releaseId']
manifest=json.loads((a.site/f'preview/player-resources-{rid[:16]}.json').read_bytes())
rows={r['path']:r for r in manifest['files']}
gallery=f'studio/animations-r-{rid[:16]}/'
asset='preview/web/assets/'
meta='preview/web/portrait-calibration.json'
SEED='''<!doctype html><meta charset=utf-8><script>
window.populate=async rows=>{
 const cache=await caches.open('teacher-hell-player-files-v1');
 await cache.put(new URL('/.player-cache/active',location).href,Response.json({manifest:rows.manifest}));
 for(const [path,digest] of rows.assets){
  const r=await fetch('/'+path,{cache:'no-store'}), b=await r.arrayBuffer();
  const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',b)),x=>x.toString(16).padStart(2,'0')).join('');
  if(digest!==hash)throw Error(path+' sha mismatch');
  await cache.put(new URL('/.player-cache/sha256/'+digest,location).href,new Response(b,{headers:{'content-type':r.headers.get('content-type'),'x-player-bytes':b.byteLength}}));
 }
};
</script>'''
PROBE="""(()=>{
 if(window===top)return;
 new MutationObserver(()=>{
  const form=document.querySelector('fieldset'),stage=top.__stage;
  if(stage?.painted&&!stage.enabled&&form&&!form.disabled)stage.enabled=performance.timeOrigin+performance.now();
 }).observe(document,{subtree:true,attributes:true,attributeFilter:['disabled']});
 const records=()=>top.__avg??={draws:[],decodes:[],audio:[],cache:[],error:[]};
 const decode=HTMLImageElement.prototype.decode;
 HTMLImageElement.prototype.decode=async function(...args){
  const ms=performance.now();
  try{return await decode.apply(this,args);}
  finally{records().decodes.push({url:this.currentSrc||this.src,at:performance.timeOrigin+ms,ms:performance.now()-ms});}
 };
 const draw=CanvasRenderingContext2D.prototype.drawImage;
 CanvasRenderingContext2D.prototype.drawImage=function(...args){
  const st=top.__stage;
  if(st&&!st.painted){
   st.painted=true;
   const now=performance.timeOrigin+performance.now();
   records().draws.push({label:st.label,at:now});
   if(!document.querySelector('fieldset')?.disabled)st.enabled=now;
  }
  return draw.apply(this,args);
 };
 const play=HTMLMediaElement.prototype.play;
 HTMLMediaElement.prototype.play=function(...args){records().audio.push({at:performance.timeOrigin+performance.now(),src:this.src});return play.apply(this,args);};
 addEventListener('error',e=>records().error.push(String(e.error||e.message||e.target?.src||e.target)));
})();"""
CACHE_PROBE="""(()=>{
 const match=Cache.prototype.match;
 Cache.prototype.match=async function(...args){
  const response=await match.apply(this,args);
  (window.__avg??={draws:[],decodes:[],audio:[],cache:[],error:[]}).cache.push({url:String(args[0]),hit:!!response});
  return response;
 };
})();"""
class Server(http.server.ThreadingHTTPServer):
 daemon_threads=True
 request_queue_size=64

@contextmanager
def host(arm):
 requests=[];lock=threading.Lock();clock=[0.]
 class Handler(http.server.BaseHTTPRequestHandler):
  protocol_version='HTTP/1.1'
  def log_message(self,*args):pass
  def do_GET(self):
   path=unquote(urlsplit(self.path).path).lstrip('/')
   data=None
   if path=='studio/':path+='index.html'
   if path=='seed':data=SEED.encode()
   elif '..' in path.split('/'):return self.send_error(404)
   elif arm=='new' and path.startswith(gallery):
    data=(a.candidate/'web/studio-animations'/path.removeprefix(gallery)).read_bytes()
   elif arm=='new' and path.startswith('preview/probe/'):
    name=path.removeprefix('preview/probe/')
    file=(a.candidate/'web'/name)
    data=(file if file.is_file() else a.base/'web'/name).read_bytes()
   elif path==meta:data=(a.base/'web/portrait-calibration.json').read_bytes()
   else:
    f=a.site/path
    if not f.is_file():return self.send_error(404)
    data=f.read_bytes()
    if arm=='new' and path==f'studio/release-entry-{rid[:16]}.js':
     # Use the actual overlay emitter, with only the versioned store module
     # served from the probe map rather than rebuilding the entire sealed site.
     script=(a.candidate/'scripts/three-page-pages-delta/minimal-overlay.py').read_text()
     begin=script.index("    if page == 'studio':\n        # The gallery")
     finish=script.index("    if page == 'preview':\n        launcher",begin)
     fragment='\n'.join(line[4:] for line in script[begin:finish].splitlines())
     anchor=' document.documentElement.dataset.releaseId=r.releaseId;'
     assert data.count(anchor.encode())==1
     ns={'page':'studio','s':data.decode(),'anchor':anchor,'json':json,
         'release_path':lambda _: 'preview/probe/player-resource-store.js'}
     exec(fragment,ns)
     data=ns['s'].encode()
   sent=0
   target=path.startswith(asset) or path==meta
   start=time.time()*1000
   if target:time.sleep(.100)
   total=len(data);offset=0;code=200
   range_=re.fullmatch(r'bytes=(\d+)-(\d*)',self.headers.get('Range',''))
   if range_:
    offset=int(range_[1]);end=min(total-1,int(range_[2]) if range_[2] else total-1)
    if offset>end:return self.send_error(416)
    data=data[offset:end+1];code=206
   self.send_response(code)
   self.send_header('Content-Type','text/html' if path=='seed' else mimetypes.guess_type(path)[0] or 'application/octet-stream')
   self.send_header('Content-Length',str(len(data)))
   self.send_header('Cache-Control','public, max-age=600' if target else 'no-store')
   self.send_header('Accept-Ranges','bytes')
   if code==206:self.send_header('Content-Range',f'bytes {offset}-{offset+len(data)-1}/{total}')
   self.end_headers()
   headers=time.time()*1000
   try:
    for pos in range(0,len(data),65536):
     part=data[pos:pos+65536]
     if target:
      with lock:
       now=time.monotonic()
       clock[0]=max(now,clock[0])+len(part)/(8*1024*1024)
       wait=clock[0]-now
      time.sleep(wait)
     self.wfile.write(part);sent+=len(part)
   except (BrokenPipeError,ConnectionResetError):pass
   finally:
    if target:requests.append(dict(path=path,bytes=sent,start=start,headers=headers,end=time.time()*1000,status=code))
 with Server(('127.0.0.1',0),Handler) as server:
  t=threading.Thread(target=server.serve_forever,daemon=True);t.start()
  try:yield f'http://127.0.0.1:{server.server_port}',requests
  finally:server.shutdown();t.join()

def stage(page,label,action,requests):
 index=len(requests)
 page.evaluate('label=>{window.__stage={label,painted:false,start:performance.timeOrigin+performance.now()}}',label)
 rss=[];done=threading.Event()
 def sample_memory():
  while not done.is_set():
   readings=[]
   for proc in psutil.Process().children(recursive=True):
    try:
     if re.search('chrome|MiniBrowser|WebKit|WebProcess|NetworkProcess|GPUProcess',proc.name(),re.I):readings.append(proc.memory_info().rss)
    except (psutil.NoSuchProcess,psutil.AccessDenied):pass
   rss.append(sum(readings));done.wait(.025)
 sampling=threading.Thread(target=sample_memory,daemon=True);sampling.start()
 try:
  action()
  page.wait_for_function('window.__stage.enabled',timeout=25000)
 finally:
  done.set();sampling.join()

 measured=page.evaluate("""()=>{const end=performance.timeOrigin+performance.now(), stage=window.__stage, probe=window.__avg;
 const frame=document.querySelector('.film-player iframe'), win=frame.contentWindow, doc=frame.contentDocument;
 return {...stage,readyMs:stage.enabled-stage.start,firstPaintMs:probe.draws.findLast(d=>d.label===stage.label)?.at-stage.start,
 scene:doc.querySelector('#scene').value,version:doc.querySelector('#variant').selectedIndex,
 decodes:probe.decodes.filter(d=>d.at>=stage.start),cache:probe.cache.splice(0),audio:probe.audio.filter(d=>d.at>=stage.start),errors:[...probe.error],
 resources:win.performance.getEntriesByType('resource').filter(d=>d.startTime+win.performance.timeOrigin>=stage.start)
 .map(d=>({url:d.name,waitMs:d.responseStart-d.requestStart,bodyMs:d.responseEnd-d.responseStart,transferred:d.transferSize,body:d.encodedBodySize})),
 decodedBudget:win.eval('typeof decodedBytes==="number"?decodedBytes:null'),
 frameDigest:doc.querySelector('canvas').toDataURL()};}""")
 measured['frameDigest']=hashlib.sha256(measured['frameDigest'].encode()).hexdigest()
 measured['network']=requests[index:]
 measured['browserGroupRssMiB']={'before':rss[0]/2**20,'peak':max(rss)/2**20,'after':rss[-1]/2**20}
 return measured

@contextmanager
def context(p,browser):
 options=dict(viewport={'width':390,'height':844},reduced_motion='reduce',has_touch=True)
 if not a.webkit:
  with browser.new_context(**options) as ctx:yield ctx
  return
 # WebKit's ephemeral contexts in this Linux build clear test Cache Storage
 # between top-level documents. Exercise persistent storage as Safari does.
 with tempfile.TemporaryDirectory(prefix='studio-webkit-') as profile:
  with p.webkit.launch_persistent_context(profile,headless=True,**options) as ctx:yield ctx

with sync_playwright() as p:
 browser=None if a.webkit else p.chromium.launch(headless=True,executable_path=str(a.chrome),args=['--no-sandbox','--disable-gpu'])
 report={'browser':browser.version if browser else 'Playwright WebKit (persistent)', 'webkit':a.webkit,'release':rid,'shape':{'addedHeadersMs':100,'sharedMiBps':8},'cases':{}}
 for arm in ('base','new'):
  with host(arm) as (url,requests):
   for preloaded in (False,True):
    with context(p,browser) as ctx:
     page=ctx.pages[0] if ctx.pages else ctx.new_page()
     page.add_init_script(PROBE);page.add_init_script(CACHE_PROBE)
     if preloaded:
      page.goto(url+'/seed')
      page.evaluate('params=>populate(params)',{'manifest':manifest,'assets':[(path,r['sha256']) for path,r in rows.items() if
           path==meta or ('/school-classroom-day.webp' in path or '/school-field-day.webp' in path or '/school-anniversary-stalls-day.webp' in path) or
           path.endswith('/school.ogg') or path.endswith('/playful.ogg') or re.search(r'/student-(?:(?:001|015|021|030)-full-sheet-uniform-summer|(?:002|022)-full-sheet-sports-winter)\.png$',path)]})
      assert page.evaluate("async()=>!!await (await caches.open('teacher-hell-player-files-v1')).match(new URL('/.player-cache/active',location).href)")
     page.goto(url+'/studio/',wait_until='networkidle')
     report['browserUA']=page.evaluate('navigator.userAgent')
     page.locator('#studio-tab-animations').wait_for(timeout=20000)
     if preloaded:assert page.evaluate("async()=>!!await (await caches.open('teacher-hell-player-files-v1')).match(new URL('/.player-cache/active',location).href)"), 'seed cache lost across same-origin navigation'
     acts=[('first-A01',lambda:page.locator('#studio-tab-animations').click()),
           ('repeat-A01',lambda:page.locator('.film-list [data-code=A01]').click()),
           ('switch-A02',lambda:page.locator('.film-list [data-code=A02]').click()),
           ('return-A01',lambda:page.locator('.film-list [data-code=A01]').click())]
     samples=[stage(page,k,act,requests) for k,act in acts]
     assert [r['scene'] for r in samples]==['A01','A01','A02','A01']
     assert all(not r['errors'] and r['firstPaintMs']>=0 for r in samples)
     key=f'{arm}-'+('download-cache' if preloaded else 'fresh')
     if arm=='new':
      page.goto(url+'/studio/#animations/A02/3',wait_until='domcontentloaded')
      player=page.frame_locator('.film-player iframe')
      player.locator('fieldset:enabled').wait_for(timeout=25000)
      assert player.locator('#variant').evaluate('el=>el.selectedIndex')==2
      # Test explicit user play, seeking and replay after network/cache setup.
      player.locator('#play').click()
      player.locator('input').evaluate('(el)=>new Promise((res,rej)=>{const stop=performance.now()+2000;const poll=()=>Number(el.value)>0.02?res():performance.now()>stop?rej(Error("playhead stalled")):requestAnimationFrame(poll);poll()})')
      assert not page.evaluate('window.__avg?.error?.length??0')
      samples[-1]['deepLinkVersion3AndPlayback']=True
     report['cases'][key]=samples
     print(key,[(m['readyMs'],m['firstPaintMs'],len(m['network']),len(m['decodes'])) for m in samples],flush=True)
     a.receipt.write_text(json.dumps(report,ensure_ascii=False,indent=2)+'\n')
 if browser:browser.close()
