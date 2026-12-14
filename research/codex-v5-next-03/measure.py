import json,sys,time,threading,functools,gzip,hashlib
from pathlib import Path
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from playwright.sync_api import sync_playwright
dist,work,mode=sys.argv[1:]
W=Path(work).resolve();W.mkdir(exist_ok=True)
root=Path(__file__).parent
class H(SimpleHTTPRequestHandler):
 def log_message(self,*args):pass
 def do_GET(self):
  if self.path=='/probe':
   self.send_response(200);self.send_header('Content-Type','text/html');self.end_headers();self.wfile.write(b'<input type=file>');return
  if self.path.startswith('/web/progress-worker.js') and mode!='seed':
   self.send_response(200);self.send_header('Content-Type','text/javascript');self.end_headers()
   self.wfile.write((root/'worker.js').read_bytes()+b'\n'+Path(self.directory,'web/progress-worker.js').read_bytes().replace(b"if(resident===owner){\n     if(view!",b"self.projectMs=performance.now()-started; if(resident===owner){\n     if(view!"));return
  super().do_GET()
url='http://127.0.0.1:41936'
def seed(p):
 f=next(Path('test/fixtures').glob('*25025*r18701*.gz'))
 assert f.stat().st_size==11357687
 raw=gzip.decompress(f.read_bytes());sha=hashlib.sha256(raw).hexdigest()
 assert len(raw)==223196151 and sha=='2ba3f0efdce7eb796da5aca6728156b509b45260b499adabda05d5eed5df8e41'
 del raw
 p.locator('input').set_input_files(f)
 res=p.evaluate("""async sha=>{
 const {createCandidate}=await import('/src/player/creation.js'),{createCareerOpening}=await import('/src/runtime/opening.js');
 const {createIndexedDBStorage}=await import('/src/storage/indexeddb.js'),{createStoredSession}=await import('/src/storage/session.js');
 const db=createIndexedDBStorage({factory:indexedDB,namespace:'test',testId:'preview-no-events'});
 const tab=await createStoredSession(db,1);
 const w=createCareerOpening({candidate:createCandidate({seed:74,playerId:'teacher',schoolId:'school'}),seed:75,taipeiDate:'2026-11-06',difficulty:'normal',subject:'國文',careerKey:'codex-v5-next-03'});
 await tab.initialize(w);await db.close();
 const worker=new Worker('/web/progress-worker.js',{type:'module'});
 const ask=q=>new Promise((ok,no)=>{worker.onmessage=e=>e.data.ok?ok(e.data):no(Error(JSON.stringify(e.data)));worker.onerror=()=>no(Error('worker'));worker.postMessage({slot:2,...q})});
 const t=performance.now(),{review}=await ask({reviewImport:document.querySelector('input').files[0]});
 if(review.replacing||review.sourceSha256!==sha)throw Error('source');
 const checked=performance.now();
 await ask({reviewedImport:{id:review.reviewId,sha256:sha},expectedToken:null,confirmed:true});
 worker.terminate();return {sha,reviewMs:checked-t,writeMs:performance.now()-checked};
 }""",sha)
 print(res,flush=True);(W/'seed.json').write_text(json.dumps(res))
def run():
 profile=W/'profile'
 if mode=='seed':assert not profile.exists()
 else:assert (W/'seed.json').exists()
 with ThreadingHTTPServer(('127.0.0.1',41936),functools.partial(H,directory=dist)) as server,sync_playwright() as pw:
  threading.Thread(target=server.serve_forever,daemon=True).start()
  args=['--no-sandbox','--enable-precise-memory-info']+(['--disable-gpu'] if 'cpu' in mode else [])
  c=pw.chromium.launch_persistent_context(str(profile),executable_path='/usr/bin/chromium',args=args,service_workers='block',viewport={'width':1440,'height':900})
  p=c.new_page();p.set_default_timeout(90000);p.on('pageerror',lambda e:print('page error',e,flush=True));p.goto(url+'/probe')
  try:
   if mode=='seed':seed(p)
   else:measure(c,p)
  finally:c.close()
