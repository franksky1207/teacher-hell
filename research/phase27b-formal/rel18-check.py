"""Isolated two-release Chromium run. Never hosts on external interfaces."""
from urllib.request import urlopen, Request
from urllib.parse import quote
import collections,hashlib,json,mimetypes,os,re,sys,tempfile,threading,time
from pathlib import Path
from urllib.parse import unquote,urlsplit
from http.server import ThreadingHTTPServer,BaseHTTPRequestHandler
from playwright.sync_api import sync_playwright,expect
G=Path(sys.argv[1]);O=Path(os.environ['PLAYER_EVIDENCE'])
current=G/'work/27a-www/teacher-hell'
base={x['path']:x for x in json.loads(O.with_name('pages.inventory.json').read_bytes())['tree'] if x['type']=='blob'}
pools=[*(Path(p) for p in os.environ.get('PLAYER_OLD_POOLS','').split(os.pathsep) if p),current,G/'work/27a-site']
rids=['663cc8d9281e8544b887db6918e849c0b6437457828fe4402d1cf09ac8c45082','72d071ed755181b2b959cb130f3ae3c7f0529a671d40af40190a78c4636f14d0']
catalog=json.loads(Path(os.environ['PLAYER_LEGACY_CATALOG']).read_bytes())
assert catalog['releaseId']==rids[0]
def blob(b):return hashlib.sha1(f'blob {len(b)}\0'.encode()+b).hexdigest()
mapped={}
fallbackBudget=threading.BoundedSemaphore(4)
fallbackAttempts=set()
fallbackLock=threading.Lock()
def old_path(path):
 if path in mapped:return mapped[path]
 row=base.get(path)
 if not row:return None
 guesses=[path]
 if re.search(r'\.r-[0-9a-f]{16}\.',path):guesses.append(re.sub(r'\.r-[0-9a-f]{16}(?=\.)','',path))
 if path.startswith('preview/'):guesses += [p[8:] for p in guesses[:]]
 for pool in pools:
  for x in guesses:
   f=pool/x
   if f.is_file() and f.stat().st_size==row['size'] and blob(f.read_bytes())==row['sha']:
    mapped[path]=f
    return f
 # A bounded fallback: exact historical Git object by pinned commit and path,
 # byte size and blob SHA must both match. No fallback for paths absent from the tree.
 with fallbackLock:
  if path not in fallbackAttempts and len(fallbackAttempts)>=80:return None
  fallbackAttempts.add(path)
 try:
  remote='https://raw.githubusercontent.com/franksky1207/teacher-hell/a717b518a719916b0be8cad138861a30002d12b2/'+quote(path,safe='/')
  with fallbackBudget, urlopen(Request(remote,headers={'User-Agent':'isolated-release-check'}),timeout=10) as response:data=response.read(row['size']+1)
  if len(data)!=row['size'] or blob(data)!=row['sha']:return None
  recovered=G/'old-pin-fallback'/row['sha'];recovered.parent.mkdir(exist_ok=True)
  recovered.write_bytes(data);mapped[path]=recovered
  return recovered
 except OSError:return None
state={'release':0,'interrupt':False}
counts=collections.Counter();missing=set();result={'result':'incomplete','releases':rids,'cases':{},'oldFailures':[]}
def save():O.write_text(json.dumps(result,ensure_ascii=False,indent=2)+'\n')
class Handler(BaseHTTPRequestHandler):
 def log_message(self,*args):pass
 def do_GET(self):
  path=unquote(urlsplit(self.path).path)
  if not path.startswith('/teacher-hell/'):return self.send_error(404)
  path=path[len('/teacher-hell/'):]
  if path.endswith('/') or path=='':path+='index.html'
  mode=state['release']
  if state['interrupt'] and self.headers.get('Sec-Fetch-Mode')!='navigate' and (
      path.startswith('preview/resource-packs/') or
      (path.startswith('preview/') and path.endswith('.js') and path not in base and 'release-entry-' not in path and
       'player-resource-sw' not in path and 'player-download-ui' not in path and 'player-resource-contract' not in path and 'player-resource-store' not in path)):
   result['interruptedAsset']=path
   counts['interruption']+=1
   return self.send_error(503,'Injected update transfer interruption')
  if '..' in Path(path).parts:return self.send_error(404)
  f=current/path if mode and (current/path).is_file() else old_path(path)
  if not f:
   missing.add(path);return self.send_error(404)
  data=f.read_bytes(); n=len(data); part=None
  m=re.fullmatch(r'bytes=(\d+)-(\d*)',self.headers.get('Range',''))
  if m:
   start=int(m[1]);end=min(n-1,int(m[2])) if m[2] else n-1
   if not 0<=start<=end:return self.send_error(416)
   part=f'bytes {start}-{end}/{n}';data=data[start:end+1]
  self.send_response(206 if part else 200)
  self.send_header('Content-Type','text/javascript' if path.endswith('.js') else mimetypes.guess_type(path)[0] or 'application/octet-stream')
  self.send_header('Content-Length',str(len(data)));self.send_header('Cache-Control','no-cache')
  if part:self.send_header('Content-Range',part)
  self.end_headers()
  try:self.wfile.write(data)
  except (OSError,ConnectionError):pass
server=ThreadingHTTPServer(('127.0.0.1',0),Handler)
threading.Thread(target=server.serve_forever,daemon=True).start()
root=f'http://127.0.0.1:{server.server_port}/teacher-hell/'
def peek(page):
 try:return page.locator('body').inner_text(timeout=500)[:360]
 except: return None
