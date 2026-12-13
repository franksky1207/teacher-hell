#!/usr/bin/env python3
"""26-E isolated actual player UI natural-v3 performance/compatibility harness.

python benchmark-ui-e.py --dist CHECKOUT/dist --save PRIVATE_GENUINE_V3.json \
  --chrome /path/to/chrome --source CHECKOUT_SHA --receipt /private/26e-browser.json
No product instrumentation or test-entry substitution: read-only observation of
Worker message sizes and timing, native UI file chooser, confirmations, downloads.
No private input, profile, export or screen text goes into the receipt.
"""
import argparse, hashlib, json, os, platform, tempfile, threading, time
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from playwright.sync_api import sync_playwright, expect, TimeoutError as BrowserTimeout
import psutil

p=argparse.ArgumentParser(description=__doc__)
for name in ('dist','save','chrome','source','receipt'):
 p.add_argument('--'+name,required=True)
p.add_argument('--timeout',type=int,default=120)
p.add_argument('--first-career-only',action='store_true',help='verify initial career rendering and reuse of its academic replay without repeating roundtrip')
p.add_argument('--copy-closed-test-profile',type=Path,help='copy a CLOSED earlier isolated engineering profile for the focused career test; requires its original loopback port')
p.add_argument('--baseline',action='store_true',help='measure 26-E foreground waits only; no assumption of reuse')
p.add_argument('--tail-only',action='store_true',help='fresh verified-archive replay, release/recovery, export/import and browser reopen; do not repeat timed reading waits')
p.add_argument('--roundtrip-only',action='store_true',help='test actual two-slot native import and re-export; do not repeat timed reading and memory pressure')
p.add_argument('--compat-worker-probe',type=Path,required=True)
p.add_argument('--cold-runs',type=int,default=3,choices=[1,2,3])
p.add_argument('--idle-ttl-seconds',type=int,default=22)
p.add_argument('--profile',type=Path,help='optional freshly isolated profile; sole exception is a --resume-prefix match')
p.add_argument('--resume-prefix',type=Path,help='resume only prior verified this-harness test profile, same candidate + localhost port')
p.add_argument('--port',type=int,default=0)
p.add_argument('--resume-final-only',action='store_true',help='continue full UI test from the last real in-game reading bookmark; no new imports')
p.add_argument('--omit-case',action='append',default=[],help='only with verified continuation: explicitly mark blocked/previously verified panel omitted')
a=p.parse_args()
if a.copy_closed_test_profile and (not a.first_career_only or not a.port
 or '.phase26f-private' not in a.copy_closed_test_profile.resolve().parts):
 p.error('profile reuse is only for the focused test with a stopped isolated engineering profile and original localhost port')
if a.resume_final_only and not a.resume_prefix:p.error('--resume-final-only restricted to verified continuation')
if a.omit_case and not a.resume_prefix:p.error('--omit-case restricted to verified continuation')
if a.resume_prefix and not (a.profile and a.port):p.error('--resume-prefix requires original isolated --profile and --port')
root=Path(a.dist).resolve(); source=Path(a.save).resolve(); output=Path(a.receipt).resolve()
output.parent.mkdir(parents=True,exist_ok=True)
# Keep the isolated browser/profile/download Linux scratch on the chosen
# output volume. A nearly full /tmp tmpfs can crash a large renderer.
os.environ['TMPDIR']=str(output.parent)
tempfile.tempdir=str(output.parent)
BEFORE='2ba3f0efdce7eb796da5aca6728156b509b45260b499adabda05d5eed5df8e41'
GOAL_BYTES=223196151
def filehash(path):
 with path.open('rb') as f: return hashlib.file_digest(f,'sha256').hexdigest()
assert source.stat().st_size==GOAL_BYTES and filehash(source)==BEFORE
assert (root/'index.html').is_file() and (root/'web/progress-worker.js').is_file()
class Handler(SimpleHTTPRequestHandler):
 def log_message(self,*_): pass
 def do_GET(self):
  if self.path.split('?')[0]!='/web/progress-worker.js':return super().do_GET()
  probe=a.compat_worker_probe.read_text().replace("tp('JSON.'+method,t);","tp('JSON.'+method,t,{chars:typeof value==='string'?value.length:null});")
  body=(probe+'\n'+(root/'web/progress-worker.js').read_text()).encode()
  self.send_response(200);self.send_header('Content-Type','text/javascript; charset=utf-8')
  self.send_header('Content-Length',str(len(body)));self.end_headers();self.wfile.write(body)
