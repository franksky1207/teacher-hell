"""Play official localhost HTML with native Chromium Worker/IndexedDB; never stores source saves in receipts."""
import argparse, hashlib, json, os, platform, re, tempfile, threading, time
from pathlib import Path
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from playwright.sync_api import sync_playwright, expect
import psutil

parser=argparse.ArgumentParser(description=__doc__)
for x in ['dist','chrome','output','commit','profile']:parser.add_argument('--'+x,required=True)
parser.add_argument('--port',type=int,default=42601)
parser.add_argument('--resume',action='store_true')
parser.add_argument('--initial-seconds',type=int,default=1800)
parser.add_argument('--limit-commits',type=int,default=0)
parser.add_argument('--export-checkpoint',action='store_true')
a=parser.parse_args()
a.mode='active';a.seconds=a.initial_seconds;a.pace=0;a.no_probe=False
root=Path(a.dist).resolve();output=Path(a.output).resolve();profile=Path(a.profile).resolve()
output.parent.mkdir(parents=True,exist_ok=True)
if profile.exists() and not a.resume:parser.error('Existing isolated profile must be resumed, never replaced')
def digest(p):
 with p.open('rb') as f:return hashlib.file_digest(f,'sha256').hexdigest()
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
  for name in ['read','inspect','inspectTransactionSuccessor']:
   wrap(name,'input-'+name,'{}',True)
  wrap('writeOwned','writeOwned','{}',True)
  swap('  let rawBytes=0;', '  let stringifyMs=0;let rawBytes=0;')
  swap('    const {value,done}=chunks.next();','    const t=performance.now(),{value,done}=chunks.next();stringifyMs+=performance.now()-t;')
  swap('  if(used)pages.push(pending.slice(0,used));','  if(used)pages.push(pending.slice(0,used));globalThis.phase26gPerf?.("streamed-serialization",performance.now()-stringifyMs,{rawBytes});')
 return s
