"""Isolated full exact old-release CacheStorage fixture, then actual root update.
Not a first-download benchmark: immutable old bytes come from verified local
Pages copies. No fabricated active/release marker; official store deep install
verifies all old data and creates the real marker. New update uses actual UI.
Usage: python ... NEW_SITE OLD_SITE CHROMIUM OUTPUT
"""
import argparse,collections,concurrent.futures,hashlib,http.server,json,mimetypes,pathlib,threading,time
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright,expect
p=argparse.ArgumentParser();p.add_argument('new_site',type=pathlib.Path);p.add_argument('old_site',type=pathlib.Path);p.add_argument('chromium');p.add_argument('output',type=pathlib.Path);a=p.parse_args()
a.output.mkdir(parents=True,exist_ok=True)
new=a.new_site.resolve();old=a.old_site.resolve()
oldroot=old/'teacher-hell';newroot=new/'teacher-hell'
prior=json.loads((oldroot/'three-page-release.json').read_bytes());current=json.loads((newroot/'three-page-release.json').read_bytes())
oldpath=f'preview/player-resources-{prior["releaseId"][:16]}.json';newpath=f'preview/player-resources-{current["releaseId"][:16]}.json'
oldmanifest=json.loads((oldroot/oldpath).read_bytes());newmanifest=json.loads((newroot/newpath).read_bytes())
def digest(b):return hashlib.sha256(b).hexdigest()
def verify(row):
 data=(oldroot/row['path']).read_bytes()
 assert len(data)==row['size'] and digest(data)==row['sha256'],row['path']
with concurrent.futures.ThreadPoolExecutor(max_workers=12) as pool:
 list(pool.map(verify,oldmanifest['files']))
print(json.dumps({'oldExactManifestRowsSHA256':len(oldmanifest['files']),'oldRelease':prior['releaseId']}),flush=True)
selected=[r for r in oldmanifest['files'] if r['background']!='mobile']
unique={r['sha256']:r for r in selected}
def mime(path):
 suffix=pathlib.Path(path).suffix.lower()
 return {'.js':'text/javascript','.json':'application/json','.css':'text/css','.md':'text/plain','.ogg':'audio/ogg','.html':'text/html'}.get(suffix,mimetypes.guess_type(path)[0] or 'application/octet-stream')
groups=[];group=[];size=0
for row in unique.values():
 if group and size+row['size']>12*1024*1024:groups.append(group);group=[];size=0
 group.append({'path':row['path'],'sha256':row['sha256'],'size':row['size'],'offset':size,'mime':mime(row['path'])});size+=row['size']
if group:groups.append(group)
print(json.dumps({'fixtureDesktopRows':len(selected),'fixtureUniqueBodies':len(unique),'fixtureGroups':len(groups),'fixtureBytes':sum(r['size'] for r in unique.values())}),flush=True)
mode={'site':old,'label':'seed'};hits=collections.Counter()
class Handler(http.server.SimpleHTTPRequestHandler):
 def __init__(self,*args,**kw):super().__init__(*args,directory=mode['site'],**kw)
 def log_message(self,*_):pass
 def do_GET(self):
  path=urlsplit(self.path).path;hits[(mode['label'],path)]+=1
  try:
   if path=='/teacher-hell/.p29-fixture-seed':
    data=b'<!doctype html><title>Isolated cache fixture</title>';self.send_response(200);self.send_header('Content-Type','text/html');self.send_header('Content-Length',str(len(data)));self.end_headers();self.wfile.write(data);return
   prefix='/teacher-hell/.p29-fixture-group/'
   if path.startswith(prefix):
    group=groups[int(path.removeprefix(prefix))];n=sum(r['size'] for r in group)
    self.send_response(200);self.send_header('Content-Type','application/octet-stream');self.send_header('Content-Length',str(n));self.end_headers()
    for row in group:
     data=(oldroot/row['path']).read_bytes()
     assert len(data)==row['size']
     self.wfile.write(data)
    return
   if mode['label']=='update' and ('/student-narrations/' in path or '/player-packs/' in path):time.sleep(.12)
   return super().do_GET()
  except (ConnectionError,BrokenPipeError):pass
