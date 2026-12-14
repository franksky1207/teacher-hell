"""Replay at most 32 ordinary UI transactions from an existing isolated save; never create a career."""
import argparse,ast,fcntl,functools,gzip,hashlib,http.server,json,os,re,shutil,sys,threading,time,traceback
from pathlib import Path
from playwright.sync_api import sync_playwright
from checkpoint import capture,pull,DB,CheckpointAdvanced
here=Path(__file__).resolve().parent
q=argparse.ArgumentParser(description=__doc__)
for x in ('dist','chrome','work'):q.add_argument('--'+x,type=Path,required=True)
q.add_argument('--port',type=int,default=42626);q.add_argument('--restore',type=Path)
q.add_argument('--rotate',type=int,default=224);q.add_argument('--checkpoint',type=int,default=96)
q.add_argument('--minimum-generation',type=int);q.add_argument('--cold',action='store_true');q.add_argument('--expected-generation',type=int);q.add_argument('--stop-after-generation',type=int);a=q.parse_args()
if a.expected_generation is None or a.stop_after_generation is None or not 1<=a.stop_after_generation-a.expected_generation<=32:
 q.error('Require a confirmed existing generation and bound the number of operations to at most 32')
if not a.restore and (not (a.work/'career.json').is_file() or not (a.work/'profile').is_dir()):
 q.error('No creation is permitted in this test')
a.dist=a.dist.resolve();root=a.work.resolve();root.mkdir(parents=True,exist_ok=True)
run_lock=(root/'runner.lock').open('a');fcntl.flock(run_lock,fcntl.LOCK_EX|fcntl.LOCK_NB)
statepath=root/'career.json'; profile=root/'profile'; cp=root/'checkpoints';cp.mkdir(exist_ok=True)
if not 1024<=a.port<=65535:raise SystemExit('Invalid isolated port')
if a.cold and not a.restore and not statepath.exists():raise SystemExit('No natural creation permitted in cold mode')
if a.restore and profile.exists():raise SystemExit('Restoration requires an empty isolated profile')
if shutil.disk_usage(root).free<260*1024**2:raise SystemExit('Environment low free space before launch')
from stages import patches,probe
paths=['web/progress-worker.js','src/storage/format.js','src/storage/indexeddb.js','src/runtime/academics.js',
 'src/runtime/model.js','src/runtime/transactions.js','src/storage/verified-import.js','src/storage/session.js','src/runtime/tracked-cow.js']
patched={('/'+p):patches('/'+p,(a.dist/p).read_text()).encode() for p in paths}
restore_bodies={}
class Handler(http.server.SimpleHTTPRequestHandler):
 def log_message(self,*_):pass
 def end_headers(self):
  self.send_header('Cache-Control','no-store');super().end_headers()
 def do_GET(self):
  b=restore_bodies.get(self.path)
  if b is None:b=patched.get(self.path.split('?')[0])
  if b is None:return super().do_GET()
  self.send_response(200);self.send_header('Content-Type','application/javascript');self.send_header('Content-Length',str(len(b)));self.end_headers()
  try:self.wfile.write(b)
  except (BrokenPipeError,ConnectionResetError):pass
origin=f'http://127.0.0.1:{a.port}'
identity=json.loads(statepath.read_text()) if statepath.exists() else None
def put_json(path,data):
 t=path.with_suffix('.tmp')
 with t.open('w') as f:json.dump(data,f,ensure_ascii=False);f.flush();os.fsync(f.fileno())
 t.replace(path)
def append(name,data,durable=False):
 with (root/name).open('a') as f:
  f.write(json.dumps(data,ensure_ascii=False,separators=(',',':'))+'\n')
  if durable:f.flush();os.fsync(f.fileno())
def stage(m):
 p=m.get('position') or {}
 if m.get('graduationStage'):return 'summer'
 return p.get('statisticsPeriodId') or 'opening'
def visible_click(pg,selector):
 pg.locator(selector).first.click(timeout=120000)
