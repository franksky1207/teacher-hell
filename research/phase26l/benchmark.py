"""Play official localhost HTML with native Chromium Worker/IndexedDB; never stores source saves in receipts."""
import argparse, gzip, hashlib, io, json, os, platform, re, tempfile, threading, time
from pathlib import Path
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from playwright.sync_api import sync_playwright, expect
import psutil

parser=argparse.ArgumentParser(description=__doc__)
for x in ['dist','save','chrome','output','commit']:parser.add_argument('--'+x,required=True)
parser.add_argument('--seconds',type=int,default=605)
parser.add_argument('--pace',type=float,default=3.5,help='real seconds reserved between allowed UI actions')
parser.add_argument('--no-idle',action='store_true',help='omit separate 30 s / 120 s reading series, not counted as active play')
parser.add_argument('--mode',choices=['active','sealed','late'],default='active')
parser.add_argument('--no-probe',action='store_true')
parser.add_argument('--allow-large',action='store_true',help='explicit authorization to run the costly large comparison')
parser.add_argument('--test-pagehide',action='store_true',help='small lawful opening only: dispatch pagehide after two saves')
parser.add_argument('--reopen-once',action='store_true',help='if small UI work stalls once, reopen the latest durable slot using normal controls')
parser.add_argument('--max-writes',type=int,default=20)
parser.add_argument('--closed-engineering-profile',type=Path)
parser.add_argument('--port',type=int,default=0)
a=parser.parse_args()
if a.mode in ['late','sealed'] and not a.allow_large:
 parser.error('A large old v3 run requires --allow-large; use a small lawful opening by default')
if a.closed_engineering_profile and (a.mode!='sealed' or not a.port or
 '.phase26f-private' not in a.closed_engineering_profile.resolve().parts):
 parser.error('only the closed isolated 26-F engineering copy, with its original loopback port, can be reused')
root=Path(a.dist).resolve(); source=Path(a.save).resolve(); output=Path(a.output).resolve()
output.parent.mkdir(parents=True,exist_ok=True)
os.environ['TMPDIR']=str(output.parent); tempfile.tempdir=str(output.parent)
def digest(p):
 with p.open('rb') as f:return hashlib.file_digest(f,'sha256').hexdigest()
