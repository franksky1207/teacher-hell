"""Focused 21-D source-browser test (run from repository root).
Requires Python Playwright and Chromium. Set CHROMIUM_BIN to a local executable.
Fixtures use a fresh browser profile; no deployed site or player's saves.
"""
import subprocess, threading, http.server, json, os
from playwright.sync_api import sync_playwright
fixture=subprocess.check_output(['node','--input-type=module','-e',"""
import {daily} from './test/support/rescue-cards.js';
import {createSave} from './src/storage/format.js';
const {opening,closed}=daily(4,1,false);
console.log(JSON.stringify([createSave(opening,opening),createSave(closed,opening)]));
"""], text=True)
class Handler(http.server.SimpleHTTPRequestHandler):
 def do_GET(self):
  if self.path=='/': self.path='/web/index.html'
  return super().do_GET()
 def log_message(self,*args): pass
server=http.server.ThreadingHTTPServer(('127.0.0.1',0),Handler)
threading.Thread(target=server.serve_forever,daemon=True).start()
url=f'http://127.0.0.1:{server.server_port}'
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM_BIN'),args=['--no-sandbox'])
 for width,height,mobile in [(1366,768,False),(690,650,False),(1024,430,False),(393,852,True),(320,568,True),(360,410,True)]:
  if os.environ.get("PHASE21D_WIDTHS") and str(width) not in os.environ["PHASE21D_WIDTHS"].split(","): continue
  ctx=b.new_context(viewport={'width':width,'height':height}, is_mobile=mobile,has_touch=mobile, user_agent='Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/537.36 Safari/537.36' if mobile else None)
  p=ctx.new_page()
  inset_test=mobile and width==393 and os.environ.get('PHASE21D_SAFE_AREA')=='1'
  if inset_test:
   cdp=ctx.new_cdp_session(p)
   cdp.send('Emulation.setSafeAreaInsetsOverride',{'insets':{'top':47,'bottom':34,'left':8,'right':8}})
  p.goto(url,wait_until='domcontentloaded')
  p.evaluate("""async fixtures=>{
   const {createIndexedDBStorage}=await import('/src/storage/indexeddb.js');
   const s=createIndexedDBStorage({factory:indexedDB,namespace:'test',testId:'preview-no-events'});
   for(const i of [0,1])await s.write(i+1,fixtures[i],null);
   await s.close();
  }""",json.loads(fixture))
  def action(name): return p.locator('[data-action='+json.dumps(name,ensure_ascii=False)+']').first
  def load(slot):
   p.reload(wait_until='domcontentloaded')
   action('slots').click()
   action('load:'+str(slot)).click()
  def nextpage(): p.locator('[data-story-action="next"]').click()
  load(1)
  n=p.locator('[data-phase21d-narration]')
  n.wait_for()
  nextpage()
  p.locator('.story-page-number').get_by_text('2／5',exact=True).wait_for()
  load(1)
  p.locator('.story-page-number').get_by_text('2／5',exact=True).wait_for()
  nextpage()
  added=p.get_by_text('接下來的三年，你將擔任這 40 名學生的導師。',exact=True)
  added.wait_for()
  p.locator('.story-page-number').get_by_text('3／5',exact=True).wait_for()
  assert p.locator('.story-reader').evaluate('el=>el.scrollWidth<=el.clientWidth')
  load(1)
  p.locator('.story-page-number').get_by_text('3／5',exact=True).wait_for()
  added.scroll_into_view_if_needed()
  assert added.is_visible()
  nextpage(); nextpage()
  p.locator('.story-page-number').get_by_text('5／5',exact=True).wait_for()
  assert p.locator('[data-story-action="finish"]').bounding_box()['y']+44<=height+1
  p.locator('[data-story-action="finish"]').click()
  n.wait_for(state='detached')
  load(2)
  card=p.locator('.rescue-dialog')
  card.get_by_text('教師狀態提醒').wait_for()
  if inset_test:
   insets=p.locator('.rescue-layer').evaluate("el=>[getComputedStyle(el).paddingTop,getComputedStyle(el).paddingBottom]")
   assert insets==['47px','34px'],insets
   print('PASS safe-area',insets,flush=True)
  actual=card.evaluate("""el=>({bounds:el.getBoundingClientRect().toJSON(),bg:getComputedStyle(el).backgroundColor,color:getComputedStyle(el).color})""")
  box=actual['bounds']; assert box['width']<=561 and box['x']>=0 and box['y']>=0 and box['bottom']<=height+1
  assert actual['bg'] in ['rgb(26, 41, 64)','rgba(26, 41, 64, 1)'],actual
  assert p.locator('main').get_attribute('inert') is not None
  def count(token): action('rescue-open').get_by_text(token,exact=False).wait_for(state='attached')
  count('20／20')
  if not mobile:
   p.keyboard.press('Shift+Tab'); assert p.evaluate("document.activeElement.dataset.action")=='rescue-dismiss'
   p.keyboard.press('Tab'); assert p.evaluate("document.activeElement.dataset.action")=='rescue-select'
   p.keyboard.press('Escape')
  else: action('rescue-dismiss').tap()
  card.wait_for(state='detached')
  load(2); action('rescue-open').wait_for(); assert not card.count()
  if mobile: action('rescue-open').tap()
  else: action('rescue-open').click()
  assert card.locator('.rescue-choice').evaluate("el=>getComputedStyle(el).gridTemplateColumns.split(' ').length")==2
  target=action('rescue-use:熱忱')
  assert target.bounding_box()['height']>=44
  if mobile: target.tap()
  else: target.click()
  card.locator('[data-rescue-use-copy]').get_by_text('有些日子',exact=False).wait_for()
  p.keyboard.press('Escape'); assert card.locator('[data-rescue-use-copy]').count()==1
  load(2)
  card.locator('[data-rescue-use-copy]').wait_for()
  count('19／20')
  action('rescue-card-ack').click()
  action('rescue-use:情緒').wait_for()
  action('rescue-use:情緒').click()
  action('rescue-card-ack').wait_for()
  count('18／20')
  if evidence:=os.environ.get('PHASE21D_SCREENSHOTS'):
   os.makedirs(evidence,exist_ok=True)
   p.screenshot(path=os.path.join(evidence,f'21d-{width}x{height}.png'))
  action('rescue-card-ack').click()
  action('rescue-dismiss').click()
  card.wait_for(state='detached')
  action('notebook').click()
  p.get_by_text('救命卡紀錄',exact=True).click()
  p.get_by_text('持有 18 張・累計使用 2 張',exact=False).wait_for()
  action('notebook-tab:events').click()
  p.locator('.notebook--v1').get_by_text('使用救命卡',exact=False).first.wait_for()
  assert p.evaluate('document.documentElement.scrollWidth<=innerWidth+1')
  if mobile and width==393:
   p.set_viewport_size({'width':852,'height':393})
   p.get_by_role('heading',name='請轉回直式').wait_for()
  print('PASS',width,height,'mobile' if mobile else 'desktop',actual['bg'],actual['color'],flush=True)
  ctx.close()
 b.close()
server.shutdown()