class TestServer(ThreadingHTTPServer):
 request_queue_size=64
 def handle_error(self,request,address):
  kind=__import__('sys').exc_info()[0]
  if kind not in (BrokenPipeError,ConnectionResetError):super().handle_error(request,address)
s=TestServer(('127.0.0.1',a.port),partial(Handler,directory=str(root)))
threading.Thread(target=s.serve_forever,daemon=True).start()
origin=f'http://127.0.0.1:{s.server_port}/'
memo={'sourceCommit':a.source,'scope':'isolated genuine current-version browser UI, original complete v3, native IndexedDB', 'timeoutSecondsPerOperation':a.timeout, 'original':{'sha256':BEFORE,'bytes':GOAL_BYTES},
 'cases':[],'traceSemantics':'per-operation delta from cumulative worker probe; separate from full native DOM timings','checks':{},'omittedCases':a.omit_case,'workerReplies':[],'inputConfirmations':[],'pageErrors':0,
 'pageCrashes':0,'pssFrequencySeconds':1.2,'rssFrequencySeconds':0.3,
 'rssNotes':'Processes descended from measurement runner, filtered to Chromium; sums can double count shared pages.',
 'jsHeapNotes':'Main page CDP Runtime.getHeapUsage points only, not Worker heap nor peak.',
 'assetManifestSha256':filehash(root/'manifest.json'),'os':platform.platform(), 'hostMemoryBytes':psutil.virtual_memory().total,
 'asInPhase26AWorkerTimingWrapper':bool(a.compat_worker_probe)}
def save():
 tmp=output.with_suffix(output.suffix+'.tmp')
 tmp.write_text(json.dumps(memo,ensure_ascii=False,indent=2)+'\n')
 tmp.replace(output)
stop=threading.Event()
proc=psutil.Process()
measurements={'latestRss':0,'peakRss':0,'latestPss':None,'peakPss':None,'countRss':0,'countPss':0}
def track_memory():
 cycle=0
 while not stop.wait(.3):
  rss=0; ps=0; valid=True; got_any=False
  for child in proc.children(recursive=True):
   try:
    if 'chrome' not in child.name().lower() and 'chromium' not in child.name().lower(): continue
    rss+=child.memory_info().rss
    if cycle%4==0:
     info=child.memory_full_info()
     if hasattr(info,'pss'):ps+=info.pss;got_any=True
     else:valid=False
   except (psutil.NoSuchProcess,psutil.AccessDenied): valid=False
  measurements['latestRss']=rss
  measurements['peakRss']=max(rss,measurements['peakRss'])
  measurements['countRss']+=1
  if cycle%4==0 and got_any and valid:
   measurements['latestPss']=ps
   measurements['peakPss']=max(ps,measurements['peakPss'] or 0)
   measurements['countPss']+=1
  cycle+=1
threading.Thread(target=track_memory,daemon=True).start()
spy=r"""(()=>{
 window.phase26EWorkerCalls=[];
 const W=window.Worker;
 window.Worker=new Proxy(W,{construct(C,args,T){
  const w=Reflect.construct(C,args,T), send=w.postMessage.bind(w), queue=[]; let offset=0; window.phase26FWorkers??=[];window.phase26FWorkers.push({w});const ref=window.phase26FWorkers.at(-1);const term=w.terminate.bind(w); w.terminate=()=>{ref.terminated=true;window.phase26EWorkerCalls.push({terminated:true});term()};
  w.postMessage=(body,...opts)=>{
   const keys=Object.keys(body).filter(k=>!['storySourceBase','token','expectedToken','confirmed','slot','studentId','termId','requestId','id'].includes(k));
   const row={keys,slot:body.slot??null,view:body.view??null,start:performance.now()};
   ref.latest=row;window.phase26EWorkerCalls.push(row);queue.push(row);return send(body,...opts);
  };
  w.addEventListener('message',e=>{
   const row=queue.shift(); if(!row)return;
   const allTiming=e.data?.phase26Timing??[];const newTiming=allTiming.slice(offset);offset=allTiming.length;
   Object.assign(row,{ms:performance.now()-row.start,ok:e.data?.ok??null,blobBytes:e.data?.blob?.size??null,
    recordContainsWorld:!!e.data?.record?.payload?.world,
    historyCount:e.data?.record?.payload?.world?.extensions?.['teacher-hell/world']?.history?.length??null,
    // phase26Timing contains categories, timings and counts only (optional phase26A probe).
    reading:e.data?.reading??null, storageTrace:e.data?.phase26Timing?newTiming:null});
   console.debug('26E-WORKER '+JSON.stringify(row));
  });
  return w;
 }});
})()"""
# Memory observation uses one CDP point before and after each stage where available.
def heap(page):
 try:
  session=page.context.new_cdp_session(page)
  try:return session.send('Runtime.getHeapUsage')
  finally:session.detach()
 except Exception:return None
