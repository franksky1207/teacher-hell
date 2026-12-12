"""Chromium smoke for the isolated V1 preview. This script never opens the player game."""
import os, json
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from threading import Thread
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright, expect

if local:=os.environ.get('NOTEBOOK_PREVIEW_DIRECTORY'):
 class QuietHandler(SimpleHTTPRequestHandler):
  def log_message(self,*args):pass
 server=ThreadingHTTPServer(('127.0.0.1',0),partial(QuietHandler,directory=local))
 Thread(target=server.serve_forever,daemon=True).start()
 url=f'http://127.0.0.1:{server.server_port}/notebook-preview/'
else:
 url=os.environ['NOTEBOOK_PREVIEW_URL']
assert urlsplit(url).path.endswith('/notebook-preview/')
options={'executable_path':os.environ.get('CHROMIUM_BIN'), 'args':['--no-sandbox','--disable-dev-shm-usage']}
if os.environ.get('NOTEBOOK_PROXY')=='1':
 options['proxy']={'server':os.environ['HTTPS_PROXY']}
 options['args'].append('--ignore-certificate-errors')
def action(page,key):
 return page.locator('button[data-action="'+key+'"]')
def tab(page,key):
 action(page,'notebook-tab:'+key).click()
 expect(page.locator('.phase20-notebook')).to_have_attribute('data-notebook-topic',key)
def no_overflow(page):
 box=page.locator('.phase20-notebook__content').evaluate(
  '(el)=>({panel:el.scrollWidth-el.clientWidth, root:document.documentElement.scrollWidth-innerWidth})')
 assert box['panel']<=1 and box['root']<=1,box
def png(page,n):
 out=os.environ.get('NOTEBOOK_SCREENSHOTS')
 if out:
  os.makedirs(out,exist_ok=True)
  page.screenshot(path=f'{out}/{n}.png',animations='disabled')
def read_storage(page):
 return page.evaluate('async()=>({idb:(await indexedDB.databases()).length,local:localStorage.length,session:sessionStorage.length,workers:(await navigator.serviceWorker.getRegistrations()).length,controlled:!!navigator.serviceWorker.controller})')