initial=digest(source)
if a.mode=='sealed':assert initial=='2ba3f0efdce7eb796da5aca6728156b509b45260b499adabda05d5eed5df8e41'
if a.mode=='late':assert initial=='60618d26a00eadc28626a1e978cacc27366a9a90aaed9578a74a011df05deb37'
probe=Path(__file__).with_name('passive-worker.js').read_text()
def patches(path,s):
 def swap(old,new):
  nonlocal s
  assert s.count(old)==1,(path,old)
  s=s.replace(old,new,1)
 def wrap(name,stage,fields='{}',is_async=False):
  signature=('async ' if is_async else '')+'function '+name+'('
  match=re.search(r'(?m)^[ 	]*(export )?'+re.escape(signature),s)
  assert match,(path,name)
  args='...args'; call=('await ' if is_async else '')+name+'26I(...args)'
  swap(match.group(0),f"{match.group(1) or ''}{signature}{args}){{const t=performance.now();try{{return {call};}}finally{{globalThis.phase26gPerf?.('{stage}',t,{fields});}}}}\n"+signature.replace(name+'(',name+'26I('))
 if path=='/web/progress-worker.js':
  return probe+'\n'+s
 if path=='/src/storage/format.js':
  parse=next(line for line in s.splitlines() if line.strip().startswith('const parsed=') and 'text=null;' in line)
  swap(parse,"  const started=performance.now(),chars=text.length;\n"+parse+"\n  globalThis.phase26gPerf?.('v3-json-parse-or-seal',started,{chars});")
  wrap('restoreOwnedText','restoreOwnedText','{}',True)
  wrap('checkedSave','checkedSave',"{world:globalThis.phase26iId?.(args[0]?.world),opening:globalThis.phase26iId?.(args[0]?.opening),live:args[2]===true}")
 if path=='/src/runtime/model.js':
  if 'function parseStoredTransactionSource(' in s:
   swap('  const value=JSON.parse(text);','  const started=performance.now(),value=JSON.parse(text);globalThis.phase26gPerf?.("v3-json-parse",started);')
   seal='sealTransactionData' if 'function sealTransactionData(' in s else 'seal'
   swap(f'  {seal}(value);\n  if(value?.world',f'  const sealStart=performance.now();{seal}(value);globalThis.phase26gPerf?.("immutable-input-seal",sealStart);\n  if(value?.world')
  if 'function checkedLedgerPrefix(' in s:
   swap('function checkedLedgerPrefix(world,prior){','''function checkedLedgerPrefix(world,prior){
  const t=performance.now(),answer=checkedLedgerPrefix26L(world,prior),r=runtimeOf(world);
  globalThis.phase26gPerf?.('ledger-proof-scope',t,{revision:r.revision,sharedHistory:answer?.history.length??0,
   sharedCommits:answer?.commits.length??0,intrinsicHistory:r.history.length-(answer?.history.length??0),
   intrinsicCommits:r.commits.length-(answer?.commits.length??0),historyReferencesRechecked:r.history.length});
  return answer;
}
function checkedLedgerPrefix26L(world,prior){''')
  for name in ('validateWorldState','restoreWorldState'):
   wrap(name,name,'globalThis.phase26iId?.(args[0])')
 if path=='/src/runtime/transactions.js':
  for name in ('prepareDraft','prepareWorldOperation','prepareWorldDraftForStoredCommit'):
   if 'function '+name+'(' in s:wrap(name,name,'globalThis.phase26iId?.(args[0])')
 if path=='/src/runtime/academics.js':
  wrap('validateAcademicHistory','validateAcademicHistory','globalThis.phase26iId?.(args[0])')
  if 'function replayAcademicProjection(' in s:
   swap(' for(let i=start;i<history.length;i++){',' const probeStart=performance.now();let replayed=0;\n for(let i=start;i<history.length;i++){')
   swap("  if(h.type==='academic')applyAcademic(s,structuredClone(h.data.input),restoreRandom(h.data.randomBefore),h.data.version);","  if(h.type==='academic'){replayed++;applyAcademic(s,structuredClone(h.data.input),restoreRandom(h.data.randomBefore),h.data.version);}")
   swap(' return s;\n}\nfunction academicProjection',' globalThis.phase26jReplay?.(w,probeStart,start,replayed);\n return s;\n}\nfunction academicProjection')
  else:
   swap(" for(let i=owned?.cursor??0;i<history.length;i++){const h=history[i];if(h.type==='academic')applyAcademic(s,structuredClone(h.data.input),restoreRandom(h.data.randomBefore),h.data.version);}",""" const start=owned?.cursor??0,t=performance.now();let replayed=0;
 for(let i=start;i<history.length;i++){const h=history[i];if(h.type==='academic'){replayed++;applyAcademic(s,structuredClone(h.data.input),restoreRandom(h.data.randomBefore),h.data.version);}}
 globalThis.phase26jReplay?.(w,t,start,replayed);""")
 if path=='/src/storage/verified-import.js':
  if 'function prepareVerifiedStoredCommit(' in s:
   wrap('prepareVerifiedStoredCommit','prepareVerifiedCommit',"{world:globalThis.phase26iId?.(args[0]),opening:globalThis.phase26iId?.(args[1]),storedOpening:true}")
  swap('export const prepareVerifiedCommit=(world,opening)=>capsuleFor(createSave(world,opening));',"""export function prepareVerifiedCommit(world,opening){
   const t=performance.now();try{return capsuleFor(createSave(world,opening));}
   finally{globalThis.phase26gPerf?.('prepareVerifiedCommit',t,{world:globalThis.phase26iId?.(world),opening:globalThis.phase26iId?.(opening)});}
  }""")
 if path=='/src/storage/indexeddb.js':
  swap("  let index=0,total=0;const decoder", "  const unpackStart=performance.now();\n  let index=0,total=0;const decoder")
  swap("return parts.join('');","""const decompressed=parts.join('');
  globalThis.phase26gPerf?.('gzip-inflate-decode',unpackStart,{bytes:total});return decompressed;""")
  wrap('packGzipChunks','pack-gzip-wall-includes-stringify','{}',True)
  swap("  return {pages,metadata:{format:2,codec:'gzip',rawBytes,sha256:await pageDigest(pages),chunkCount:pages.length}};", """  const proofStart=performance.now();
  const checksum=await pageDigest(pages);
  const response=await fetch('/__proof26l',{method:'POST',body:new Blob(pages)});
  const proof=await response.json();
  if(!response.ok||proof.compressedSha256!==checksum||proof.rawBytes!==rawBytes)throw Error('benchmark proof failed');
  globalThis.phase26gPerf?.('portable-and-physical-digest',proofStart,proof);
  return {pages,metadata:{format:2,codec:'gzip',rawBytes,sha256:checksum,chunkCount:pages.length}};""")
  wrap('writeOwned','writeOwned','{}',True)
  swap('  let rawBytes=0;', '  let stringifyMs=0;let rawBytes=0;')
  swap('    const {value,done}=chunks.next();','    const t=performance.now(),{value,done}=chunks.next();stringifyMs+=performance.now()-t;')
  swap('  if(used)pages.push(pending.slice(0,used));','  if(used)pages.push(pending.slice(0,used));globalThis.phase26gPerf?.("streamed-serialization",performance.now()-stringifyMs,{rawBytes});')
 return s