def measure(name,fn,page=None):
 baseline=measurements.copy();measurements['peakRss']=baseline['latestRss'];measurements['peakPss']=baseline['latestPss']
 row={'name':name,'status':'started','baselineBrowserFamilyRssBytes':baseline['latestRss'],
      'baselineBrowserFamilyPssBytes':baseline['latestPss'],'beforeMainJSHeap':heap(page) if page else None}
 memo['cases'].append(row);save();print('START',name,flush=True)
 t=time.perf_counter()
 try:
  val=fn();row['status']='ok';row['result']=val;return val
 except Exception as e:
  row['status']='failed';row['errorType']=type(e).__name__;raise
 finally:
  row['ms']=round((time.perf_counter()-t)*1000,1)
  row['peakBrowserFamilyRssBytes']=measurements['peakRss']
  row['peakBrowserFamilyPssBytes']=measurements['peakPss']
  row['afterBrowserFamilyRssLastSampleBytes']=measurements['latestRss']
  row['afterBrowserFamilyPssLastSampleBytes']=measurements['latestPss']
  row['rssSamples']=measurements['countRss']-baseline['countRss']
  row['pssSamples']=measurements['countPss']-baseline['countPss']
  if row['rssSamples']:row['rssAboveStageBaselineBytes']=max(0,row['peakBrowserFamilyRssBytes']-row['baselineBrowserFamilyRssBytes'])
  row['afterMainJSHeap']=heap(page) if page else None
  save();print(row['status'],name,row['ms'],flush=True)
wait=a.timeout*1000
def ready(page,sel):
 expect(page.locator(sel).first).to_be_visible(timeout=wait)
def action(page,name):
 page.locator(f'[data-action="{name}"]').click(timeout=wait)
def slots(page):
 if page.locator('[data-action="slots"]').is_visible():
  action(page,'slots')
 elif page.locator('[data-action="menu"]').is_visible():
  action(page,'menu');ready(page,'.phase20-menu')
  action(page,'menu-choose-slot')
 else:
  expect(page.locator('.ui4-slot-card')).to_have_count(3,timeout=wait)
 expect(page.locator('.ui4-slot-card')).to_have_count(3,timeout=wait)
def details(page,slot):
 card=page.locator('.ui4-slot-card').nth(slot-1)
 handle=card.locator('summary')
 if not handle.evaluate('(el)=>el.parentElement.open'):handle.click()
 return card
def import_file(page,slot,filename):
 card=details(page,slot)
 expect(card.locator(f'[data-action="import:{slot}"]')).to_be_enabled(timeout=wait)
 with page.expect_file_chooser(timeout=wait) as picker:action(page,f'import:{slot}')
 picker.value.set_files(filename)
 expect(card).to_contain_text('唯讀查閱',timeout=wait)
 return {'confirmationsSoFar':len(memo['inputConfirmations']),'summaryVisible':True}
def export_file(page,slot,destination):
 destination=Path(destination)
 details(page,slot)
 with page.expect_download(timeout=wait) as download:action(page,f'export:{slot}')
 download.value.save_as(destination)
 assert destination.stat().st_size==GOAL_BYTES and filehash(destination)==BEFORE
 return {'sha256':BEFORE,'bytes':GOAL_BYTES}