def pin(page):return page.locator('html').get_attribute('data-release-id')
def ready(page,want):
 page.wait_for_function('(rid)=>document.documentElement.dataset.releaseId===rid',arg=want,timeout=150000)
 expect(page.locator('[data-action="slots"]')).to_be_visible(timeout=20000)
def slot(page):return page.locator('.ui4-slot-card')
def export_slot(page):
 c=slot(page).nth(1); d=c.locator('details')
 if d.get_attribute('open') is None:d.locator('summary').click()
 with page.expect_download(timeout=35000) as dl:c.locator('[data-action="export:2"]').click()
 return hashlib.sha256(dl.value.path().read_bytes()).hexdigest()
cache_js="""async()=>{const c=await caches.open('teacher-hell-player-files-v1');const root=new URL('/teacher-hell/',location.origin);
 const a=await c.match(new URL('.player-cache/active',root));const info=await a?.json();
 return {active:info?.manifest?.releaseId, keys:(await c.keys()).filter(r=>r.url.includes('/.player-cache/sha256/')).map(r=>r.url.split('/').at(-1)).sort()};}"""
try:
 with sync_playwright() as pw, tempfile.TemporaryDirectory(dir=os.environ['PLAYER_PROFILE_ROOT']) as profile:
  def launch():return pw.chromium.launch_persistent_context(profile,executable_path=os.environ['CHROMIUM_BIN'],viewport={'width':1366,'height':768},
       reduced_motion='reduce',accept_downloads=True,args=['--no-sandbox','--disable-gpu','--disable-dev-shm-usage'])
  ctx=launch()
  result['browser']=ctx.browser.version if ctx.browser else 'Chromium headless shell'
  p=ctx.new_page();p.on('dialog',lambda d:d.accept())
  p.goto(root+'preview/',wait_until='domcontentloaded',timeout=90000)
  result['stages']=['old-navigation'];save()
  try:p.locator('[data-start]').click(timeout=35000)
  except Exception:
   result['oldPageText']=peek(p);raise
  try:ready(p,rids[0])
  except Exception:
   result['oldPageText']=peek(p);raise
  prior=p.evaluate(cache_js);assert prior['active']==rids[0];assert len(prior['keys'])>1000, len(prior['keys'])
  result['cases']['full-old-device-download']={'active':prior['active'],'cachedDistinctDigests':len(prior['keys'])};save()
  p.locator('[data-action="slots"]').click();expect(slot(p)).to_have_count(3)
  assert slot(p).nth(1).locator('[data-action="load:2"]').count()==0
  d=slot(p).nth(1).locator('details'); d.locator('summary').click()
  with p.expect_file_chooser() as fc:slot(p).nth(1).locator('[data-action="import:2"]').click()
  fc.value.set_files(str(G/'short-v3.json'))
  expect(slot(p).nth(1).locator('[data-action="load:2"]')).to_be_visible(timeout=30000)
  before=export_slot(p)
  result['cases']['old-slot-present']={'slot':2,'exportSha256':before};save()
  ctx.close() # Reclaim the old player renderer; retain the same downloaded profile.
  ctx=launch()
  state.update(release=1,interrupt=True)
  update=ctx.new_page();update.goto(root+'preview/',wait_until='domcontentloaded')
  update.get_by_role('button',name='重新檢查並下載',exact=True).wait_for(timeout=90000)
  result['update']={'status':peek(update),'interruptedRequests':counts['interruption'],'pin':pin(update)};save()
  assert pin(update)!=rids[0] and counts['interruption']>0, result['update']
  state['interrupt']=False
  ctx.set_offline(True)
  blocked=ctx.new_page();blocked.goto(root+'preview/',wait_until='domcontentloaded')
  expect(blocked.locator('body')).to_contain_text('已有待完成的資源更新',timeout=30000)
  assert pin(blocked) is None
  before_activation=blocked.evaluate(cache_js);assert before_activation['active']==rids[0]
  assert set(prior['keys'])<=set(before_activation['keys'])
  result['cases']['offline-no-downgrade']={'interruptedRequests':counts['interruption'],'previousCacheStillActiveButNewTabBlocked':True};save()
  ctx.set_offline(False);state['interrupt']=False
  update.get_by_role('button',name='重新檢查並下載',exact=True).click()
  ready(update,rids[1])
  active=update.evaluate(cache_js)
  assert set(prior['keys'])<=set(active['keys'])
  update.locator('[data-action="slots"]').click()
  expect(slot(update)).to_have_count(3)
  assert slot(update).nth(0).locator('[data-action="load:1"]').count()==0
  assert slot(update).nth(2).locator('[data-action="load:3"]').count()==0
  assert export_slot(update)==before
  for path in ['stories/','studio/']:
   tab=ctx.new_page();response=tab.goto(root+path,wait_until='domcontentloaded')
   assert response and response.ok and not response.from_service_worker
   tab.wait_for_function('(r)=>document.documentElement.dataset.releaseId===r',arg=rids[1],timeout=25000)
  result['cases']['retry-with-old-cache-and-slots-intact']={'oldDigestsRetained':len(prior['keys']),'finalDigests':len(active['keys']),'slot2SHA256':before,'otherSlotsStillEmpty':True,'toolsNotIntercepted':True}
  result['result']='pass'
except Exception as ex:
 result['error']=(str(ex).splitlines() or [type(ex).__name__])[0];raise
finally:
 result['missingRequests']=sorted(missing)[:50];save();server.shutdown()