paths=['/web/progress-worker.js','/src/storage/format.js','/src/storage/indexeddb.js','/src/runtime/academics.js','/src/runtime/model.js','/src/runtime/transactions.js','/src/storage/verified-import.js']
patched={} if a.no_probe else {p:patches(p,(root/p[1:]).read_text()).encode() for p in paths}
class Handler(SimpleHTTPRequestHandler):
 def do_POST(self):
  size=int(self.headers.get('Content-Length',0))
  if self.path!='/__proof26l' or not 0<size<=32*1024*1024:
   self.send_error(400);return
  packed=self.rfile.read(size)
  raw=hashlib.sha256();total=0
  with gzip.GzipFile(fileobj=io.BytesIO(packed)) as z:
   while True:
    b=z.read(1<<20)
    if not b:break
    total+=len(b)
    if total>256*1024*1024:
     self.send_error(400);return
    raw.update(b)
  body=json.dumps(dict(portableSha256=raw.hexdigest(),compressedSha256=hashlib.sha256(packed).hexdigest(),rawBytes=total)).encode()
  self.send_response(200);self.send_header('Content-Type','application/json');self.send_header('Content-Length',str(len(body)));self.end_headers();self.wfile.write(body)
 def log_message(self,*_):pass
 def do_GET(self):
  b=patched.get(self.path.split('?')[0])
  if b is None:return super().do_GET()
  self.send_response(200);self.send_header('Content-Type','application/javascript')
  self.send_header('Content-Length',str(len(b)));self.end_headers();self.wfile.write(b)
class Server(ThreadingHTTPServer):
 request_queue_size=64
 def handle_error(self,request,address):
  if __import__('sys').exc_info()[0] not in [BrokenPipeError,ConnectionResetError]:super().handle_error(request,address)
server=Server(('127.0.0.1',a.port),partial(Handler,directory=str(root)))
threading.Thread(target=server.serve_forever,daemon=True).start()
origin=f'http://127.0.0.1:{server.server_port}/'
spy=r"""(()=>{
 window.rows=[];window.frames=[];window.tasks=[];window.endedWorkers=0;window.createdWorkers=0;
 let last=performance.now();requestAnimationFrame(function tick(t){
  if(t-last>48)window.frames.push({t,ms:t-last});
  last=t;requestAnimationFrame(tick);
 });
 if(PerformanceObserver.supportedEntryTypes.includes('longtask'))new PerformanceObserver(l=>window.tasks.push(...l.getEntries().map(v=>({t:v.startTime,ms:v.duration})))).observe({type:'longtask',buffered:true});
 const Worker0=window.Worker;
 const safeToken=x=>x?{revision:x.revision,generation:x.generation}:null;
 window.Worker=class extends Worker0 {
  constructor(url,opts){
   super(url,opts);let pending,sequence=0;
   if(!String(url).includes('/web/progress-worker.js'))return;
   const id=++window.createdWorkers,post=this.postMessage.bind(this),end=this.terminate.bind(this);
   this.terminate=()=>{window.endedWorkers++;return end()};
   this.postMessage=(p,...args)=>{
    pending={workerId:id,t:performance.now(),k:Object.keys(p).filter(k=>!['token','expectedToken','changeClient','storySourceBase','authority','studentId','termId','slot'].includes(k))[0],view:p.view??null,
     slot:p.slot,ops:p.request?.operations?.map(q=>q.type)??[],provided:safeToken(p.token||p.expectedToken),sequence:++sequence};
    window.rows.push(pending);return post(p,...args);
   };
   this.addEventListener('message',e=>{
    if(!pending)return;
    const data=e.data;
    Object.assign(pending,{elapsed:performance.now()-pending.t,ok:data.ok,retained:data.transactionRetained??false,reading:data.reading??null,stages:data.phase26g??[],token:safeToken(data.record?.token??data.token),
      recordWorld:Boolean(data.record?.payload?.world),history:data.record?.payload?.world?.extensions?.['teacher-hell/world']?.history?.length??null});
    pending=null;
   });
  }
 };
})()"""
receipt={'mode':a.mode,'secondsRequested':a.seconds,'paceSeconds':a.pace,'commit':a.commit,'manifestSha256':digest(root/'manifest.json'),
 'startUtc':time.strftime('%Y-%m-%dT%H:%M:%SZ',time.gmtime()),'platform':platform.platform(),
 'source':{'bytes':source.stat().st_size,'sha256':initial},'samples':[],'actions':[],'windows':[],'pageErrors':[],'pageCrashes':0,'dialogs':[],'httpErrors':[]}
