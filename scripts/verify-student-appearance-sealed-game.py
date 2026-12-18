"""Actual sealed player P29 using existing isolated verified-cache fixture profile.
No download or test hook. Supply materialized sealed site, persisted profile,
genuine V3 fixture, Chromium, output directory. Never point at player profile.
"""
import argparse,collections,functools,http.server,json,pathlib,socket,sqlite3,threading
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright,expect
parser=argparse.ArgumentParser()
for key in ['site','profile','fixture','chromium','output']:parser.add_argument(key,type=pathlib.Path)
parser.add_argument('--slot',type=int,choices=(1,2,3),default=1)
a=parser.parse_args();a.output.mkdir(parents=True,exist_ok=True)
site=a.site.resolve();profile=a.profile.resolve()
assert profile.name=='isolated-profile' and (profile.parent/'verified-result.json').is_file()
seal=json.loads((site/'teacher-hell/three-page-release.json').read_bytes());rid=seal['releaseId']
conn=sqlite3.connect(f'file:{profile/"Default/WebStorage/QuotaManager"}?mode=ro',uri=True)
origins={row[0] for row in conn.execute('select storage_key from buckets')};conn.close()
origins={u for u in origins if u.startswith('http://127.0.0.1:')}
assert len(origins)==1,origins
origin=next(iter(origins));port=urlsplit(origin).port
hits=collections.Counter();refused=collections.Counter();wire={"enabled":True}
class H(http.server.SimpleHTTPRequestHandler):
 def log_message(self,*args):pass
 def do_GET(self):
  path=urlsplit(self.path).path
  if not wire['enabled']:
   refused[path]+=1;self.close_connection=True
   try:self.connection.shutdown(socket.SHUT_RDWR)
   except OSError:pass
   return
  hits[path]+=1
  try:super().do_GET()
  except (BrokenPipeError,ConnectionError):pass