def bootstrap(pg):
 global identity
 visible_click(pg,'[data-action="slots"]')
 if not identity:raise RuntimeError('A verified existing career is required; starting new careers is forbidden')
 visible_click(pg,'[data-action="load:1"]')
 pg.wait_for_function('()=>window.yy?.last?.token',timeout=600000)
 m=pg.evaluate('window.yy.last')
 if identity and identity.get('careerId',m['token']['careerId'])!=m['token']['careerId']:raise RuntimeError('Career changed unexpectedly')
 identity={'intent':'existing-checkpoint-only','phase':'restored','careerId':m['token']['careerId']}
 put_json(statepath,identity)
 return m
def restore(pg,source):
 """Rehydrate EXACT native checkpoint records into empty isolated IDB only.
 Formal load/validator always runs afterward, even for a diagnostic cold copy.
 """
 with gzip.open(source,'rt') as f:
  meta=json.loads(next(f))
  # Only physical layout metadata changes in this isolated transplant. Values,
  # keys, record hashes, identity counters and the saved cursor stay unchanged.
  h=meta['head'];h['layout']='materialized-v5'
  # Recompute only the bounded storage summary link, not any player-data row.
  summary=h.get('summary')
  if summary is not None:
   physical=[5,h['nonce'],h['last'],h['digest'],h['count'],meta['generation']]
   link=hashlib.sha256(json.dumps([physical,summary],ensure_ascii=False,separators=(',',':')).encode()).hexdigest()
   h['summary']={'version':1,'token':h['token'],'summary':summary,'digest':link} 
  pg.evaluate("""async({name})=>{
   if((await indexedDB.databases()).some(x=>x.name===name))throw Error('not empty');
   const d=await new Promise((yes,no)=>{const r=indexedDB.open(name,1);
    r.onupgradeneeded=()=>{r.result.createObjectStore('state');r.result.createObjectStore('pages');};
    r.onsuccess=()=>yes(r.result);r.onerror=()=>no(r.error);});d.close();
  }""",dict(name=DB))
  rows=[]
  def send(rows,h=None,large=None):
   pg.evaluate("""async({name,rows,h,url})=>{
    if(url)rows=[await (await fetch(url,{cache:'no-store'})).json()];
    const d=await new Promise((yes,no)=>{const r=indexedDB.open(name);r.onsuccess=()=>yes(r.result);r.onerror=()=>no(r.error);});
    try{await new Promise((yes,no)=>{
     const t=d.transaction(['state','pages'],'readwrite'),s=t.objectStore('state'),r=t.objectStore('pages');
     for(const row of rows)r.put(row,row.key);if(h){s.put(h.head,'save');s.put(h.generation,'generation');}
     t.oncomplete=yes;t.onabort=()=>no(t.error);
    });}finally{d.close();}
   }""",dict(name=DB,rows=rows,h=h,url=large))
  for i,line in enumerate(f):
   if len(line)>1_000_000:
    if rows:send(rows);rows=[]
    route='/isolated-checkpoint-body-'+str(i)
    restore_bodies[route]=line.encode()
    try:send([],large=route)
    finally:del restore_bodies[route]
    continue
   rows.append(json.loads(line))
   if len(rows)>=96:send(rows);rows=[]
  send(rows,meta)
 return meta