host=psutil.Process(); stop=threading.Event()
interval=.8
retained_cpu={}
procStart=time.monotonic()
def sample():
 while not stop.is_set():
  totals=dict(rss=0,pss=0,chromeCpuSeconds=0,chromeCount=0)
  for p in host.children(recursive=True):
   try:
    if 'chrome' not in p.name().lower():continue
    m=p.memory_full_info();t=p.cpu_times()
    totals['rss']+=m.rss;totals['pss']+=getattr(m,'pss',0);retained_cpu[(p.pid,p.create_time())]=t.user+t.system;totals['chromeCount']+=1
   except (psutil.Error,ProcessLookupError):pass
  totals['chromeCpuSeconds']=sum(retained_cpu.values());totals['s']=round(time.monotonic()-procStart,3)
  receipt['samples'].append(totals)
  stop.wait(interval)
threading.Thread(target=sample,daemon=True).start()
def save():
 tmp=output.with_suffix('.tmp');tmp.write_text(json.dumps(receipt,ensure_ascii=False,indent=2)+'\n');tmp.replace(output)
def wait_ready(pg,selector):
 expect(pg.locator(selector).first).to_be_visible(timeout=95000)
def click(pg,sel):
 pg.locator(sel).first.click(timeout=12000)
def ui(pg,act):click(pg,'[data-action="'+act+'"]')
def browser_state(pg):
 return pg.evaluate(r"""()=>({revision:document.querySelector('main.game')?.dataset.revision??null,story:document.querySelector('.story-page-number')?.textContent??null,
  date:document.querySelector('main.game .top')?.textContent.match(/\d{4}-\d{2}-\d{2}/)?.[0]??null,
  heap:performance.memory?{used:performance.memory.usedJSHeapSize,total:performance.memory.totalJSHeapSize}:null,
  rows:window.rows.length,workerTerminations:window.endedWorkers})""")
def mode_click(pg,act,selector):
 ui(pg,act)
 alt=pg.locator('.career-animation-layer button').filter(has_text='略過動畫')
 pg.wait_for_function('s=>!!document.querySelector(s)||!!document.querySelector(".career-animation-layer")',arg=selector,timeout=95000)
 if alt.is_visible():alt.click(timeout=4500)
 wait_ready(pg,selector)
def track(pg,label,fn):
 before=browser_state(pg); start=time.monotonic(); row={'label':label,'startS':start-procStart,'before':before}
 receipt['actions'].append(row)
 print('ACTION',label,flush=True)
 try:
  fn();row['ok']=True
 except Exception as e:
  row.update(ok=False,error=type(e).__name__);raise
 finally:
  row['ms']=(time.monotonic()-start)*1000
  if not pg.is_closed():
   after=browser_state(pg);row['after']=after
   row['workerIndexes']=list(range(before['rows'],after['rows']))
   receipt.update(worker=pg.evaluate('window.rows'),frames=pg.evaluate('window.frames'),longTasks=pg.evaluate('window.tasks'))
  save()
 return row
tabs={'teacher':'.teacher-record','people':'.notebook-people','classSummary':'.phase20-class-summary','academics':'.notebook-academics','events':'.phase20-log','career':'.phase20-career__terms'}
def close_book(pg):pg.get_by_role('dialog',name='筆記本').get_by_role('button',name='關閉',exact=True).click(timeout=10000)
def book(pg,which):
 ui(pg,'notebook');wait_ready(pg,'.phase20-notebook-desk')
 if not pg.locator(tabs[which]).first.is_visible():mode_click(pg,'notebook-tab:'+which,tabs[which])