with sync_playwright() as pw:
 browser=pw.chromium.launch(**options)
 results=[]
 for width,height in [(1366,768),(1024,768),(393,852),(320,568)]:
  ctx=browser.new_context(viewport={'width':width,'height':height},has_touch=width<=1024,reduced_motion='reduce')
  page=ctx.new_page();errors=[];bad=[];requests=[];forbidden=[]
  page.on('pageerror',lambda exc:errors.append(str(exc)))
  page.on('response',lambda res:bad.append((res.status,res.url)) if res.status>=400 and 'favicon.ico' not in res.url else None)
  page.on('request',lambda req:requests.append(req.url))
  page.on('request',lambda req:forbidden.append(req.url) if any(f in urlsplit(req.url).path for f in ('/studio/','/animation-preview/','/stories/','progress-worker','resource-sw.js','/web/game.js')) else None)
  assert page.goto(url,wait_until='domcontentloaded',timeout=60000).status==200
  expect(page.get_by_role('tab')).to_have_count(6,timeout=60000)
  expect(page.locator('.notebook-student-portrait--art-ready')).to_be_visible(timeout=60000)
  expect(page.locator('.notebook-people .roster-list--cards > li')).to_have_count(40)
  assert (asset_initial:=len(set(q for q in requests if '.png' in q)))<40,asset_initial
  no_overflow(page)
  png(page,f'{width}-people')
  action(page,'notebook-roster-mode:list').click()
  expect(page.locator('.roster-list--list > li')).to_have_count(40)
  field=page.locator('[data-notebook-search=people]');field.fill('予禾');field.press('Tab')
  expect(page.locator('.roster-list--list > li')).to_have_count(1)
  page.locator('.notebook-person-relations > summary').click()
  expect(page.locator('.notebook-person-relations dt')).to_have_count(18)
  page.locator('.roster-heat > summary').click()
  expect(page.locator('.roster-heat .roster-values')).to_be_visible()
  action(page,'notebook-events-from-person:sample-1').click()
  expect(page.locator('.phase20-notebook')).to_have_attribute('data-notebook-topic','events')
  expect(page.locator('.phase20-log__entry').first).to_be_visible()
  page.locator('.notebook-original-detail summary').first.click()
  expect(page.locator('.notebook-original-detail[open]').first).to_contain_text('你的選擇')
  action(page,'notebook-log-mode:calendar').click()
  expect(page.locator('.phase20-log__days')).to_be_visible()
  page.locator('[data-journal-filter=person]').select_option('')
  expect(page.locator('.phase20-log__entry')).to_have_count(12)
  action(page,'notebook-log-page:2').click()
  expect(page.locator('.phase20-log__entry')).to_have_count(12)
  tab(page,'teacher')
  expect(page.locator('.teacher-record__radar svg')).to_be_visible()
  expect(page.locator('.teacher-record__states progress')).to_have_count(4)
  page.locator('.teacher-record__exact summary').click()
  expect(page.locator('.teacher-record__ability-values progress')).to_have_count(6)
  no_overflow(page);png(page,f'{width}-teacher')
  tab(page,'academics')
  expect(page.locator('.academic-visual-overview')).to_have_count(1)
  expect(page.locator('.academic-visual-charts svg').first).to_be_visible()
  expect(page.locator('.academic-exact-records')).to_contain_text('學期')
  tab(page,'classSummary')
  expect(page.locator('.class-summary-distribution svg')).to_be_visible()
  t=page.locator('.phase20-scroll-x')
  expect(t.locator('tbody tr')).to_have_count(40)
  if width<500:
   assert t.evaluate('(el)=>el.scrollWidth>el.clientWidth')
   assert t.evaluate('(el)=>{el.scrollLeft=80;return el.scrollLeft}')>0
  no_overflow(page)
  action(page,'notebook-summary-kind:gsat').click()
  expect(page.locator('.class-summary-overview')).to_contain_text('尚未公布')
  expect(page.locator('.phase20-scroll-x')).to_have_count(0)
  tab(page,'career')
  expect(page.locator('.notebook-journey__step')).to_have_count(6)
  expect(page.locator('.notebook-journey__step[data-stage-state=completed]')).to_have_count(2)
  expect(page.locator('.notebook-journey__step[data-stage-state=current]')).to_have_count(1)
  action(page,'notebook-career-stage:5').click()
  expect(page.locator('.notebook-term-hero')).to_contain_text('尚未完成')
  action(page,'notebook-career-mode:rating').click()
  expect(page.locator('.phase20-notebook__content')).to_contain_text('正式總評於終局後提供')
  page.locator('#preview-scenario').select_option('review')
  tab(page,'career')
  expect(page.locator('.notebook-readonly-badge')).to_have_text('完成槽唯讀')
  action(page,'notebook-career-mode:album').click()
  action(page,'notebook-album-person:sample-1').click()
  expect(page.locator('.phase20-album-preview canvas')).to_be_visible()
  expect(page.locator('.phase20-album li')).to_have_count(40)
  expect(page.locator('.phase20-notebook__content')).to_contain_text('無正式錄取資料')
  action(page,'notebook-career-mode:rating').click()
  expect(page.locator('.phase20-rating')).to_contain_text('總分：—')
  expect(page.locator('[data-action=ending-seal]')).to_have_count(0)
  page.locator('#preview-scenario').select_option('empty')
  tab(page,'events')
  expect(page.locator('.phase20-log__entry')).to_have_count(0)
  no_overflow(page)
  action(page,'notebook-tab:events').focus();page.keyboard.press('End')
  expect(action(page,'notebook-tab:career')).to_be_focused()
  bins=read_storage(page)
  assert not errors and not bad and not forbidden,(width,errors,bad,forbidden)
  assert bins=={'idb':0,'local':0,'session':0,'workers':0,'controlled':False},bins
  result={'width':width,'height':height,'sixTabs':True,'initialPortraitRequests':asset_initial,'storage':bins}
  results.append(result);print(json.dumps(result),flush=True);ctx.close()
 print(json.dumps({'chromium':browser.version,'url':url,'results':results}),flush=True)
 browser.close()
