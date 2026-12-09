"""Isolated Chromium + native IndexedDB, using authentic 20-E v3 saves.

First: npm run build; FAILURE_FILE=/tmp/20e-failed.json node scripts/verify-20e-failure.mjs
Then: python scripts/verify-20e-special-avg-browser.py /tmp/20e-failed.json
Transfer variant: pass avg-out-page0.json.gz or avg-in-page0.json.gz from the
real timeline fixture (CAPTURE_AVG=1) and --kind out or --kind in.
Requires Python Playwright Chromium, or set CHROMIUM_BIN to an installed executable.
"""
import argparse,functools,gzip,hashlib,http.server,threading,json,os
from pathlib import Path
from playwright.sync_api import sync_playwright
parser=argparse.ArgumentParser(description=__doc__)
parser.add_argument('fixture',type=Path)
parser.add_argument('--kind',choices=('failure','out','in'),default='failure')
parser.add_argument('--width',type=int,choices=(390,1280),default=1280)
parser.add_argument('--build',type=Path,default=Path('dist'))
args=parser.parse_args()
fixture=args.fixture.read_bytes()
class Quiet(http.server.SimpleHTTPRequestHandler):
 def log_message(self,*a): pass
 def do_GET(self):
  if self.path!='/__20e_fixture.json': return super().do_GET()
  self.send_response(200)
  self.send_header('Content-Type','application/json')
  if args.fixture.suffix=='.gz': self.send_header('Content-Encoding','gzip')
  self.send_header('Content-Length',str(len(fixture)))
  self.end_headers()
  self.wfile.write(fixture)
server=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Quiet,directory=args.build))
threading.Thread(target=server.serve_forever,daemon=True).start()
# Send save bytes directly from the isolated localhost server to the worker.
# CDP need only transfer small assertions, not two copies of the entire save.
call='''async input=>{
 const data=input.importFixture?{slot:1,import:await (await fetch('/__20e_fixture.json')).blob(),expectedToken:null}:input;
 return new Promise((resolve,reject)=>{
  const w=new Worker('./web/progress-worker.js',{type:'module'});
  w.onmessage=async ({data})=>{
   w.terminate();
   if(!data.blob)return resolve(data);
   const {world}=JSON.parse(await data.blob.text());
   const history=world.extensions['teacher-hell/world'].history;
   resolve({position:world.position,records:history.filter(r=>['school-movement-check','phase20-avg-finish'].includes(r.type)).map(r=>({type:r.type,id:r.id,at:r.at,data:r.data}))});
  };
  w.onerror=e=>reject(e.message);w.postMessage(data);
 });
}'''
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.environ.get('CHROMIUM_BIN'),args=['--no-sandbox','--disable-dev-shm-usage'])
 page=b.new_page(viewport={'width':args.width,'height':844 if args.width==390 else 800}, is_mobile=args.width==390, has_touch=args.width==390); errors=[];page.on('pageerror',lambda e:errors.append(str(e)));page.on('dialog',lambda d:d.accept() if d.type=='confirm' else (errors.append(d.message),d.dismiss()))
 page.set_default_timeout(45000)
 page.goto(f'http://127.0.0.1:{server.server_port}/')
 assert page.evaluate(call,{'importFixture':True})['ok']
 def act(a): page.locator(f'[data-action="{a}"]').click()
 def show(i):
  page.get_by_text(f'{i}／10',exact=True).wait_for()
  root=page.locator('#app[data-scene-asset="ready"]')
  root.wait_for()
  if args.kind=='failure':
   scene='school-classroom-dusk' if i<=5 else 'school-teachers-office-day'
  elif args.kind=='out':
   scene='school-classroom-day' if i<=6 else 'school-classroom-dusk'
  else: scene='school-classroom-day'
  assert scene in root.get_attribute('style')
  art=page.locator('.story-actor--art-ready')
  if (args.kind=='out' and 4<=i<=6) or (args.kind=='in' and 4<=i<=10):
   art.wait_for()
   assert art.count()==1
  else: assert page.locator('canvas[data-story-portrait]').count()==0
 def flip(a): page.locator(f'[data-story-action="{a}"]').click()
 act('continue');show(1)
 title={'out':'空下來的座位','in':'新的名字','failure':'未能走完的學期'}[args.kind]
 page.get_by_role('heading',name=title,exact=True).wait_for()
 identity=page.locator('[data-phase20-avg] > header p')
 if args.kind=='out': assert '座號' in identity.inner_text()
 if args.kind=='in': assert identity.count()==0
 while page.get_by_text('4／10',exact=True).count()==0:
  current=int(page.locator('.story-page-number').inner_text().split('／')[0]);flip('next');show(current+1)
 if args.kind=='in':
  assert '新同學介紹' in identity.inner_text() and '新座號：' in identity.inner_text()
 page.reload();act('continue');show(4)
 flip('previous');show(3)
 for i in range(4,11):flip('next');show(i)
 flip('finish')
 evidence={'chromium':b.version,'kind':args.kind,'width':args.width,'fixtureSha256':hashlib.sha256(fixture).hexdigest(),
           'pages':10,'reloadAt':4,'previous':True}
 if args.kind=='failure':
  page.get_by_role('heading',name='本學期未能完成').wait_for()
  page.get_by_text('歸零項目：精神').wait_for()
  act('home');act('continue');page.get_by_role('heading',name='本學期未能完成').wait_for()
  act('phase20-retry');page.get_by_text('新版生涯開局已保存',exact=True).wait_for()
  exp=page.evaluate(call,{'slot':1,'export':True})
  assert exp['position']['date']=='2026-07-20'
  evidence.update(homeRetained=True,retryRestored=exp['position']['date'])
 else:
  page.get_by_text('新版生涯開局已保存',exact=True).wait_for()
  page.reload();act('continue');page.get_by_text('新版生涯開局已保存',exact=True).wait_for()
  exp=page.evaluate(call,{'slot':1,'export':True})
  assert exp['position']==json.loads(gzip.decompress(fixture) if args.fixture.suffix=='.gz' else fixture)['world']['position']
  records=exp['records']
  source=[row for row in records if row['type']=='school-movement-check' and row['at']['date']==exp['position']['date'] and row['data']['direction']==args.kind]
  assert len(source)==1
  assert sum(row['type']=='phase20-avg-finish' and row['data']['sourceId']==source[0]['id'] for row in records)==1
  evidence.update(completed=True,reloadAfterComplete=True,date=source[0]['at']['date'])
 assert not errors,errors
 print(json.dumps(evidence,ensure_ascii=False))
 b.close()
server.shutdown()