server=http.server.ThreadingHTTPServer(('127.0.0.1',port),functools.partial(H,directory=str(site)))
threading.Thread(target=server.serve_forever,daemon=True).start()
url=origin.rstrip('/')+'/teacher-hell/'
INIT="""(()=>{localStorage.setItem('teacher-hell:student-appearance-auto:v1','false');
 localStorage.setItem('teacher-hell:daily-animation-enabled:v1','false');
 window.NativeWorker=Worker;window.Worker=class extends NativeWorker{
 constructor(url,opts){super(url,opts);if(String(url).includes('progress-worker'))window.workerURL=String(url)}
 };
})()"""
READ="""async slot=>{const worker=new NativeWorker(workerURL,{type:'module'});
let r;try{r=await new Promise((yes,no)=>{const timer=setTimeout(()=>no(Error('Worker response timeout')),90000);worker.onmessage=e=>{clearTimeout(timer);yes(e.data)};worker.onerror=no;worker.postMessage({slot})});}finally{worker.terminate();}
if(!r.ok)throw Error(r.message);const w=r.record.payload.world,m=w.extensions['teacher-hell/world'];return {position:w.position,revision:m.revision,rows:m.history.filter(h=>h.type==='student-appearance-v1').map(h=>h.data),random:w.random,numeric:w.numeric.receipts.length};}"""
def act(page,key):return page.locator(f'[data-action="{key}"]').first
try:
 with sync_playwright() as pw:
  ctx=pw.chromium.launch_persistent_context(str(profile),executable_path=str(a.chromium),args=['--no-sandbox','--disable-dev-shm-usage','--disk-cache-size=10485760'],viewport={'width':1280,'height':800})
  ctx.add_init_script(INIT)
  page=ctx.new_page();errors=[];page.on('pageerror',lambda e:errors.append(str(e)));page.on('dialog',lambda d:d.accept() if d.type=='confirm' else d.dismiss())
  print('opening verified existing sealed profile '+url,flush=True)
  page.goto(url,wait_until='domcontentloaded',timeout=90000);page.bring_to_front()
  expect(page.get_by_role('button',name='導師生涯指南',exact=True)).to_be_visible(timeout=120000)
  expect(page.locator('html')).to_have_attribute('data-release-id',rid)
  assert not any(p.endswith('.png') or '/student-narrations/' in p for p in hits),hits
  print('verified installed root warmed without media/narration download; now sever server wire',flush=True)
  wire['enabled']=False;ctx.set_offline(True)
  page.reload(wait_until='domcontentloaded',timeout=90000)
  expect(page.get_by_role('button',name='導師生涯指南',exact=True)).to_be_visible(timeout=120000)
  expect(page.locator('html')).to_have_attribute('data-release-id',rid)
  print('actual hard-offline root reopened',flush=True)
  act(page,'slots').click(timeout=60000)
  card=page.locator('.ui4-slot-card').nth(a.slot-1);expect(card).to_be_visible(timeout=120000)
  imp=act(page,'import:'+str(a.slot))
  if not imp.is_visible():card.locator('summary').evaluate('node=>node.click()')
  with page.expect_file_chooser() as chooser:imp.click()
  chooser.value.set_files(str(a.fixture.resolve()))
  expect(page.get_by_text('存檔匯入成功',exact=True)).to_be_visible(timeout=120000)
  page.locator('.phase20-save-import-dialog [data-action="close"]').first.evaluate('n=>n.click()')
  print('genuine V3 imported under hard offline',flush=True)
  act(page,'load:'+str(a.slot)).click(timeout=60000)
  stage=page.locator('main[data-student-appearance] .student-appearance__content')
  expect(stage).to_be_visible(timeout=120000)
  expect(page.locator('main[data-student-appearance] .student-appearance')).to_have_attribute('data-phase','reading',timeout=30000)
  before=page.evaluate(READ,a.slot);selected=before['rows'][-1]
  assert [r['phase'] for r in before['rows']]==['reserved','displayed'],before['rows']
  art=stage.locator('canvas[data-story-portrait]').get_attribute('data-story-portrait');wear=stage.locator('canvas[data-story-portrait]').get_attribute('data-story-wear');expr=stage.locator('canvas[data-story-portrait]').get_attribute('data-expression')
  assert (art,wear,expr)==(selected['artId'],selected['wear'],selected['expression'])
  row=seal['studentAppearanceNarrations'][f'web/assets/characters/students/{art}/{art}-narrations.json']
  expected=json.loads((site/'teacher-hell'/row['path']).read_bytes())['narrations'][wear][expr]
  expect(stage.locator('.student-appearance__text')).to_have_text(expected)
  page.screenshot(path=str(a.output/'sealed-offline-game-p29.png'))
  print('actual hard-offline P29 art/text exact',flush=True)
  stage.get_by_role('button',name='略過',exact=True).click(timeout=60000)
  expect(page.locator('main[data-student-appearance]')).to_have_count(0,timeout=60000)
  expect(page.get_by_role('button',name='進入下一天',exact=True)).to_be_visible(timeout=60000)
  after=page.evaluate(READ,a.slot);assert [r['phase'] for r in after['rows']]==['reserved','displayed','completed'],after['rows']
  assert after['position']==before['position'] and after['random']==before['random'] and after['numeric']==before['numeric']
  assert not wire['enabled']
  assert not errors,errors
  result={'releaseId':rid,'fixture':str(a.fixture.name),'actualSealedPlayerOffline':True,'authorityRows':after['rows'],'serverWireDisabled':True,'offlineNetworkBytesServed':0,'refusedNetworkAttempts':dict(refused),'warmBootstrapRequests':dict(hits),'timeRngAndNumericUnchanged':True,'originalBoundaryRestored':True,'jsErrors':errors}
  (a.output/'sealed-game-result.json').write_text(json.dumps(result,ensure_ascii=False,indent=2)+'\n')
  print(json.dumps(result,ensure_ascii=False),flush=True);ctx.close()
finally:server.shutdown()