def measure(c,p):
 if mode=='integrity':
  results=p.evaluate((root/'integrity.js').read_text())
  (W/'integrity.json').write_text(json.dumps(results))
  assert results[1]['sha256']==json.loads((W/'seed.json').read_text())['sha'] and results[2]['empty']
  return
 if mode.startswith('art'):
  c.new_cdp_session(p).send('Network.clearBrowserCache')
  files=sorted({x['src'] for slot in ['1','2'] for x in json.loads((W/('base'+slot+'.json')).read_text())['trace']['draws'] if not x['tile']})
  sources=['/web/assets/characters/students/'+f[:11]+'/'+f for f in files]
  for path in sources:
   b=Path(dist,path[1:].split('?')[0]).read_bytes()
   assert b.startswith(b'\x89PNG')
  results=p.evaluate((root/'art.js').read_text(),sources)
  (W/(mode+'.json')).write_text(json.dumps(results));return
 safety='audit' in mode
 script=(root/'trace.js').read_text()
 if safety:script=script.replace('if(x.count&&!window.sample)','if(x.count)window.captured=v.projection;if(x.count&&!window.sample)')
 p.add_init_script(script)
 def action(name):
  print('click',name,flush=True)
  p.locator('[data-action="'+name+'"]:visible').first.click(timeout=90000 if name.startswith('load:') else 12000)
 def resume(sel):
  for _ in range(10):
   p.wait_for_function("""s=>[s,'.career-animation-layer > button','[data-story-action=next]','[data-story-action=finish]'].some(k=>{const e=document.querySelector(k);return e?.getClientRects().length&&!e.disabled&&!e.closest('[inert]')})""",arg=sel)
   if p.locator('.career-animation-layer > button').is_visible():p.locator('.career-animation-layer > button').click()
   elif p.locator(sel).first.is_visible():return
   else:p.locator('[data-story-action=next],[data-story-action=finish]').first.click()
  raise ValueError(sel)
 if safety:
  p.on('dialog',lambda d:d.accept())
  p.goto(url);action('slots')
  for slot in [1,2]:
   action('load:'+str(slot));resume('[data-action=notebook]');p.wait_for_timeout(850);action('notebook');resume('[data-action="notebook-tab:people"]')
   p.evaluate('step(-1)');p.wait_for_timeout(2500)
   print('audit',slot,flush=True)
   data=p.evaluate((root/'safety.js').read_text(),slot)
   p.set_viewport_size({'width':393,'height':852});p.wait_for_timeout(550)
   p.evaluate("document.querySelector('.notebook-student-portrait canvas')?.scrollIntoView({block:'center'})")
   p.wait_for_timeout(300)
   data['mobile']=p.evaluate("""()=>{const c=document.querySelector('.notebook-student-portrait canvas');return {rect:c?.getBoundingClientRect().toJSON(),width:document.documentElement.scrollWidth,art:c?.dataset.storyPortrait}}""")
   p.set_viewport_size({'width':1440,'height':900});p.wait_for_timeout(650)
   (W/(mode+str(slot)+'.json')).write_text(json.dumps(data))
   print(data['mobile'],flush=True)
   if slot==1:
    action('close');action('menu');action('menu-choose-slot')
    print('menu -> slots',flush=True)
  return
 for slot in ([1] if 'pilot' in mode else [1,2]):
  c.new_cdp_session(p).send('Network.clearBrowserCache')
  p.goto(url);action('slots');action('load:'+str(slot))
  try:
   resume('[data-action=notebook]');p.wait_for_timeout(800);action('notebook');resume('[data-action="notebook-tab:people"]')
   print('opened',slot,flush=True)
   rows=[]
   before=p.evaluate("""async slot=>{const {createIndexedDBStorage}=await import('/src/storage/indexeddb.js');const db=createIndexedDBStorage({factory:indexedDB,namespace:'test',testId:'preview-no-events'});const {token,authority,generation}=await db.inspect(slot,{readView:true});await db.close();return {token,authority,generation}}""",slot)
   def step(i,busy=False):
    row=p.evaluate('x=>step(...x)',[i,busy]);rows.append(row);return round(row['visible']-row['start'],1)
   print('tab',step(-1),flush=True);p.wait_for_timeout(2500)
   size=p.evaluate("""async()=>{const {projectionCost}=await import('/web/save-reading-session.js');const o=window.sample?.deref();return o?{bytes:new TextEncoder().encode(JSON.stringify(o)).length,cost:projectionCost(o,1e8)}:null}""")
   print('cold',*[step(i) for i in [0,1,2]],flush=True)
   p.wait_for_timeout(400)
   for j in range(2 if 'pilot' in mode else 8):
    for seq in [[0,1,0],[0,1,2]]:
     print(j,seq,[step(i,j>=6) for i in seq],flush=True)
   audits=[]
   for i in range(3):
    step(i);audits.append(p.evaluate('audit()'))
   action('notebook-tab:teacher');p.wait_for_selector('.notebook-teacher,.notebook--v1[data-notebook-topic=teacher]')
   print('repeat',step(-1),flush=True);p.wait_for_timeout(1500)
   meta=p.evaluate("""async()=>{const {projectionCost}=await import('/web/save-reading-session.js');return {renderer:document.createElement('canvas').getContext('webgl')?.getParameter(7937)}}""")
   after=p.evaluate("""async slot=>{const {createIndexedDBStorage}=await import('/src/storage/indexeddb.js');const db=createIndexedDBStorage({factory:indexedDB,namespace:'test',testId:'preview-no-events'});const {token,authority,generation}=await db.inspect(slot,{readView:true});await db.close();return {token,authority,generation}}""",slot)
   assert before==after
   data=dict(revision=before['token']['revision'],generation=before['generation'],authorityHash=hashlib.sha256(json.dumps(before,sort_keys=True).encode()).hexdigest(),unchanged=before==after,rows=rows,meta=meta,size=size,audits=audits,trace=p.evaluate('trace'),version=c.browser.version)
   print(size,meta,len(data['trace']['jobs']),data['trace']['jobs'][:1],flush=True)
   (W/(mode+str(slot)+'.json')).write_text(json.dumps(data))
  except Exception:
   print(p.locator('body').inner_text()[:400],p.evaluate('trace.jobs.slice(-2)'),flush=True);raise
run()