def navigate_book(pg,which):mode_click(pg,'notebook-tab:'+which,tabs[which]) if not pg.locator(tabs[which]).first.is_visible() else None
def runtime_quiet(pg):
 pg.wait_for_function('()=>!document.querySelector(".operation-status") &&\n (!document.querySelector("[data-p-career-auto],[data-p-career-loading],[data-tg-career-loading]") ||\n !!document.querySelector(".overlay, [data-action=p-career-retry-load],[data-action=tg-career-retry-load]"))',timeout=175000 if a.mode=='late' else 90000)
def relationships(pg):
 click(pg,'.roster-list [data-action^="notebook-person:"]')
 wait_ready(pg,'.notebook-person-identity')
 click(pg,'.notebook-person-relations > summary')
 wait_ready(pg,'.notebook-person-relations[open]')
 click(pg,'.roster-heat > summary')
 skip=pg.locator('.career-animation-layer button').filter(has_text='略過動畫')
 if skip.is_visible():skip.click(timeout=4500)
 wait_ready(pg,'.roster-heat[open] .roster-values')
 assert pg.locator('.roster-heat[open] .roster-values tbody tr').count()>0
def native_heads(pg):
 return pg.evaluate(r"""async()=>{
 const d=await new Promise((ok,bad)=>{const x=indexedDB.open('teacher-hell:test:preview-no-events:v1:slot1',1);x.onsuccess=()=>ok(x.result);x.onerror=()=>bad(x.error)});
 try{return await new Promise((ok,bad)=>{
 const tx=d.transaction(['state','pages'],'readonly'),h=tx.objectStore('state').get('save'),cnt=tx.objectStore('pages').count();
 tx.oncomplete=()=>{const v=h.result;ok(v&&{revision:v.token.revision,generation:v.token.generation,rawBytes:v.rawBytes,pages:cnt.result,physicalSha256:v.sha256});};tx.onabort=()=>bad(tx.error);
 });}finally{d.close();}
 }""")
selectors=[
 ('animation','.career-animation-layer button'),
 ('story-choice','[data-option-id][data-story-action=select]'),
 ('story-next','[data-story-action=next]'),
 ('story-confirm','[data-story-action=confirm]'),
 ('story-finish','[data-story-action=finish]'),
 ('story-resource-retry','[data-action=p-career-retry-load],[data-action=tg-career-retry-load]'),
 ('tg-open','[data-action=tg-career-start]'),
 ('p-open','[data-action=p-career-open], [data-action^="p-career-start"]'),
 ('review-open','[data-action=review-open]'),
 ('review-ack','[data-action^="review-ack:"]'),
 ('progress','[data-action=progress]'),
 ('opening','[data-action=opening-next]'),
 ('other-routine','[data-action^="routine:"]'),
]
def visible(pg,sel):
 return pg.locator(sel).first.is_visible() and pg.locator(sel).first.is_enabled()
def can_book(pg):
 return visible(pg,'[data-action=notebook]') and not pg.locator(
     '.overlay, main.game .story-view,[data-phase20-avg],[data-phase21d-narration], [data-p-career-auto], [data-p-career-loading], [data-tg-career-loading], .operation-status, .career-animation-layer').count()
def step(pg):
 runtime_quiet(pg)
 animation=pg.locator('.career-animation-layer iframe')
 if animation.count() and animation.first.is_visible():
  skip=pg.frame_locator('.career-animation-layer iframe').first.locator('#skip')
  if skip.is_visible():return track(pg,'animation-skip',lambda:skip.click(timeout=4000))
 overlay=pg.locator('.overlay').last
 candidate=selectors
 if overlay.is_visible():
  candidate=[('overlay:'+name,'.overlay [data-action^="'+name+'"]') for name in [
   'review-ack:','rescue-next','rescue-reveal','rescue-supply-ack','rescue-card-ack','panel-settlement-close','rescue-dismiss','close']]
 for label,sel in candidate:
  if visible(pg,sel):
   if label=='story-resource-retry' and sum(x['label']==label for x in receipt['actions'])>=1:return None
   def act():
    click(pg,sel);runtime_quiet(pg)
    if a.mode=='active':
     # Do not synthesize a second click on a still-pending story confirmation.
     pg.wait_for_function("()=>!window.rows.some(r=>r.ops.length&&!Object.hasOwn(r,'ok'))",timeout=30000)
   return track(pg,label,act)
 return None
