"""Validate the changed notebook with a genuine local day-one save. No date progression."""
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from urllib.parse import urlsplit
import json,os
from playwright.sync_api import sync_playwright,expect
root=Path(__file__).resolve().parent.parent
base=Path(os.environ['NOTEBOOK_ENGINEERING_BUILD']).resolve()
assert (base/'manifest.json').is_file()
overlay={'web/'+name for name in ('game.js','phase20-notebook.js','phase20-notebook.css','phase20-people.js','phase20-journal.js',
 'phase20-career-view.js','notebook-teacher.js','notebook-rescue.js','notebook-academics.js','phase20-academics.js')}
class Handler(SimpleHTTPRequestHandler):
 def __init__(self,*a,**kw):super().__init__(*a,directory=base,**kw)
 def translate_path(self,path):
  name=urlsplit(path).path.lstrip('/')
  return str(root/name) if name in overlay else super().translate_path(path)
 def log_message(self,*a):pass
server=ThreadingHTTPServer(('127.0.0.1',0),Handler)
Thread(target=server.serve_forever,daemon=True).start()
url=f'http://127.0.0.1:{server.server_port}/'
snapshot="""async()=>{const {createIndexedDBStorage}=await import('/src/storage/indexeddb.js');
 const db=createIndexedDBStorage({factory:indexedDB,namespace:'test',testId:'preview-no-events'});
 try{const r=await db.read(1);const blob=new TextEncoder().encode(JSON.stringify(r.payload));
 return {token:r.token,day:r.payload?.world.position.date,tail:r.payload?.world.extensions['teacher-hell/world'].history.slice(-3).map(h=>h.type),sha:Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',blob))).map(x=>x.toString(16).padStart(2,'0')).join('')};}finally{await db.close();}}"""
with sync_playwright() as p:
 browser=p.chromium.launch(executable_path=os.environ.get('CHROMIUM_BIN'),args=['--no-sandbox','--disable-dev-shm-usage'])
 for width,height in ((1366,768),(393,852)):
  opt={'viewport':{'width':width,'height':height},'service_workers':'block'}
  if width<500:opt.update(is_mobile=True,has_touch=True,user_agent='Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Mobile Safari/604.1')
  ctx=browser.new_context(**opt);page=ctx.new_page();errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
  page.set_default_timeout(30000)
  def act(key):
   page.locator('button[data-action="'+key+'"]').click()
  page.goto(url)
  act('slots');act('new:1')
  page.locator('[name=teacher-surname]').fill('林');page.locator('[name=teacher-given-name]').fill('予書')
  act('teacher');act('subjects');act('subject:數學');act('review');act('create')
  expect(page.locator('.story-page-number')).to_have_text('1／5',timeout=60000)
  for i in range(2,6):
   page.locator('[data-story-action=next]').click()
   expect(page.locator('.story-page-number')).to_have_text(f'{i}／5',timeout=45000)
  page.locator('[data-story-action=finish]').click()
  expect(page.locator('button[data-action=notebook]')).to_be_visible(timeout=45000)
  # Ordinary first-day initialization may settle immediately after the final
  # narration page, before the notebook has even been opened.
  before=page.evaluate(snapshot)
  for _ in range(8):
   page.wait_for_timeout(400)
   expect(page.locator('.operation-status')).to_have_count(0)
   steady=page.evaluate(snapshot)
   if steady==before:break
   before=steady
  else:raise AssertionError('opening did not settle into a stable v3 token')
  act('notebook')
  expect(page.locator('.notebook--v1 [role=tab]')).to_have_count(6,timeout=30000)
  act('notebook-tab:people')
  roster=page.locator('.roster-list--cards .roster-card-person')
  expect(roster).to_have_count(40,timeout=30000)
  roster.first.click()
  expect(page.locator('.notebook-student-portrait--art-ready')).to_be_visible(timeout=45000)
  expect(page.locator('.notebook-person-recent')).to_contain_text('尚無已揭露')
  for tab in ('academics','classSummary','events','career','teacher'):
   act('notebook-tab:'+tab)
   expect(page.locator('.notebook--v1')).to_have_attribute('data-notebook-topic',tab,timeout=30000)
   if tab=='classSummary':
    act('notebook-summary-term:2027:spring')
    term=page.locator('[data-action="notebook-summary-term:2027:spring"]')
    expect(term).to_have_text('高一下')
    expect(term).to_have_attribute('aria-pressed','true')
   assert page.evaluate('document.documentElement.scrollWidth<=innerWidth+1')
  page.get_by_role('dialog',name='筆記本').get_by_role('button',name='關閉',exact=True).click()
  after=page.evaluate(snapshot)
  assert before==after and before['day']=='2026-07-20' and not errors,(before,after,errors)
  print(json.dumps({'browser':browser.version,'viewport':[width,height],'realDayOne':before['day'],'sixTabs':True,
   'sameSaveToken':True,'samePayloadSHA256':True,'pageErrors':errors}),flush=True)
  ctx.close()
 browser.close()