def meta(page):
 # Independent readonly native IDB sampling; no game import/transaction overrides.
 return page.evaluate(r"""async ()=>{
   const selected=[];
   for(const slot of [1,2,3]){
    const db=await new Promise((resolve,reject)=>{
     const req=indexedDB.open('teacher-hell:test:preview-no-events:v1:slot'+slot,1);
     req.onupgradeneeded=()=>req.transaction.abort();req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);
    });
    try{
     const {head,pages}=await new Promise((resolve,reject)=>{
      const tx=db.transaction(['state','pages'],'readonly'),h=tx.objectStore('state').get('save'),p=tx.objectStore('pages').getAll();
      tx.oncomplete=()=>resolve({head:h.result,pages:p.result});tx.onabort=()=>reject(tx.error);
     });
     selected.push(head?{generation:head.token.generation,revision:head.token.revision,
      rawBytes:head.rawBytes,physicalFormat:head.format,codec:head.codec,pages:pages.length,physicalSha256:head.sha256,
      compressedBytes:pages.reduce((n,p)=>n+p.byteLength,0)}:null);
    }finally{db.close();}
   }
   return selected;
 }""")
def skip_animation(page,sel):
 page.wait_for_function("(s)=>!!document.querySelector(s)||!!document.querySelector('.career-animation-layer button')",arg=sel,timeout=wait)
 skip=page.locator('.career-animation-layer button').filter(has_text='略過動畫')
 if skip.is_visible():
  try:skip.click(timeout=1400)
  except BrowserTimeout:
   if page.locator('.career-animation-layer').count():raise
 ready(page,sel)
def close_book(page):
 page.get_by_role('dialog',name='筆記本').get_by_role('button',name='關閉',exact=True).click(timeout=wait)
 expect(page.get_by_role('dialog',name='筆記本')).to_have_count(0,timeout=wait)
def trace(page):
 return page.evaluate('window.phase26EWorkerCalls.filter(x=>!x.terminated)')
def open_page(page):
 page.goto(origin,wait_until='domcontentloaded',timeout=wait)
 ready(page,'[data-action=slots]')
def prepare(pw,profile):
 c=pw.chromium.launch_persistent_context(profile,viewport={'width':1366,'height':820},accept_downloads=True,
    args=['--no-sandbox','--disable-dev-shm-usage'],service_workers='block',reduced_motion='reduce',executable_path=a.chrome)
 c.add_init_script(spy)
 pg=c.new_page();pg.set_default_timeout(wait)
 def dialog(d):
  memo['inputConfirmations'].append(d.type)
  if d.type=='confirm':d.accept()
  else:d.dismiss()
 def worker_entry(msg):
  if msg.text.startswith('26E-WORKER '):
   item=json.loads(msg.text[len('26E-WORKER '):])
   memo['workerReplies'].append(item);save()
 def pageerror(_):
  memo['pageErrors']+=1;save()
 def crashed(_):
  memo['pageCrashes']+=1;save()
 pg.on('dialog',dialog);pg.on('console',worker_entry);pg.on('pageerror',pageerror);pg.on('crash',crashed)
 memo['browser']=pg.evaluate('navigator.userAgent')
 return c,pg
def measure_ui(name,fn,p):
 before=len(trace(p))
 def measured():
  result=fn()
  new=trace(p)[before:]
  return {'display':result,'requests':[{'keys':r['keys'],'type':'cacheCheck' if 'checkViewToken' in r['keys'] else ('coldRead' if 'cacheRead' in r['keys'] else 'project' if 'view' in r['keys'] else 'other'),'view':r['view'],'workerMs':r.get('ms'),
    'reading':r.get('reading'),'historyCount':r.get('historyCount'),'worldRead':any(s['kind']=='JSON.parse' and (s.get('chars') or 0)>100_000_000 for s in (r.get('storageTrace') or [])),
    'compactParseChars':[s.get('chars') for s in (r.get('storageTrace') or []) if s['kind']=='JSON.parse' and 0<(s.get('chars') or 0)<=100_000_000],
    'nativePagesRead':any(s['kind']=='idb.request.getAll' for s in (r.get('storageTrace') or []))} for r in new]}
 return measure(name,measured,p)