try:
 with sync_playwright() as pw, tempfile.TemporaryDirectory(prefix='isolated-26g-',dir=output.parent) as tmp:
  profile=Path(tmp)/'profile'
  if a.closed_engineering_profile:
   import shutil
   shutil.copytree(a.closed_engineering_profile,profile,ignore=shutil.ignore_patterns('Singleton*','DevToolsActivePort'))
  ctx=pw.chromium.launch_persistent_context(str(profile),executable_path=a.chrome,viewport={'width':1366,'height':820},args=['--no-sandbox','--disable-dev-shm-usage'],service_workers='block')
  ctx.add_init_script(spy)
  pg=ctx.new_page()
  pg.on('pageerror',lambda e:receipt['pageErrors'].append(type(e).__name__))
  pg.on('response',lambda e:receipt['httpErrors'].append({'status':e.status,'path':e.url.removeprefix(origin).split('?')[0]})
   if e.status>=400 and e.url.startswith(origin) else None)
  pg.on('crash',lambda _:receipt.update(pageCrashes=receipt['pageCrashes']+1))
  def dlg(e):
   receipt['dialogs'].append(e.type)
   if e.type=='confirm':e.accept()
   else:e.dismiss()
  pg.on('dialog',dlg)
  pg.goto(origin,wait_until='domcontentloaded');ui(pg,'slots');wait_ready(pg,'.ui4-slot-card')
  receipt['browser']=pg.evaluate('navigator.userAgent')
  def do_import():
   click(pg,'.ui4-slot-card summary')
   with pg.expect_file_chooser(timeout=12000) as picker:ui(pg,'import:1')
   picker.value.set_files(source)
   wait_ready(pg,'[data-action="load:1"]')
  if not a.closed_engineering_profile:track(pg,'import:1',do_import)
  receipt['headStart']=native_heads(pg)
  if a.closed_engineering_profile:
   h=receipt['headStart']
   assert (h['revision'],h['rawBytes'],h['pages'],h['physicalSha256'])==(18701,223196151,43,
    '2ca6e5dffa3bafd33a14058d51aba840018d6f538c29c4550b3760abd44738e7')
   receipt['importReusedVerifiedClosedTestProfile']=True

  track(pg,'cold-open:1',lambda:(ui(pg,'load:1'),wait_ready(pg,'main.game'),runtime_quiet(pg)))
  start=time.monotonic();next_book=start+16;done_windows=set(); views=['people','academics','events','classSummary','teacher','career'];i=0; failures=0
  if a.mode=='late':
   before_revision=int(browser_state(pg)['revision'])
   for _ in range(6):
    row=step(pg)
    if int(browser_state(pg)['revision'])>before_revision and (can_book(pg) or
           (pg.locator('.story-page-number').first.is_visible() and
            any(x.get('label')=='tg-open' and x.get('ok') for x in receipt['actions']))):break
    if not row:time.sleep(1)
   receipt['latePhaseRevisionDelta']=int(browser_state(pg)['revision'])-before_revision
   if receipt['latePhaseRevisionDelta'] and can_book(pg):
    track(pg,'late-after-write:people',lambda:book(pg,'people'))
    track(pg,'late-same-token:academics',lambda:navigate_book(pg,'academics'))
    student='.notebook-academics [data-action^="notebook-academic-student:"]'
    if visible(pg,student):
     def published():
      click(pg,student)
      wait_ready(pg,'.notebook-academic-credits')
      table=pg.get_by_role('table',name='正式學測成績').first
      receipt['publishedGSATRows']=table.locator('tbody tr').count()
     track(pg,'late-published-academics-and-admission',published)
    close_book(pg)
    track(pg,'late-repeat-without-write:academics',lambda:book(pg,'academics'));close_book(pg)
   elif receipt['latePhaseRevisionDelta'] and pg.locator('.story-page-number').first.is_visible():
    receipt['lateStop']='interactive story reached; stop before choices, further writes, or a calendar step'
   else:receipt['blocked']={'reason':'unreachable legal notebook or no committed operation within six available UI steps'}
   receipt['activeElapsedSeconds']=time.monotonic()-start
  elif a.mode=='active':
   while time.monotonic()-start<a.seconds and pg.evaluate("window.rows.filter(w=>w.ops.length&&w.ok).length")<a.max_writes:
    elapsed=time.monotonic()-start
    for bound in [60,300,600]:
     if elapsed>=bound and bound not in done_windows:
      done_windows.add(bound);receipt['windows'].append({'nominalSeconds':bound,'actualSeconds':elapsed,'state':browser_state(pg)})
      save();print('WINDOW',bound,flush=True)
    if time.monotonic()>=next_book and can_book(pg):
     v=views[i%len(views)];i+=1
     track(pg,'view-after-play:'+v,lambda:book(pg,v))
     other=views[i%len(views)] 
     track(pg,'switch-without-write:'+other,lambda:navigate_book(pg,other))
     if v=='people' and visible(pg,'.roster-list [data-action^="notebook-person:"]'):
      track(pg,'person-detail',lambda:(click(pg,'.roster-list [data-action^="notebook-person:"]'),wait_ready(pg,'.notebook-person-identity')))
     close_book(pg)
     next_book=time.monotonic()+26
    else:
     r=step(pg)
     if not r:
      failures+=1
      if failures>=6:
       if a.reopen_once and not receipt.get('ordinaryReopen'):
        def reopen():
         ui(pg,'menu');ui(pg,'menu-choose-slot');wait_ready(pg,'[data-action="load:1"]')
         ui(pg,'load:1');wait_ready(pg,'main.game');runtime_quiet(pg)
        receipt['ordinaryReopen']=True;track(pg,'reopen-via-slot-menu',reopen);failures=0;continue
       receipt['blocked']={'buttons':pg.evaluate(r"""()=>[...document.querySelectorAll('button')].filter(x=>x.offsetWidth).map(x=>x.dataset.action||x.dataset.storyAction).filter(Boolean)""")};break
     else:failures=0
    if a.test_pagehide and not receipt.get('pagehideProbe') and pg.evaluate("window.rows.filter(w=>w.ops.length&&w.ok).length")>=2:
     receipt['pagehideProbe']=pg.evaluate("()=>{const before=window.endedWorkers;window.dispatchEvent(new PageTransitionEvent('pagehide'));return {before,after:window.endedWorkers};}")
    time.sleep(a.pace)
   receipt['activeElapsedSeconds']=time.monotonic()-start
  elif a.mode=='sealed':
   expect(pg.locator('.phase20-completion')).to_contain_text('三年完成・唯讀')
   track(pg,'sealed-history',lambda:book(pg,'events'))
  if a.mode=='active' and not a.no_idle and not receipt.get('blocked'):
   # The ten-minute clock is already recorded. If it ended in an AVG,
   # finish only its currently available legal controls before idle reads.
   receipt['activeWindowActions']=len(receipt['actions'])
   for _ in range(12):
    if can_book(pg):break
    extra=step(pg)
    if not extra:break
    extra['afterActiveWindow']=True
  if not a.no_idle and a.mode!='late' and visible(pg,'[data-action=notebook]') and not pg.locator('.overlay, main.game .story-view, .career-animation-layer').count() and not receipt.get('blocked'):
   track(pg,'idle-setup',lambda:book(pg,'events'))
  if not a.no_idle and a.mode!='late' and pg.locator('.phase20-notebook-desk').is_visible():
   for seconds,view in [(30,'academics'),(120,'people')]:
    t=time.monotonic();time.sleep(seconds)
    receipt.setdefault('actualIdleSeconds',[]).append(time.monotonic()-t)
    track(pg,'switch-after-'+str(seconds)+'s:'+view,lambda:navigate_book(pg,view))
   close_book(pg)
  if a.mode=='sealed':
   # Invoke the real pagehide cleanup, without mutating revision or using
   # synthetic date changes. The next ordinary UI read must recover strictly.
   if pg.locator('.phase20-notebook-desk').is_visible():close_book(pg)
   track(pg,'sample-memory-before-release',lambda:time.sleep(3))
   track(pg,'release-production-worker',lambda:pg.evaluate("window.dispatchEvent(new PageTransitionEvent('pagehide'))"))
   track(pg,'sample-memory-after-release',lambda:time.sleep(3))
   track(pg,'strict-recovery-after-release',lambda:book(pg,'teacher'))
   close_book(pg)
  receipt['headEnd']=native_heads(pg)
  if a.mode=='sealed':assert receipt['headStart']==receipt['headEnd']
  receipt['sourceUnchanged']=digest(source)==initial
  ctx.close()
finally:
 stop.set();save();server.shutdown()