SELECT=r"""()=>{
 const y=window.yy;if(y.pending)return null;
 const visible=e=>!e.disabled&&e.getClientRects().length&&getComputedStyle(e).visibility!=='hidden';
 const first=(scope,ss)=>{for(const s of ss){const e=[...scope.querySelectorAll(s)].find(visible);if(e)return {e,s};}return null};
 const frame=document.querySelector('.career-animation-layer iframe');
 if(frame?.getClientRects().length)return {frame:true};
 // A foreground modal may be the reason the normal automatic draw is
 // waiting. Its legitimate controls must be available before this background
 // indicator can make the harness wait.
 const ov=[...document.querySelectorAll('.overlay')].filter(x=>x.getClientRects().length).at(-1);
 if(!ov&&document.querySelector('[data-p-career-auto],[data-p-career-loading],[data-tg-career-loading],.operation-status--waiting'))return null;
 const inOverlay=['[data-action^="review-ack:"]','[data-action^="rescue-use:"]','[data-action="rescue-reveal"]','[data-action="rescue-next"]',
  '[data-action="rescue-supply-ack"]','[data-action="rescue-card-ack"]','[data-action="rescue-select"]','[data-action="panel-settlement-close"]',
  '[data-action^="p-vacation-start:rest"]','[data-action="year-retry"]','[data-action="rescue-dismiss"]','[data-action="close"]'];
 const controls=['[data-action="ending-seal"]','[data-action^="summer-advance:"]','[data-action="ending-open"]','[data-action="phase20-retry"]',
  '[data-option-id][data-story-action="select"]:not([aria-pressed="true"])','[data-story-action="confirm"]','[data-story-action="next"]',
  '[data-story-action="finish"]','[data-action="tg-career-start"]','[data-action="p-career-open"]','[data-action^="p-career-start"]',
  '[data-action="review-open"]','[data-action="p-vacation-run"]','[data-action="p-vacation-open"]','[data-action="progress"]',
  '[data-action="opening-next"]','[data-action^="ceremony-page:1"]','[data-action^="routine:"]'];
 // Once a legal option was selected and the UI exposes confirmation,
 // do not switch options again. First displayed option otherwise.
 if(!ov&&document.querySelector('[data-story-action="confirm"]'))controls.splice(4,1);
 // When ending replay is in front, its page controls take precedence.
 const selection=ov?first(ov,inOverlay):first(document,controls);
 if(!selection)return null;
 const {e,s}=selection,t=performance.now(), before=y.last?.token??null;
 e.click();
 return {selector:s,action:e.dataset.action??e.dataset.storyAction??null,t,before};
}"""
flags=['--disk-cache-dir='+str(root/'fresh-network-cache'),'--no-sandbox','--enable-logging=stderr','--disk-cache-size=8388608','--media-cache-size=8388608']
with http.server.ThreadingHTTPServer(('127.0.0.1',a.port),functools.partial(Handler,directory=a.dist)) as server:
 threading.Thread(target=server.serve_forever,daemon=True).start()
 with sync_playwright() as pw:
  refreshed=set()
  while True:
   if (root/'pause').exists():break
   ctx=pw.chromium.launch_persistent_context(str(profile),executable_path=str(a.chrome),ignore_default_args=['--disable-dev-shm-usage'],
    args=flags,service_workers='block',viewport={'width':1366,'height':820})
   pg=ctx.new_page();pg.add_init_script((here/'tap.js').read_text())
   cdp=ctx.new_cdp_session(pg);cdp.send('Network.enable');cdp.send('Network.setCacheDisabled',{'cacheDisabled':True})
   pg.on('pageerror',lambda e:print('PAGEERROR',e,flush=True))
   abnormal=[];pg.on('dialog',lambda d:(abnormal.append({'dialog':d.message}),d.dismiss()));pg.on('crash',lambda _:abnormal.append({'renderer':'crash'}))
   try:
    if a.restore:
     pg.goto(origin+'/health-fixture.json');rs=restore(pg,a.restore)
     append('segments.jsonl',{'restore':rs['mark'],'file':a.restore.name,'time':time.time()},True);a.restore=None
     if not identity:identity={'careerId':rs['head']['token']['careerId']}
    began=time.monotonic()
    pg.goto(origin,wait_until='domcontentloaded');m=bootstrap(pg)
    append('segments.jsonl',{'loaded':m,'fromChromiumNavigationMs':(time.monotonic()-began)*1000,'time':time.time()},True)
    baseline=m['token']['generation'];lastSnap=baseline;phase=stage(m);idle=time.monotonic(); action=None
    if a.expected_generation is not None:
     if baseline!=a.expected_generation:raise RuntimeError('Native generation differs from the expected recovery checkpoint')
     a.expected_generation=None
    if a.minimum_generation is not None:
     if baseline<a.minimum_generation:raise RuntimeError('Native generation predates last observed durable UI receipt')
     a.minimum_generation=None
    checkpointRaces=0
    while True:
     info=pg.evaluate("""()=>{const y=window.yy;return {last:y.last,pending:y.pending,rows:y.done.splice(0),now:performance.now()};}""")
     m=info['last'] or m;gen=m['token']['generation']; ph=stage(m)
     for row in info['rows']:
      if row['ops'] or row['stages']:
       append('transactions.jsonl',{'utc':time.time(),**row},bool(row['ops']))
       if row['ops'] and row['ok'] is False:abnormal.append({'operation':row['ops'],'error':row['error']})
     if abnormal:raise RuntimeError(str(abnormal)[:1000])
     if not info['pending']:
      if gen!=lastSnap and (lastSnap<0 or gen-lastSnap>=a.checkpoint or ph!=phase or gen-baseline>=a.rotate or m.get('graduationStage')=='sealed' or (root/'pause').exists() ):
       try:rc=capture(pg,cp,m,ph)
       except CheckpointAdvanced as e:
        checkpointRaces+=1
        append('segments.jsonl',{'checkpointDeferred':{'from':e.before['generation'],'to':e.after['generation']},'time':time.time()},True)
        if checkpointRaces>=5:raise
        # No harness click while an auto-transaction is advancing authority.
        # Drain the live receipt and retry at its new durable boundary.
        time.sleep(.1);continue
       checkpointRaces=0
       lastSnap=gen;action=None
       # Retain the latest two group snapshots plus distinct phase boundaries, never delete evidence metadata.
       summary=root/'status.json';put_json(summary,rc)
       print(json.dumps(dict(progress=m,checkpoint=rc['file']),ensure_ascii=False),flush=True)
       physical=sorted(cp.glob('*.native.jsonl.gz'))
       idx=[json.loads(s) for s in (cp/'index.jsonl').read_text().splitlines()]
       protected={idx[0]['file'],idx[-1]['file'],*(r['file'] for i,r in enumerate(idx[1:],1) if r['stage']!=idx[i-1]['stage']),*(r['file'] for i,r in enumerate(idx[:-1]) if idx[i+1]['stage']!=r['stage'])}
       for old in physical[:-2]:
        if old.name not in protected:old.unlink()
       phase=ph
      if m.get('graduationStage')=='sealed':
       put_json(root/'sealed.json',m);ctx.close();sys.exit(0)
      if a.stop_after_generation is not None and gen>=a.stop_after_generation:
       if gen!=a.stop_after_generation:raise RuntimeError('Observed automatic save past the requested test boundary')
       ctx.close();sys.exit(0)
      if (root/'pause').exists():ctx.close();sys.exit(0)
      if a.cold and gen>baseline:ctx.close();sys.exit(0)
      if gen-baseline>=a.rotate:
       append('segments.jsonl',{'rotate':m,'time':time.time()},True);break
      if shutil.disk_usage(root).free<165*1024**2:raise RuntimeError('Stopping at safe boundary: test volume low')
      clicked=pg.evaluate(SELECT)
      if clicked:
       if action:
        append('clicks.jsonl',{'previous':action,'nextAction':clicked.get('action'),'readyMs':clicked.get('t',info['now'])-action.get('t',info['now']),'token':m['token']})
       if clicked.get('frame'):
        skip=pg.frame_locator('.career-animation-layer iframe').first.locator('#skip')
        if skip.is_visible():skip.click(timeout=12000)
       else:action=clicked
       idle=time.monotonic()
     # The UI can leave an automatic story label without an in-flight
     # request after a paint boundary. Check both before a one-time normal
     # reload at the same persisted generation; never issue the story action.
     if not info['pending'] and time.monotonic()-idle>7 and gen not in refreshed and pg.locator('[data-p-career-auto]').count() and not pg.locator('.overlay').count():
      refreshed.add(gen)
      append('segments.jsonl',{'officialReloadForIdleStory':m,'time':time.time()},True)
      break
     if time.monotonic()-idle>240:
      raise RuntimeError('Unsupported official state: '+pg.locator('main').inner_text(timeout=1500)[-1200:])
     time.sleep(.034)
   except Exception as error:
    append('incidents.jsonl',{'utc':time.time(),'detail':str(error),'traceback':traceback.format_exc(limit=6)},True)
    print(str(error),file=sys.stderr,flush=True)
    try:ctx.close()
    except Exception:pass
    raise
   ctx.close()
