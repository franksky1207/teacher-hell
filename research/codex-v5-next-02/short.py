# Adapted from research/codex-v5/codex-ui.py. Run after npm run build, pass a fresh output directory.
import json,threading,functools,tempfile,sys,time

from pathlib import Path
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
from playwright.sync_api import sync_playwright
if __name__=="__main__":output=Path(sys.argv[1])
if __name__=="__main__":output.mkdir(parents=True,exist_ok=False)
R=Path('research/phase26v5-refinement-3')
select=(R/'bounded-ui.py').read_text().split('SELECT=r"""')[1].split('"""')[0]
import re
worker="self.addEventListener('message',()=>self.cvStart=performance.now());\n"+(R/'passive-worker.js').read_text().replace('{stage,ms:', '{stage,startEpochMs:performance.timeOrigin+begin,ms:').replace('const t=trace;', "tap('handler',self.cvStart);const t=trace;")
tap=(R/'tap.js').read_text().replace('const a=e.data,','r.arrived=performance.now();const a=e.data,parsed=(r.parsed=performance.now()),')
functions={'tg-career-state':'tgDrawRecord','tg-eligibility':'buildTgCareerEligibility','tg-draw':'planTgDraw','academics':'academicSupport','transactions':'prepareWorldDraftForStoredCommit','game':'showGame progressionControls'}
def measure(s,n):
 m=re.search(r'(?m)^(export )?function '+n+r'\(',s)
 assert m,n
 return s[:m.start()]+(m[1] or '')+'function '+n+'(...args){const t=performance.now();try{return cv_'+n+'(...args)}finally{globalThis.phase26gPerf?.("'+n+'",t)}}\nfunction cv_'+n+'('+s[m.end():]
class H(SimpleHTTPRequestHandler):
 def log_message(self,*a):pass
 def do_GET(self):
  if self.path=='/codex.html':
   self.send_response(200);self.end_headers();return
  if self.path.startswith('/web/progress-worker.js'):
   self.send_response(200);self.send_header('Content-Type','text/javascript');self.end_headers()
   self.wfile.write(worker.encode()+b'\n'+Path(self.directory,'web/progress-worker.js').read_bytes());return
  path=self.path.split('?')[0]
  if path.startswith(('/web/','/src/runtime/')) and Path(path).stem in functions and path.endswith('.js'):
   s=Path(self.translate_path(path)).read_text()
   for n in functions[Path(path).stem].split():s=measure(s,n)
   self.send_response(200);self.send_header('Content-Type','text/javascript');self.end_headers();self.wfile.write(s.encode());return
  return super().do_GET()
init="""async key=>{
const {createCandidate}=await import('/src/player/creation.js'),{createCareerOpening}=await import('/src/runtime/opening.js');
const {createIndexedDBStorage}=await import('/src/storage/indexeddb.js'),{createStoredSession}=await import('/src/storage/session.js');
const db=createIndexedDBStorage({factory:indexedDB,namespace:'test',testId:'preview-no-events'});
const tab=await createStoredSession(db,1);
const w=createCareerOpening({candidate:createCandidate({seed:74,playerId:'teacher',schoolId:'school'}),seed:75,taipeiDate:'2026-11-06',difficulty:'normal',subject:'國文',careerKey:key});
await tab.initialize(w);await db.close();
}"""
end="""async ()=>{
const {createIndexedDBStorage}=await import('/src/storage/indexeddb.js'),{createStoredSession}=await import('/src/storage/session.js');
const db=createIndexedDBStorage({factory:indexedDB,namespace:'test',testId:'preview-no-events'});
const tab=await createStoredSession(db,1),s=await tab.export(),b=new TextEncoder().encode(s);
await db.close();
return {bytes:b.length,hash:Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',b)),x=>x.toString(16).padStart(2,'0')).join(''),heap:performance.memory.usedJSHeapSize,rows:yy.done.filter(r=>r.ops.length).map(({ops,t,arrived,parsed,elapsed,click,stages,ok,token})=>({ops,t,arrived,parsed,elapsed,click,stages,ok,g:token?.generation}))};
}"""
def run(v,num,limit):
 with tempfile.TemporaryDirectory(prefix='codex-'+v) as d,ThreadingHTTPServer(('127.0.0.1',0),functools.partial(H,directory=str(Path.cwd()/'dist'))) as srv:
  threading.Thread(target=srv.serve_forever,daemon=True).start()
  url='http://127.0.0.1:'+str(srv.server_port)
  c=pw.chromium.launch_persistent_context(d,executable_path='/usr/bin/chromium',args=['--no-sandbox','--enable-precise-memory-info'],service_workers='block')
  p=c.new_page();p.on('pageerror',lambda e:print(e));p.set_default_timeout(10000)
  p.goto(url+'/codex.html');p.evaluate(init,'19B-fixed-2');p.add_init_script(script=tap);p.add_init_script("window.codexFrames=[];window.cv=[];window.phase26gPerf=(n,t)=>cv.push([n,t,performance.now()]);document.addEventListener('click',()=>{let t=performance.now();requestAnimationFrame(()=>codexFrames.push([t,performance.now()-t]))},true)");p.goto(url)
  for action in ['slots','load:1']:p.locator('[data-action="'+action+'"]').first.click()
  actions=[];deadline=time.time()+15
  while time.time()<deadline:
   a=p.evaluate(select)
   if a and not a.get('frame'):
    actions.append([a['action'],a['t']]);deadline=time.time()+6
    if len(actions)>=limit:break
   elif a:break
   p.wait_for_timeout(15)
  p.wait_for_function('!yy.pending');p.wait_for_timeout(500)
  result=p.evaluate(end);print(v,num,len(actions),len(result["rows"]),[(r["g"],r["ops"]) for r in result["rows"] if "tg-career-draw" in r["ops"]],result["hash"][:10],flush=True)
  if len(actions)<limit:print(p.locator('body').inner_text()[:280])
  result.update(origin=p.evaluate("performance.timeOrigin"),main=p.evaluate("cv"),frames=p.evaluate("codexFrames"),actions=actions,chrome=c.browser.version);(output/('codex-'+v+str(num)+'.json')).write_text(json.dumps(result))
  assert len(actions)==limit and all(r['ok'] for r in result['rows'])
  c.close();srv.shutdown()
if __name__=="__main__":
 with sync_playwright() as pw:
  for i in range(2):
   run('short',i,76)
   r=json.loads((output/f'codex-short{i}.json').read_text())
   assert r['hash']=='b264a0d7b5e334a699f05e6e19deb913331154c0ddcadb67d6894e781b2ae5ef'
   assert [x['g'] for x in r['rows'] if x['click']['id']==56]==[36,37]