server=http.server.ThreadingHTTPServer(('127.0.0.1',0),Handler);threading.Thread(target=server.serve_forever,daemon=True).start()
base=f'http://127.0.0.1:{server.server_port}/teacher-hell/'
def ready(page,rid,timeout=600):
 deadline=time.monotonic()+timeout;report=0
 while time.monotonic()<deadline:
  assert not page.locator('html').get_attribute('data-release-error'),page.locator('body').inner_text()
  if page.get_by_role('button',name='導師生涯指南',exact=True).is_visible():
   expect(page.locator('html')).to_have_attribute('data-release-id',rid);return
  if time.monotonic()>report:
   status=page.locator('.player-download [data-status]')
   if status.count():print(json.dumps({'playerDownload':status.inner_text(),'releaseId':rid}),flush=True)
   report=time.monotonic()+15
  page.wait_for_timeout(1000)
 raise AssertionError('Verified game entry timeout: '+page.locator('body').inner_text()[:500])
try:
 with sync_playwright() as pw:
  profile=a.output/'isolated-profile';profile.mkdir(exist_ok=True)
  ctx=pw.chromium.launch_persistent_context(str(profile),executable_path=a.chromium,viewport={'width':1280,'height':800},args=['--no-sandbox','--disable-dev-shm-usage','--disk-cache-size=10485760'])
  page=ctx.new_page();errors=[];page.on('pageerror',lambda e:errors.append(str(e)));page.on('console',lambda m:print(m.text,flush=True) if m.text.startswith('FIXTURE ') else None)
  print('starting isolated verified full old cache fixture',flush=True)
  page.goto(base+'.p29-fixture-seed',wait_until='domcontentloaded')
  storepath=next(r['path'] for r in oldmanifest['files'] if '/player-resource-store.r-' in r['path'])
  result=page.evaluate("""async ({groups,manifestPath,storePath,rid})=>{
    const root=new URL('./',location.href);
    const {CACHE,resourceKey,sha256,verifiedCatalog,createResourceStore}=await import(new URL(storePath,root));
    const common=await(await fetch(new URL('three-page-release.json',root))).arrayBuffer();
    const seal=JSON.parse(new TextDecoder().decode(common)),meta=await(await fetch(new URL('preview/release.json',root))).json();
    if(await sha256(common)!==meta.commonSHA256||meta.releaseId!==rid)throw Error('Fixture base seal mismatch');
    const manifest=await verifiedCatalog(root,manifestPath,{...seal,...meta});
    const cache=await caches.open(CACHE),start=performance.now();
    let complete=0,bytes=0;
    for(let g=0;g<groups.length;g++){
      const data=await(await fetch(new URL('.p29-fixture-group/'+g,root),{cache:'no-store'})).arrayBuffer();
      let cursor=0;const rows=groups[g];
      await Promise.all(Array.from({length:Math.min(24,rows.length)},async()=>{
       for(let i;(i=cursor++)<rows.length;){
        const row=rows[i],body=new Uint8Array(data,row.offset,row.size);
        if(await sha256(body)!==row.sha256)throw Error('Fixture content hash mismatch '+row.path);
        await cache.put(resourceKey(root,row.sha256),new Response(body,{headers:{'content-type':row.mime,'x-player-bytes':String(row.size)}}));
        complete++;bytes+=row.size;
       }
      }));
      if(g%5===0||g===groups.length-1)console.log('FIXTURE '+JSON.stringify({groups:g+1,totalGroups:groups.length,complete,bytes,elapsedMs:Math.round(performance.now()-start)}));
    }
    console.log('FIXTURE running official deep install/activation with network forbidden');
    const store=createResourceStore({root,cache,device:navigator,fetcher:()=>{throw Error('missing exact old fixture body')}});
    const record=await store.install(manifest,{deep:true,retries:0,beforeActivate:async()=>{
      const latest=await(await fetch(new URL('preview/release.json',root),{cache:'no-store'})).json();
      if(latest.releaseId!==rid||latest.commonSHA256!==meta.commonSHA256)throw Error('Fixture old source changed');
    }});
    return {fixtureBytes:bytes,completed:complete,activated:record.manifest.releaseId,paths:Object.keys(record.paths).length};
  }""",{'groups':groups,'manifestPath':oldpath,'storePath':storepath,'rid':prior['releaseId']})
  assert result['fixtureBytes']==sum(r['size'] for r in unique.values()) and result['completed']==len(unique) and result['activated']==prior['releaseId'] and result['paths']==len(selected),result
  print(json.dumps({'officialDeepOldFixtureActivated':result,'notFirstInstallBenchmark':True}),flush=True)
  mode.update(site=old,label='old-entry')
  page.goto(base,wait_until='domcontentloaded');ready(page,prior['releaseId'])
  print('actual old root opened from verified cache',flush=True)
  mode.update(site=new,label='update')
  updated=ctx.new_page();updated.on('pageerror',lambda e:errors.append(str(e)));updated.goto(base,wait_until='domcontentloaded')
  # New automatic update may complete fast. Pause only if the real UI permits.
  updated.wait_for_function("document.querySelector('.player-download [data-pause]:not([hidden])') || document.documentElement.dataset.releaseId || document.documentElement.dataset.releaseError",timeout=90000)
  paused=False
  pause=updated.locator('.player-download [data-pause]')
  if pause.is_visible():
   pause.click();expect(updated.locator('body')).to_contain_text('已暫停',timeout=60000)
   paused=True
   updated.close();updated=ctx.new_page();updated.goto(base,wait_until='domcontentloaded')
  ready(updated,current['releaseId'])
  actual=updated.evaluate("""async ids=>Promise.all(ids.map(async id=>{
    const logical='web/assets/characters/students/'+id+'/'+id+'-narrations.json';
    const blob=await document.studentAppearanceAsset(new URL(logical,document.baseURI));
    if(!blob)return null;return {id:JSON.parse(await blob.text()).studentId,bytes:blob.size}
  }))""",['student-001','student-044'])
  want=[{'id':f'student-{n:03d}','bytes':current['studentAppearanceNarrations'][f'web/assets/characters/students/student-{n:03d}/student-{n:03d}-narrations.json']['size']} for n in [1,44]]
  assert actual==want,actual
  assert not any(stage=='update' and '/assets/characters/students/' in path and path.endswith('.png') for stage,path in hits)
  ctx.set_offline(True);updated.reload(wait_until='domcontentloaded');ready(updated,current['releaseId'])
  offline=updated.evaluate("""async ids=>Promise.all(ids.map(async id=>{
    const b=await document.studentAppearanceAsset(new URL('web/assets/characters/students/'+id+'/'+id+'-narrations.json',document.baseURI));
    return b?{id:JSON.parse(await b.text()).studentId,bytes:b.size}:null
  }))""",['student-001','student-044'])
  assert offline==want and not errors,(offline,errors)
  out={'oldRootActual':True,'newRootActual':True,'fixtureSourceRowsVerified':len(oldmanifest['files']),'fixtureDesktopSelected':len(selected),'actualUpdatePausedAndReopened':paused,'existingPngNetworkRequests':0,'newReleaseId':current['releaseId'],'offlineReloadVerifiedNarrations':offline,'jsErrors':errors}
  (a.output/'verified-result.json').write_text(json.dumps(out,indent=2)+'\n')
  print(json.dumps(out),flush=True);ctx.close()
finally:server.shutdown()