paths=['/web/progress-worker.js','/src/storage/format.js','/src/storage/indexeddb.js','/src/runtime/academics.js','/src/runtime/model.js','/src/runtime/transactions.js','/src/storage/verified-import.js']
patched={} if a.no_probe else {p:patches(p,(root/p[1:]).read_text()).encode() for p in paths}
class Handler(SimpleHTTPRequestHandler):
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
 window.rows=[];window.completedRows=[];window.frames=[];window.tasks=[];window.endedWorkers=0;window.createdWorkers=0;
 let last=performance.now();requestAnimationFrame(function tick(t){
  if(t-last>48)window.frames.push({t,ms:t-last});
  last=t;requestAnimationFrame(tick);
 });
 if(PerformanceObserver.supportedEntryTypes.includes('longtask'))new PerformanceObserver(l=>window.tasks.push(...l.getEntries().map(v=>({t:v.startTime,ms:v.duration})))).observe({type:'longtask',buffered:true});
 const Worker0=window.Worker;
 const safeToken=x=>x?{revision:x.revision,generation:x.generation}:null;
 let visual=null;
 document.addEventListener('click',event=>{
  if(!event.target?.closest('button'))return;
  const t=performance.now();visual={t};
 },true);
 new MutationObserver(()=>{
  if(!visual||visual.pendingPaint||visual.paint!==undefined)return;
  const mark=visual;mark.pendingPaint=true;
  requestAnimationFrame(()=>requestAnimationFrame(()=>{mark.paint=performance.now()-mark.t;}));
 }).observe(document,{subtree:true,childList:true,characterData:true,attributes:true});
 window.visualMark=()=>visual;
 window.Worker=class extends Worker0 {
  constructor(url,opts){
   super(url,opts);let pending,sequence=0;
   if(!String(url).includes('/web/progress-worker.js'))return;
   const id=++window.createdWorkers,post=this.postMessage.bind(this),end=this.terminate.bind(this);
   this.terminate=()=>{window.endedWorkers++;if(pending){pending.ok=false;pending.terminated=true;window.completedRows.push(pending);pending=null;}return end()};
   this.addEventListener('error',()=>{if(pending){pending.ok=false;pending.transportError=true;window.completedRows.push(pending);pending=null;}});
   this.postMessage=(p,...args)=>{
    pending={interaction:visual,workerId:id,t:performance.now(),k:Object.keys(p).filter(k=>!['token','expectedToken','changeClient','storySourceBase','authority','studentId','termId','slot'].includes(k))[0],view:p.view??null,
     slot:p.slot,build:window.formalMeasurementBuild,opId:p.request?.id??null,ops:p.request?.operations?.map(q=>q.type)??[],provided:safeToken(p.token||p.expectedToken),sequence:++sequence};
    window.rows.push(pending);return post(p,...args);
   };
   this.addEventListener('message',e=>{
    if(!pending)return;
    const data=e.data;
    const w=data.record?.payload?.world,R=w?.extensions?.['teacher-hell/world'];
    const start=window.latestTrackedHistory??R?.history.length??0;
    const appended=pending.ops.length&&R?R.history.slice(start).map(h=>({
      type:h.type,id:h.id,eventId:h.eventId,date:h.at?.date,operationId:h.operationId,
      storyId:h.data?.storyId??h.data?.plan?.storyId??h.data?.record?.storyId??null,
      selected:h.type==='tg-career-draw'?h.data.selected?.map(z=>z.storyId):undefined,
      occurrenceKey:h.data?.occurrenceKey
    })):[];
    if(R)window.latestTrackedHistory=R.history.length;
    Object.assign(pending,{elapsed:performance.now()-pending.t,ok:data.ok,
      date:w?.position?.date??null,slotId:w?.position?.slotId??null,period:w?.position?.statisticsPeriodId??null,appended,
      winterBoundary:(()=>{
       if(w?.position?.date!=='2027-01-22'||!R)return null;
       const today=R.history.slice(-100).filter(h=>h.at?.date==='2027-01-22');
       const ack=today.find(h=>h.type==='semester-review-read');
       const departure=today.find(h=>h.type==='school-movement-check'&&h.data?.direction==='out'&&h.data?.gender!==null);
       return {ack:ack?.id??null,departure:departure?.id??null,departureFinished:today.some(h=>h.type==='phase20-avg-finish'&&h.data.sourceId===departure?.id)};
      })(),retained:data.transactionRetained??false,reading:data.reading??null,stages:data.phase26g??[],token:safeToken(data.record?.token??data.token),
      recordWorld:Boolean(data.record?.payload?.world),history:data.record?.payload?.world?.extensions?.['teacher-hell/world']?.history?.length??null});
    window.completedRows.push(pending);pending=null;
   });
  }
 };
})()"""
previous=json.loads(output.read_text()) if a.resume and output.exists() else {}
oldRows=previous.get('worker',[])
segmentRows=[]
eventDirty=True
receipt={'mode':a.mode,'secondsRequested':a.seconds,'paceSeconds':a.pace,'commit':a.commit,'manifestSha256':digest(root/'manifest.json'),
 'startUtc':time.strftime('%Y-%m-%dT%H:%M:%SZ',time.gmtime()),'platform':platform.platform(),
 'source':previous.get('source',{'mode':'new-formal-UI'}),'samples':[],'actions':previous.get('actions',[]),'windows':[],'pageErrors':[],'pageCrashes':0,'dialogs':[],'httpErrors':[]}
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
def harvest(pg):
 global eventDirty
 new=pg.evaluate('window.completedRows.splice(0)')
 if any(any(h['type'].endswith(('-finish','-complete')) for h in w.get('appended',[])) for w in new):eventDirty=True
 segmentRows.extend(new)
 receipt['worker']=oldRows+segmentRows
 return new

def frame_sample(pg):
 receipt.setdefault('frames',[]).extend(pg.evaluate('window.frames.splice(0)'))
 receipt.setdefault('longTasks',[]).extend(pg.evaluate('window.tasks.splice(0)'))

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
   if len(receipt['actions'])%8==0 or not row['ok']:
    harvest(pg);frame_sample(pg);save()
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
 ('vacation','[data-action=p-vacation-run]'),
 ('vacation-open','[data-action=p-vacation-open]'),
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
   'review-ack:','rescue-next','rescue-reveal','rescue-supply-ack','rescue-card-ack','p-vacation-start:rest','panel-settlement-close','rescue-dismiss','close']]
 for label,sel in candidate:
  if visible(pg,sel):
   if label=='story-resource-retry' and sum(x['label']==label for x in receipt['actions'])>=1:return None
   def act():
    click(pg,sel);runtime_quiet(pg)
    if a.mode=='active':
     # Do not synthesize a second click on a still-pending story confirmation.
     pg.wait_for_function("()=>!window.rows.some(r=>r.ops.length&&!Object.hasOwn(r,'ok'))",timeout=45000)
   return track(pg,label,act)
 return None

def durable_rows(pg):
 harvest(pg);frame_sample(pg)
 receipt['headEnd']=native_heads(pg)
 save()
def groups():
 rows=[w for w in receipt.get('worker',[]) if w.get('ok') and w.get('ops')]
 owned={}
 shared={}
 finished=[]
 for w in rows:
  for h in w.get('appended',[]):
   t=h['type'];sid=h.get('storyId')
   if t=='tg-career-draw':
    ids=h.get('selected',[])
    for story in ids:shared[(h['date'],story)]=(w,1/len(ids))
   if not (t.startswith('tg-career-') or t.startswith('p-career-')):continue
   if not sid and not h.get('occurrenceKey'):continue
   key=h.get('eventId') or h.get('occurrenceKey') or '/'.join([h['date'],sid or '?'])
   if t.startswith('p') and not h.get('occurrenceKey'):
    raw_pending_p[sid]=w
   owned.setdefault(key,{})
   owned[key][w['opId']]=(w,1)
   if t.endswith(('-finish','-complete')) and key not in [f['event'] for f in finished]:
    day=h['date'];d=shared.get((day,sid))
    if d:owned[key].setdefault(d[0]['opId'],d)
    if t.startswith('p') and sid in raw_pending_p:
     draw=raw_pending_p[sid];owned[key].setdefault(draw['opId'],(draw,1))
    finished.append({'event':key,'story':sid,'date':day,'transactions':[(op,x[1]) for op,x in owned[key].items()]})
 return finished
raw_pending_p={}
def add_groups(pg,announced):
 global eventDirty
 harvest(pg)
 if not eventDirty:return announced
 eventDirty=False
 events=groups()
 receipt['events']=events
 count=len(events)//5
 for batch in range(announced,count):
  chunk=events[batch*5:(batch+1)*5]
  by={w.get('opId'):w for w in receipt['worker'] if w.get('ok') and w.get('opId')}
  per=[]
  for v in chunk:
   def phases(test):
    return sum(share*sum(x['ms'] for x in by[op]['stages'] if test(x)) for op,share in v['transactions'])
   def quantity(test,key,default=1):
    return sum(share*sum(x.get(key,default) for x in by[op]['stages'] if test(x)) for op,share in v['transactions'])
   per.append(dict(**v,readMs=phases(lambda x:x['stage'].startswith('input-')),
    prepareMs=phases(lambda x:x['stage'] in ['prepareWorldDraftForStoredCommit','prepareWorldOperation','prepareVerifiedCommit']),
    saveMs=phases(lambda x:x['stage']=='writeOwned'),
    workerMs=sum(share*by[op]['elapsed'] for op,share in v['transactions']),
    rawBytes=quantity(lambda x:x['stage']=='gzip-inflate-decode','bytes',0),
    physicalBytes=quantity(lambda x:x['stage']=='all-pages' and x.get('mode')!='readwrite','bytes',0),
    fullRead=quantity(lambda x:x['stage']=='restoreOwnedText','unused'),
    fullValidate=quantity(lambda x:x['stage']=='validateWorldState','unused')))
  uniqueOps={op for v in chunk for op,_ in v['transactions']}
  validationCounts={k:sum(1 for op in uniqueOps for x in by[op]['stages'] if x['stage']==k) for k in
    ['restoreOwnedText','validateWorldState','structuredClone(world)']}
  g={'group':batch+1,'observed':validationCounts,'rows':per,'boundaryDate':per[-1]['date'],'average':{k:sum(v[k] for v in per)/5 for k in ['readMs','prepareMs','saveMs','workerMs','physicalBytes']},'maxReadMs':max(v['readMs'] for v in per),'fullRead':sum(v['fullRead'] for v in per),'fullValidate':sum(v['fullValidate'] for v in per)}
  with output.with_suffix('.groups.jsonl').open('a') as fx:fx.write(json.dumps(g,ensure_ascii=False)+'\n')
  print('GROUP '+json.dumps(g,ensure_ascii=False),flush=True)
  save()
 return count

try:
 with sync_playwright() as pw:
  ctx=pw.chromium.launch_persistent_context(str(profile),executable_path=a.chrome,viewport={'width':1366,'height':820},args=['--no-sandbox','--disable-dev-shm-usage'],service_workers='block')
  ctx.add_init_script(spy+'\nwindow.formalMeasurementBuild='+json.dumps(a.commit)+';')
  pg=ctx.new_page()
  pg.on('pageerror',lambda e:receipt['pageErrors'].append(type(e).__name__))
  pg.on('crash',lambda _:receipt.update(pageCrashes=receipt['pageCrashes']+1))
  pg.on('dialog',lambda d:(receipt['dialogs'].append(d.message),d.dismiss()))
  pg.goto(origin,wait_until='domcontentloaded')
  ui(pg,'slots');wait_ready(pg,'.ui4-slot-card')
  receipt['browser']=pg.evaluate('navigator.userAgent')
  if a.resume:
   ui(pg,'load:1');wait_ready(pg,'main.game')
  else:
   ui(pg,'new:1');wait_ready(pg,'[name="teacher-surname"]')
   pg.locator('[name="teacher-surname"]').fill('林');pg.locator('[name="teacher-given-name"]').fill('明理')
   ui(pg,'teacher');ui(pg,'subjects');ui(pg,'subject:數學');ui(pg,'review')
   wait_ready(pg,'[data-action="create"]')
   if not pg.get_by_text('2026-07-20',exact=False).count():raise RuntimeError('2026 legal start not displayed')
   track(pg,'create-career',lambda:(ui(pg,'create'),wait_ready(pg,'.game,.phase21d-narration')))
  durable_rows(pg)
  print('FORMAL-START '+json.dumps(receipt['headEnd']),flush=True)
  start=time.monotonic();failures=0;f=output.with_suffix('.groups.jsonl');announced=len(f.read_text().splitlines()) if f.exists() else 0
  while time.monotonic()-start<a.seconds:
   announced=add_groups(pg,announced)
   if output.with_suffix('.stop').exists():receipt['stopReason']='operator-safe-boundary';break
   state=browser_state(pg)
   date=state.get('date')
   if date and date>'2027-01-22':receipt['stopReason']='academic-boundary';break
   pending=pg.evaluate("window.rows.filter(w=>w.ops.length&&!Object.hasOwn(w,'ok')).length")
   if not pending and a.limit_commits and pg.evaluate("window.rows.filter(w=>w.ops.length&&w.ok).length")>=a.limit_commits:
    receipt['stopReason']='bounded comparison';break
   if pending:
    pg.wait_for_function("()=>!window.rows.some(w=>w.ops.length&&!Object.hasOwn(w,'ok'))",timeout=45000)
    continue
   if date=='2027-01-22':
    boundary=pg.evaluate("window.rows.filter(x=>x.ok&&x.winterBoundary).at(-1)?.winterBoundary??null")
    if boundary and boundary['ack'] and (not boundary['departure'] or boundary['departureFinished']):
     receipt['stopReason']='first-semester-review-acknowledged';receipt['formalBoundary']=boundary;break
   if step(pg):failures=0
   else:
    failures+=1
    if failures>=15:
     receipt['blocked']={'date':date,'visible':pg.locator('main').inner_text()[-650:]}
     break
    pg.wait_for_timeout(250)
  add_groups(pg,announced);durable_rows(pg)
  if a.export_checkpoint and receipt.get('headEnd'):
   if not pg.locator('.ui4-slot-card').count():
    pg.reload(wait_until='domcontentloaded');ui(pg,'slots');wait_ready(pg,'.ui4-slot-card')
   card=pg.locator('.ui4-slot-card').first;card.locator('summary').click()
   with pg.expect_download(timeout=120000) as downloaded:ui(pg,'export:1')
   target=output.with_suffix('.private.v3.json')
   downloaded.value.save_as(target)
   receipt['privateExport']={'bytes':target.stat().st_size,'sha256':digest(target)}
   ui(pg,'load:1');wait_ready(pg,'main.game')
   receipt['reopenedHead']=native_heads(pg)
   receipt['reopenedSamePhysicalHead']=receipt['headEnd']==receipt['reopenedHead']
  ctx.close()
except Exception as error:
 receipt['failure']={'type':type(error).__name__,'message':str(error)[:450]}
 raise
finally:
 stop.set();save();server.shutdown()
