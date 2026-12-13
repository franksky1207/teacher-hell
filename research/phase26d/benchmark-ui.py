#!/usr/bin/env python3
"""26-D isolated actual player UI natural-v3 performance/compatibility harness.

python benchmark-ui.py --dist CHECKOUT/dist --save PRIVATE_GENUINE_V3.json \
  --chrome /path/to/chrome --source CHECKOUT_SHA --receipt /private/26d-browser.json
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
p.add_argument('--timeout',type=int,default=360)
p.add_argument('--menu-runs',type=int,default=3)
p.add_argument('--extra-tabs',action='store_true')
p.add_argument('--first-export-only',action='store_true',help='bounded rerun: initial native menu/import/export and cold reopened slot menu')
p.add_argument('--long-projection-pair',action='store_true',help='after reopened cold load, verify sequential history/class projections reuse live generation even after a long successful projection')
p.add_argument('--also-cold-load',action='store_true',help='with --first-export-only, continue once into the cold read-only slot UI')
p.add_argument('--compat-worker-probe',type=Path,help='optional exact 26-A observational Worker trace wrapper for comparable measurement')
a=p.parse_args()
if a.long_projection_pair and (not a.also_cold_load or not a.compat_worker_probe):p.error('--long-projection-pair requires --also-cold-load and --compat-worker-probe')
if a.also_cold_load and not a.first_export_only:p.error('--also-cold-load requires --first-export-only')
root=Path(a.dist).resolve(); source=Path(a.save).resolve(); output=Path(a.receipt).resolve()
output.parent.mkdir(parents=True,exist_ok=True)
BEFORE='2ba3f0efdce7eb796da5aca6728156b509b45260b499adabda05d5eed5df8e41'
GOAL_BYTES=223196151
def filehash(path):
 with path.open('rb') as f: return hashlib.file_digest(f,'sha256').hexdigest()
assert source.stat().st_size==GOAL_BYTES and filehash(source)==BEFORE
assert (root/'index.html').is_file() and (root/'web/progress-worker.js').is_file()
class Handler(SimpleHTTPRequestHandler):
 def log_message(self,*_): pass
s=ThreadingHTTPServer(('127.0.0.1',0),partial(Handler,directory=str(root)))
threading.Thread(target=s.serve_forever,daemon=True).start()
origin=f'http://127.0.0.1:{s.server_port}/'
memo={'sourceCommit':a.source,'scope':'isolated genuine current-version browser UI, original complete v3, native IndexedDB', 'timeoutSecondsPerOperation':a.timeout, 'original':{'sha256':BEFORE,'bytes':GOAL_BYTES},
 'cases':[],'checks':{},'workerReplies':[],'inputConfirmations':[],'pageErrors':0,
 'pageCrashes':0,'pssFrequencySeconds':1.2,'rssFrequencySeconds':0.3,
 'rssNotes':'Processes descended from measurement runner, filtered to Chromium; sums can double count shared pages.',
 'jsHeapNotes':'Main page CDP Runtime.getHeapUsage points only, not Worker heap nor peak.',
 'os':platform.platform(), 'hostMemoryBytes':psutil.virtual_memory().total,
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
 window.phase26DWorkerCalls=[];
 const W=window.Worker;
 window.Worker=new Proxy(W,{construct(C,args,T){
  const w=Reflect.construct(C,args,T), send=w.postMessage.bind(w), queue=[]; let offset=0;
  w.postMessage=(body,...opts)=>{
   const keys=Object.keys(body).filter(k=>!['storySourceBase','token','expectedToken','confirmed','slot','studentId','termId','requestId','id'].includes(k));
   const row={keys,slot:body.slot??null,view:body.view??null,start:performance.now()};
   window.phase26DWorkerCalls.push(row);queue.push(row);return send(body,...opts);
  };
  w.addEventListener('message',e=>{
   const row=queue.shift(); if(!row)return;
   const allTiming=e.data?.phase26Timing??[];const newTiming=allTiming.slice(offset);offset=allTiming.length;
   Object.assign(row,{ms:performance.now()-row.start,ok:e.data?.ok??null,blobBytes:e.data?.blob?.size??null,
    recordContainsWorld:!!e.data?.record?.payload?.world,
    // phase26Timing contains categories, timings and counts only (optional phase26A probe).
    storageTrace:e.data?.phase26Timing?newTiming:null});
   console.debug('26D-WORKER '+JSON.stringify(row));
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
 action(page,'slots')
 expect(page.locator('.ui4-slot-card')).to_have_count(3,timeout=wait)
def details(page,slot):
 card=page.locator('.ui4-slot-card').nth(slot-1)
 handle=card.locator('summary')
 if not handle.evaluate('(el)=>el.parentElement.open'):handle.click()
 return card
def import_file(page,slot,filename):
 card=details(page,slot)
 with page.expect_file_chooser(timeout=wait) as picker:action(page,f'import:{slot}')
 picker.value.set_files(filename)
 expect(card).to_contain_text('唯讀查閱',timeout=wait)
 return {'confirmationsSoFar':len(memo['inputConfirmations']),'summaryVisible':True}
def export_file(page,slot,destination):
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
      rawBytes:head.rawBytes,physicalFormat:head.format,codec:head.codec,pages:pages.length,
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
 return page.evaluate('window.phase26DWorkerCalls.slice()')
def open_page(page):
 page.goto(origin,wait_until='domcontentloaded',timeout=wait)
 ready(page,'[data-action=slots]')
def prepare(pw,profile):
 c=pw.chromium.launch_persistent_context(profile,viewport={'width':1366,'height':820},accept_downloads=True,
    args=['--no-sandbox','--disable-dev-shm-usage'],reduced_motion='reduce',executable_path=a.chrome)
 def serve(route):
  u=route.request.url
  if not u.startswith(origin):return route.abort()
  if a.compat_worker_probe and u.split('?')[0].endswith('/web/progress-worker.js'):
   return route.fulfill(status=200,content_type='text/javascript',body=a.compat_worker_probe.read_text()+'\n'+(root/'web/progress-worker.js').read_text())
  return route.continue_()
 c.route('**/*',serve)
 c.add_init_script(spy)
 pg=c.new_page();pg.set_default_timeout(wait)
 def dialog(d):
  memo['inputConfirmations'].append(d.type)
  if d.type=='confirm':d.accept()
  else:d.dismiss()
 def worker_entry(msg):
  if msg.text.startswith('26D-WORKER '):
   item=json.loads(msg.text[len('26D-WORKER '):])
   memo['workerReplies'].append(item);save()
 def pageerror(_):
  memo['pageErrors']+=1;save()
 def crashed(_):
  memo['pageCrashes']+=1;save()
 pg.on('dialog',dialog);pg.on('console',worker_entry);pg.on('pageerror',pageerror);pg.on('crash',crashed)
 memo['browser']=pg.evaluate('navigator.userAgent')
 return c,pg
class FirstExportOnlyPassed(Exception): pass
try:
 with sync_playwright() as pw, tempfile.TemporaryDirectory(prefix='.phase26d-private-',dir=output.parent) as temp:
  profile=Path(temp)/'profile'
  ctx,pg=prepare(pw,profile);open_page(pg)
  measure('cold-empty-three-slots',lambda:slots(pg),pg)
  expect(pg.locator('.ui4-slot-card--empty')).to_have_count(3,timeout=wait)
  measure('player-import-empty-slot-1-including-menu',lambda:import_file(pg,1,source),pg)
  first=Path(temp)/'slot1.private.json'
  measure('player-export-first-large-slot',lambda:export_file(pg,1,first),pg)
  if a.first_export_only:
   first.unlink()
   slot=measure('native-one-slot-physical-metadata',lambda:meta(pg),pg)
   assert slot[1:]==[None,None] and slot[0]['generation']==1 and slot[0]['revision']==18701 and slot[0]['rawBytes']==GOAL_BYTES
   ctx.close()
   ctx,pg=prepare(pw,profile);open_page(pg)
   measure('cold-one-large-slot-menu',lambda:slots(pg),pg)
   expect(pg.locator('.ui4-slot-card').first).to_contain_text('唯讀查閱',timeout=wait)
   if a.also_cold_load:
    def load_first():
     action(pg,'load:1')
     expect(pg.locator('.phase20-completion')).to_contain_text('三年完成・唯讀',timeout=wait)
     expect(pg.locator('[data-action="progress"], [data-action^="summer-advance:"], [data-action="ending-seal"]')).to_have_count(0,timeout=wait)
     return {'readonly':True,'mutationControls':0}
    measure('cold-load-prior-slot-1',load_first,pg)
   if a.long_projection_pair:
    action(pg,'notebook');skip_animation(pg,'.teacher-record')
    for key,selector in [('events','.notebook-history'),('classSummary','.phase20-class-summary')]:
     measure('same-world-projection-'+key,lambda:(action(pg,'notebook-tab:'+key),skip_animation(pg,selector)),pg)
    calls=trace(pg)
    pair=[row for row in calls if row.get('view') in ('events','classSummary')]
    assert len(pair)==2 and all(row['ok'] for row in pair)
    assert not any(step['kind'] in ('idb.request.getAll','JSON.parse') for row in pair for step in row['storageTrace'])
    memo['checks'].update({'sameWorldPairNoRepeatedGetAllOrJSONParse':True,'historyOutlivedOriginal20SecondTTL':pair[0]['ms']>20000})
   assert filehash(source)==BEFORE and memo['pageCrashes']==0 and memo['pageErrors']==0
   memo['checks'].update({'inputAndFirstExportSHA256Identical':True,'onlySlot1Written':True,'browserClosedAndReopened':True,'coldReopenShowsReadOnlySummary':True,'sealedReadonlyUI':bool(a.also_cold_load),'physicalDeviceTesting':False})
   memo['summary']='passed-bounded-first-export-only'
   ctx.close()
   raise FirstExportOnlyPassed
  measure('player-import-cross-slot-2-from-slot1-export-including-menu',lambda:import_file(pg,2,first),pg)
  first.unlink()
  before=measure('native-two-slots-physical-metadata',lambda:meta(pg),pg)
  assert before[2] is None and all(x['generation']==1 and x['revision']==18701 for x in before[:2])
  assert before[0]==before[1] and before[0]['rawBytes']==GOAL_BYTES
  ctx.close()
  ctx,pg=prepare(pw,profile);open_page(pg)
  for i in range(a.menu_runs):
   if i:action(pg,'home')
   measure('cold-two-large-slots-menu' if i==0 else f'warm-two-large-slots-menu-{i}',lambda:slots(pg),pg)
   for slot in (0,1):expect(pg.locator('.ui4-slot-card').nth(slot)).to_contain_text('唯讀查閱',timeout=wait)
  def load():
   action(pg,'load:2')
   expect(pg.locator('.phase20-completion')).to_contain_text('三年完成・唯讀',timeout=wait)
   expect(pg.locator('[data-action="progress"], [data-action^="summer-advance:"], [data-action="ending-seal"]')).to_have_count(0,timeout=wait)
   return {'readonly':True,'mutationControls':0}
  measure('cold-load-prior-cross-slot-2',load,pg)
  def first_teacher():
   action(pg,'notebook');skip_animation(pg,'.teacher-record')
   return {'stateMeters':pg.locator('.teacher-record__states .teacher-record__meter').count()}
  measure('player-first-notebook',first_teacher,pg)
  close_book(pg)
  def same_teacher():
   old=len(trace(pg));first_teacher()
   n=len(trace(pg))-old
   assert n==0,'same-token teacher tab unexpectedly requested Worker'
   return {'workerRequests':n}
  measure('player-same-token-teacher-notebook',same_teacher,pg)
  def career_first():
   action(pg,'notebook-tab:career');skip_animation(pg,'.phase20-career__terms')
   expect(pg.locator('[data-stage-state=completed]')).to_have_count(6,timeout=wait)
   return {'markedCompleteInTimeline':6}
  measure('player-first-career',career_first,pg)
  def career():
   for i in range(6):
    action(pg,f'notebook-career-stage:{i}');skip_animation(pg,'.notebook-term-summary')
    expect(pg.locator('[data-stage-state=completed]')).to_have_count(6,timeout=wait)
   return {'stagesRendered':6}
  measure('player-career-six-semester-views',career,pg)
  def album():
   action(pg,'notebook-career-mode:album');skip_animation(pg,'.notebook-album-spread')
   expect(pg.locator('.phase20-album li')).to_have_count(42,timeout=wait)
   pg.locator('[data-action^=notebook-album-person]').first.click(timeout=wait)
   return {'studentsRendered':42}
  measure('player-album-same-token',album,pg)
  def rating():
   action(pg,'notebook-career-mode:rating');skip_animation(pg,'.phase20-rating')
   expect(pg.locator('.phase20-rating dl dt')).to_have_count(4,timeout=wait)
   expect(pg.locator('.phase20-rating')).to_contain_text('等第：S',timeout=wait)
   return {'scoresShown':4,'grade':'S'}
  measure('player-rating-same-token',rating,pg)
  if a.extra_tabs:
   for key,selector in [('events','.notebook-history'),('classSummary','.phase20-class-summary'),('people','.notebook-people'),('academics','.notebook-academics')]:
    measure('player-tab-'+key,lambda:(action(pg,'notebook-tab:'+key),skip_animation(pg,selector)),pg)
    if key=='classSummary':
     action(pg,'notebook-summary-kind:admissions');ready(pg,'.class-summary-overview')
     expect(pg.locator('.class-summary-overview')).to_contain_text('40 人',timeout=wait)
     expect(pg.locator('.class-summary-overview')).to_contain_text('未取得合法升學結果 2 人',timeout=wait)
     memo['checks']['classSummaryRendered40Confirmed2NotEnrolled']=True
  close_book(pg)
  def farewell_first():
   action(pg,'ending-open');ready(pg,'[data-phase22-ending]')
   return {'stageVisible':True}
  measure('player-farewell-first',farewell_first,pg)
  def farewell():
   await_turns=0
   for _ in range(16):
    if pg.locator('.phase22-ending .story-actor').count():break
    nxt=pg.locator('[data-phase22-ending] [data-story-action=next]')
    previous=pg.locator('.story-page-number').text_content()
    nxt.click(timeout=wait);await_turns+=1
    expect(pg.locator('.story-page-number')).not_to_have_text(previous,timeout=wait)
   ready(pg,'.phase22-ending .story-actor')
   action(pg,'ending-close')
   return {'storyActorVisible':True,'pagesAdvanced':await_turns}
  measure('player-farewell-page-navigation',farewell,pg)
  def farewell_replay():
   action(pg,'ending-open');ready(pg,'[data-phase22-ending]');action(pg,'ending-close')
   return {'replay':True}
  measure('player-farewell-replay',farewell_replay,pg)
  open_page(pg);slots(pg)
  second=Path(temp)/'slot2.private.json'
  measure('player-export-slot-2-after-readonly-replay',lambda:export_file(pg,2,second),pg)
  second.unlink()
  after=measure('native-two-slots-final-metadata',lambda:meta(pg),pg)
  assert after==before and filehash(source)==BEFORE
  assert memo['pageCrashes']==0 and memo['pageErrors']==0 and memo['inputConfirmations'].count('confirm')>=2
  memo['checks'].update({'inputAndBothExportsSHA256Identical':True,'twoSlotsTokenAndPhysicalSizeUnchangedAfterReadOnlyReplay':True,
    'twoFreshLargeNativeImportTransactions':True,'browserClosedAndReopened':True,'thirdSlotRemainedEmpty':True,
    'sealedReadonlyUI':True,'sixStagesAnd42AlbumMembersVisible':True,'fourScoreGradeSVisible':True,'farewellActorAndReplayVisible':True,
    'physicalDeviceTesting':False})
  memo['summary']='passed'
  ctx.close()
except FirstExportOnlyPassed:
 pass
except Exception as e:
 memo['summary']='not-passed'
 memo['errorType']=type(e).__name__
 if os.environ.get('PHASE26D_PRIVATE_TRACEBACK')=='1':raise
 raise SystemExit('26-D check stopped: '+type(e).__name__)
finally:
 stop.set();save();s.shutdown()