def origin_slots(pg):
 slots(pg)
 for slot in (0,1):
  expect(pg.locator('.ui4-slot-card').nth(slot)).to_contain_text('唯讀查閱',timeout=wait)
 expect(pg.locator('.ui4-slot-card--empty')).to_have_count(1,timeout=wait)
def load(pg,slot):
 action(pg,f'load:{slot}')
 expect(pg.locator('.phase20-completion')).to_contain_text('三年完成・唯讀',timeout=wait)
 expect(pg.locator('.phase20-completion')).to_contain_text('2029-06-29',timeout=wait)
 expect(pg.locator('[data-action="progress"], [data-action^="summer-advance:"], [data-action="ending-seal"]')).to_have_count(0,timeout=wait)
 expect(pg.locator('[data-action="ending-open"]')).to_be_enabled(timeout=wait)
 return {'readonly':True,'teacherEndVisible':True}
def teacher(pg):
 action(pg,'notebook');skip_animation(pg,'.teacher-record')
 expect(pg.locator('.teacher-record__states .teacher-record__meter')).to_have_count(4,timeout=wait)
 return {'stateMeters':4}
def tab(pg,name,selector):
 action(pg,f'notebook-tab:{name}');skip_animation(pg,selector)
 return {'panelReady':True}
def person_details(pg):
 item=pg.locator('.roster-list [data-action^="notebook-person:"]').first
 item.click(timeout=wait)
 ready(pg,'.notebook-person-identity')
 return {'identityVisible':True}
def rel_details(pg):
 pg.locator('.notebook-person-relations > summary').click(timeout=wait)
 ready(pg,'.notebook-person-relations[open]')
 expect(pg.locator('.notebook-person-relations[open]')).to_contain_text('公開關係值',timeout=wait)
 pg.locator('.roster-heat > summary').click(timeout=wait)
 skip_animation(pg,'.roster-heat[open] .roster-values')
 assert pg.locator('.roster-heat[open] .roster-values tbody tr').count()>0
 return {'publicRelationshipPanelVisible':True,'actualHeatmapValuesVisible':True}
def student_academics(pg):
 pg.locator('[data-action^="notebook-academic-student:"]').first.click(timeout=wait)
 ready(pg,'[data-action^="notebook-academic-term:"]')
 expect(pg.locator('.notebook-academic-credits')).to_contain_text('已取得學分',timeout=wait)
 gsat=pg.get_by_role('table',name='正式學測成績').first
 expect(gsat.locator('tbody tr')).to_have_count(6,timeout=wait)
 ready(pg,'section[aria-label="結屆後續去向"]')
 return {'termControlVisible':True,'publishedGsatSubjects':6,'creditsAndFinalDestinationVisible':True}
def admissions(pg):
 action(pg,'notebook-summary-kind:admissions')
 ready(pg,'.class-summary-overview')
 expect(pg.locator('.class-summary-overview')).to_contain_text('40 人',timeout=wait)
 expect(pg.locator('.class-summary-overview')).to_contain_text('未取得合法升學結果 2 人',timeout=wait)
 return {'confirmed':40,'notEnrolled':2}
def career(pg):
 tab(pg,'career','.phase20-career__terms')
 expect(pg.locator('[data-stage-state=completed]')).to_have_count(6,timeout=wait)
 return {'completedTerms':6}
def six_terms(pg):
 for i in range(6):
  action(pg,f'notebook-career-stage:{i}');ready(pg,'.notebook-term-summary')
 return {'termsOpened':6}
def album(pg):
 action(pg,'notebook-career-mode:album');skip_animation(pg,'.notebook-album-spread')
 expect(pg.locator('.phase20-album li')).to_have_count(42,timeout=wait)
 pg.locator('[data-action^="notebook-album-person"]').first.click(timeout=wait)
 return {'students':42,'personSelected':True}
def ratings(pg):
 action(pg,'notebook-career-mode:rating');skip_animation(pg,'.phase20-rating')
 expect(pg.locator('.phase20-rating dl dt')).to_have_count(4,timeout=wait)
 expect(pg.locator('.phase20-rating')).to_contain_text('等第：S',timeout=wait)
 return {'components':4,'grade':'S'}
def farewell(pg):
 action(pg,'ending-open');ready(pg,'[data-phase22-ending]')
 return {'endingVisible':True}
def page_forward(pg):
 previous=pg.locator('.story-page-number').first
 marker=previous.text_content() if previous.count() else pg.locator('[data-phase22-ending] h2').first.text_content()
 pg.locator('[data-phase22-ending] [data-story-action=next]').click(timeout=wait)
 pg.wait_for_function('''(before)=>{const root=document.querySelector('[data-phase22-ending]');return !!root && (root.querySelector('.story-page-number')||root.querySelector('h2'))?.textContent!==before}''',arg=marker,timeout=wait)
def farewell_actor(pg):
 n=0
 while not pg.locator('.phase22-ending .story-actor').count() and n<16:
  page_forward(pg);n+=1
 ready(pg,'.phase22-ending .story-actor')
 return {'advanced':n,'actorVisible':True}
def bookmark(pg):
 page=pg.locator('.story-page-number').text_content().strip()
 action(pg,'ending-close')
 farewell(pg)
 expect(pg.locator('.story-page-number')).to_have_text(page,timeout=wait)
 return {'positionPersisted':True}
def ending_destinations(pg):
 steps=0; result=pg.locator('section[aria-label="學生最終去向"]').first
 title=pg.locator('[data-phase22-ending] h2').first
 if title.text_content().strip()=='三年總評':
  pg.locator('[data-phase22-ending] [data-story-action=previous]').click(timeout=wait)
  expect(title).to_have_text('最後的旁白',timeout=wait)
 if title.text_content().strip()=='最後的旁白':
  pg.locator('[data-phase22-ending] [data-story-action=previous]').click(timeout=wait)
  expect(title).to_have_text('學生最終去向',timeout=wait)
 while not result.count() and steps<44:
  page_forward(pg);steps+=1
 ready(pg,'section[aria-label="學生最終去向"]')
 expect(result).to_contain_text('升學 40 人',timeout=wait)
 expect(result).to_contain_text('未取得合法升學結果 2 人',timeout=wait)
 expect(result.locator('li')).to_have_count(42,timeout=wait)
 # The three-page approved afterword places one more narration before the rating.
 page_forward(pg)
 expect(title).to_have_text('最後的旁白',timeout=wait)
 page_forward(pg)
 expect(pg.locator('.phase20-rating')).to_contain_text('等第：S',timeout=wait)
 pg.locator('[data-phase22-ending] [data-story-action=finish]').click(timeout=wait)
 ready(pg,'[data-action=ending-open]')
 expect(pg.locator('[data-action=ending-open]')).to_contain_text('重看',timeout=wait)
 farewell(pg)
 expect(pg.locator('.story-page-number')).to_have_text(__import__('re').compile(r'^1／\d+$'),timeout=wait)
 action(pg,'ending-close')
 return {'confirmed':40,'notEnrolled':2,'roster':42,'pagesAdvanced':steps,'lastNarrationVisible':True,'ratingVisible':True,'replayRestartsAtFirstPage':True}
def summer(pg):
 ready(pg,'.summer-admissions')
 expect(pg.locator('.summer-admissions')).to_contain_text('2029-06-29',timeout=wait)
 expect(pg.locator('.summer-admissions')).to_contain_text('這個存檔槽為唯讀',timeout=wait)
 dest=pg.locator('.summer-admissions').get_by_text('目前正式去向',exact=True)
 dest.click(timeout=wait)
 expect(dest.locator('xpath=..').locator('li')).to_have_count(42,timeout=wait)
 expect(pg.locator('.summer-admissions').locator('[data-action^=summer-advance]')).to_have_count(0,timeout=wait)
 return {'officialSummerPanelVisible':True,'noAdvance':True,'destinationRows':42}


def compact_hit(result):
 target=[r for r in result['requests'] if r['type']=='project']
 assert target and all(r['reading']['mode']=='compact' and r['reading']['authorityChecked'] and
  not r['reading']['workerHoldsWorld'] and not r['worldRead'] and not r['nativePagesRead'] for r in target), target
 assert all(0<r['reading']['bytes']<=24*1024*1024 for r in target)
def wait_reading(pg,seconds,selector):
 ready(pg,selector);start=time.monotonic();time.sleep(seconds);ready(pg,selector)
 return {'actualSeconds':time.monotonic()-start}
try:
 with sync_playwright() as pw, tempfile.TemporaryDirectory(prefix='.private-',dir=output.parent) as temp:
  profile=str(Path(temp)/'profile')
  if a.copy_closed_test_profile:
   import shutil
   shutil.copytree(a.copy_closed_test_profile,profile,ignore=shutil.ignore_patterns('Singleton*','DevToolsActivePort'))
  ctx,pg=prepare(pw,profile);open_page(pg);slots(pg)
  if a.copy_closed_test_profile:
   one,two,three=meta(pg)
   assert (one['revision'],one['generation'],one['rawBytes'],one['pages'])==(18701,1,GOAL_BYTES,43)
   assert one['physicalSha256']=='2ca6e5dffa3bafd33a14058d51aba840018d6f538c29c4550b3760abd44738e7'
   assert not two and not three
   memo['checks']['verifiedClosedEngineeringCopyBeforeStrictLoad']=True
  else:
   measure_ui('import',lambda:import_file(pg,1,source),pg)
  if not a.roundtrip_only:
   cold=measure_ui('full-load',lambda:load(pg,1),pg)
   assert any(r['historyCount']==59040 and r['worldRead'] for r in cold['requests']), cold
   if a.first_career_only:
    measure_ui('teacher',lambda:teacher(pg),pg)
    first=measure_ui('immediate-first-career',lambda:career(pg),pg)
    assert not any(r['worldRead'] or r['nativePagesRead'] for r in first['requests'])
    measure('read-career-real-time',lambda:wait_reading(pg,30,'.phase20-career__terms'),pg)
    compact_hit(measure_ui('academics-after-career-replay',lambda:tab(pg,'academics','.notebook-academics'),pg))
    compact_hit(measure_ui('class-summary-after-career-replay',lambda:tab(pg,'classSummary','.phase20-class-summary'),pg))
    close_book(pg);compact_hit(measure_ui('farewell-after-career-replay',lambda:farewell(pg),pg))
    assert not memo['pageErrors'] and not memo['pageCrashes'] and filehash(source)==BEFORE
    ctx.close();raise SystemExit(0)
   if not a.tail_only:
    measure_ui('teacher',lambda:teacher(pg),pg)
    measure_ui('fresh-history',lambda:tab(pg,'events','.phase20-log'),pg)
    measure('read-history-real-time',lambda:wait_reading(pg,30,'.phase20-log'),pg)
    academic=measure_ui('academics-after-reading',lambda:tab(pg,'academics','.notebook-academics'),pg)
    if a.baseline:
     measure('read-academics-real-time',lambda:wait_reading(pg,120,'.notebook-academics'),pg)
     measure_ui('people-after-reading',lambda:tab(pg,'people','.notebook-people'),pg)
     assert filehash(source)==BEFORE
     ctx.close();raise SystemExit(0)
    compact_hit(academic)
    compact_hit(measure_ui('academic-student-six-grades',lambda:student_academics(pg),pg))
    measure('read-academics-real-time',lambda:wait_reading(pg,120,'.notebook-academics'),pg)
    compact_hit(measure_ui('people-after-reading',lambda:tab(pg,'people','.notebook-people'),pg))
    compact_hit(measure_ui('person',lambda:person_details(pg),pg))
    measure_ui('relations',lambda:rel_details(pg),pg)
    compact_hit(measure_ui('history-after-relation',lambda:tab(pg,'events','.phase20-log'),pg))
    compact_hit(measure_ui('class-summary',lambda:tab(pg,'classSummary','.phase20-class-summary'),pg))
    compact_hit(measure_ui('real-admissions',lambda:admissions(pg),pg))
    compact_hit(measure_ui('career',lambda:career(pg),pg))
    measure_ui('six-semesters',lambda:six_terms(pg),pg)
    measure_ui('album',lambda:album(pg),pg)
    measure_ui('teacher-rating',lambda:ratings(pg),pg)
    close_book(pg)
    def reopen_book():
     action(pg,'notebook');ready(pg,'.phase20-rating')
     return tab(pg,'teacher','.teacher-record')
    compact_hit(measure_ui('reopen-readonly-notebook',reopen_book,pg));close_book(pg)
   else:
    measure_ui('teacher',lambda:teacher(pg),pg)
    measure_ui('career',lambda:career(pg),pg)
    measure_ui('replay-source-rating',lambda:ratings(pg),pg)
    close_book(pg)
    def reopen_book():
     action(pg,'notebook');ready(pg,'.phase20-rating')
     return tab(pg,'teacher','.teacher-record')
    measure_ui('reopen-readonly-notebook',reopen_book,pg);close_book(pg)
    # Wait for the normal primer to finish before asserting compact replay.
    time.sleep(24)
   compact_hit(measure_ui('farewell-first',lambda:farewell(pg),pg))
   measure_ui('farewell-actors',lambda:farewell_actor(pg),pg)
   measure_ui('farewell-final-destinations-rating',lambda:ending_destinations(pg),pg)
   memo['checks']['allPostIdleAndMajorReadsPassedAuthorityFenceWithoutWorldOrParse']=not a.tail_only
   session=pg.context.new_cdp_session(pg)
   session.send('HeapProfiler.collectGarbage');session.detach()
   measure('pre-release-measurement-window',lambda:time.sleep(3),pg)
   # End the actual retained worker, then let a browser lifecycle event release
   # its owner as it would on page suspension; no test storage API writes.
   def release():
    return pg.evaluate("""()=>{const refs=window.phase26FWorkers.filter(x=>!x.terminated&&x.latest?.view==='ending');if(refs.length!==1)throw Error('Expected one actual reading worker');refs[0].w.terminate();window.dispatchEvent(new PageTransitionEvent('pagehide'));return {terminated:true}}""")
   measure('release-reading-worker',release,pg)
   measure('post-release-measurement-window',lambda:time.sleep(3),pg)
   reopened=measure_ui('next-view-strictly-recovers-after-release',lambda:teacher(pg),pg)
   assert any(r['worldRead'] and r['nativePagesRead'] for r in reopened['requests'])
   close_book(pg)
   measure_ui('exit-career-through-slot-menu',lambda:slots(pg),pg)
  out=str(Path(temp)/'original-export.json')
  measure_ui('large-export-slot1',lambda:export_file(pg,1,out),pg)
  measure_ui('large-import-slot2-from-slot1-export',lambda:import_file(pg,2,out),pg)
  before=meta(pg)
  assert before[0]==before[1] and before[0]['revision']==18701 and before[0]['generation']==1 and before[2] is None
  measure('release-moved-to-slot-menu',lambda:time.sleep(2),pg)
  ctx.close()
  ctx,pg=prepare(pw,profile);open_page(pg);origin_slots(pg)
  colder=measure_ui('browser-reopen-strict-slot2',lambda:load(pg,2),pg)
  assert any(r['worldRead'] and r['nativePagesRead'] for r in colder['requests'])
  measure_ui('slot2-real-history',lambda:(teacher(pg),tab(pg,'events','.phase20-log'))[-1],pg);close_book(pg)
  if a.roundtrip_only:
   measure_ui('slot2-readonly-farewell',lambda:farewell(pg),pg)
   measure_ui('slot2-readonly-farewell-actors',lambda:farewell_actor(pg),pg)
   action(pg,'ending-close')
  slots(pg)
  measure_ui('cold-switch-back-to-slot1',lambda:load(pg,1),pg)
  slots(pg)
  final=str(Path(temp)/'final-export.json')
  measure_ui('slot2-reexport-identical',lambda:export_file(pg,2,final),pg)
  assert meta(pg)==before and filehash(source)==BEFORE
  memo['checks'].update({'genuineSaveShaUnchanged':True,'isolatedSlotTokensAndMediaUnchanged':True,'workerReleaseStrictRecovery':not a.roundtrip_only,'noJsPageError':memo['pageErrors']==0,'noBrowserCrash':memo['pageCrashes']==0})
  memo['physicalAfter']=before
  ctx.close()
finally:
 stop.set();s.shutdown();save()
