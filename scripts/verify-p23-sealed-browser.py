"""Run the P-23 true release-upgrade gate against two local Pages trees.
P23_OLD_SITE=<parent of teacher-hell/> P23_NEW_SITE=<parent of teacher-hell/>
P23_SUCCESS_V3=<legal completed-private-slot V3> CHROMIUM_BIN=<executable>
Optional PLAYER_PROFILE_ROOT provides disk space for the browser cache.
This script never contacts production and doesn't operate on player saves.
"""
import os,re,json,tempfile,socket,time
from pathlib import Path
from threading import Thread
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright,expect
old=Path(os.environ['P23_OLD_SITE']).resolve()
new=Path(os.environ['P23_NEW_SITE']).resolve()
oldseal=json.loads((old/'teacher-hell/three-page-release.json').read_text())
newseal=json.loads((new/'teacher-hell/three-page-release.json').read_text())
media=next(iter(newseal['privateTimeAssets'].values()))
bad_path='/teacher-hell/'+media['path']
state={'new':False,'damage':False,'hits':0,'wire':True,'backgrounds':0,'privateFetch':0}
class H(SimpleHTTPRequestHandler):
 def __init__(self,*a,**k):super().__init__(*a,directory=new if state['new'] else old,**k)
 def log_message(self,*a):pass
 def do_GET(self):
  if not state['wire']:
   self.close_connection=True
   try:self.connection.shutdown(socket.SHUT_RDWR)
   except OSError:pass
   return
  path=urlsplit(self.path).path
  if state['new'] and '/assets/backgrounds/' in path:state['backgrounds']+=1
  if state['new'] and path.startswith('/teacher-hell/preview/private-time/'):state['privateFetch']+=1
  if state['damage'] and path==bad_path:
   b=(new/path.lstrip('/')).read_bytes()
   b=b[:12]+bytes([b[12]^1])+b[13:];state['hits']+=1
   self.send_response(200);self.send_header('Content-Type','image/webp');self.send_header('Content-Length',str(len(b)));self.end_headers()
   try:self.wfile.write(b)
   except OSError:pass
   return
  try:return super().do_GET()
  except OSError:pass
server=ThreadingHTTPServer(('127.0.0.1',0),H);Thread(target=server.serve_forever,daemon=True).start()
url=f'http://127.0.0.1:{server.server_port}/teacher-hell/'
fixture=Path(os.environ['P23_SUCCESS_V3']).resolve()
def contains(p,s,t=60000):expect(p.locator('body')).to_contain_text(s,timeout=t)
def ready(p,release,t=180000):
 expect(p.get_by_role('button',name='導師生涯指南',exact=True)).to_be_visible(timeout=t)
 assert p.locator('html').get_attribute('data-release-id')==release
async_cache="""async keys=>{
 const c=await caches.open('teacher-hell-player-files-v1');
 return await Promise.all(keys.map(async k=>{const r=await c.match(new URL('/teacher-hell/.player-cache/'+k,location.href));return r?await r.json():null;}));
}"""
async_pin="""async()=> (await (await fetch('./release.json',{cache:'no-store'})).json()).releaseId"""
def click(p,k):p.locator('[data-action="'+k+'"]').first.click(timeout=45000)
p23tab=lambda p:p.get_by_role('tab',name='私人時間動畫',exact=True)
def app_import(p):
 click(p,'slots');slot=p.locator('.ui4-slot-card').first;btn=slot.locator('[data-action="import:1"]')
 if not btn.is_visible():slot.locator('summary').click()
 with p.expect_file_chooser() as ff:btn.click()
 ff.value.set_files(str(fixture))
 expect(p.get_by_text('存檔匯入成功',exact=True)).to_be_visible(timeout=60000)
 p.locator('[data-action="close"]').first.press('Enter')
with sync_playwright() as pw,tempfile.TemporaryDirectory(prefix='p23-d-',dir=os.environ.get('PLAYER_PROFILE_ROOT')) as profile:
 ctx=pw.chromium.launch_persistent_context(profile,executable_path=os.environ.get('CHROMIUM_BIN'),viewport={'width':1280,'height':800},args=['--no-sandbox','--disable-dev-shm-usage','--disable-features=CalculateNativeWinOcclusion','--disk-cache-size=10485760'])
 ctx.add_init_script("try{localStorage.setItem('teacher-hell:daily-animation-enabled:v1','false')}catch{}")
 errors=[]
 ctx.on('page',lambda page:page.on('pageerror',lambda e:errors.append(str(e))))
 ctx.on("page",lambda page:page.on("dialog",lambda prompt:(print("dialog",prompt.type,prompt.message,flush=True),prompt.accept())))
 p=ctx.new_page();p.goto(url,wait_until='domcontentloaded')
 print('old page',flush=True)
 p.get_by_role('button',name='確認下載').click(timeout=50000)
 p.wait_for_function("document.querySelector('[data-progress]')?.value > 0",timeout=60000)
 p.get_by_role('button',name='暫停',exact=True).click(timeout=10000)
 contains(p,'已暫停',45000);p.close()
 oldpage=ctx.new_page();oldpage.goto(url,wait_until='domcontentloaded')
 oldpage.get_by_role('button',name='繼續下載').click(timeout=60000)
 ready(oldpage,oldseal['releaseId']);app_import(oldpage)
 print('old install pause/resume + legal V3 imported',flush=True)
 state.update(new=True,damage=True)
 p=ctx.new_page();p.goto(url,wait_until='domcontentloaded')
 try:
  expect(p.get_by_role('button',name=re.compile('更新並進入遊戲|確認.*下載|繼續下載'))).to_be_visible(timeout=15000)
  p.get_by_role('button',name=re.compile('更新並進入遊戲|確認.*下載|繼續下載')).click()
 except AssertionError:pass
 contains(p,'檔案校驗失敗',140000)
 assert state['hits']>=1
 active,pending=p.evaluate(async_cache,['active','pending'])
 assert active['manifest']['releaseId']==oldseal['releaseId'] and pending['releaseId']==newseal['releaseId']
 assert oldpage.evaluate(async_pin)==oldseal['releaseId']
 assert state['backgrounds']==0
 print('damaged new WebP rejected; old page pinned',state,flush=True)
 state['damage']=False
 p.get_by_role('button',name='重新檢查並下載',exact=True).click(timeout=65000)
 ready(p,newseal['releaseId']);assert oldpage.evaluate(async_pin)==oldseal['releaseId']
 active,previous,pending=p.evaluate(async_cache,['active','previous','pending'])
 assert len(newseal['privateTimeAssets'])==339 and all(row['path'] in active['paths'] for row in newseal['privateTimeAssets'].values())
 assert len(newseal['privateTimeModules'])==16 and all(path in active['paths'] for path in newseal['privateTimeModules'])
 assert previous['releaseId']==oldseal['releaseId'] and pending is None and state['backgrounds']==0
 print('new install resumed and no background redownloads',state,flush=True)
 studio=ctx.new_page();studio.goto(url+'studio/',wait_until='domcontentloaded')
 expect(p23tab(studio)).to_be_visible(timeout=60000)
 reader=ctx.new_page();reader.goto(url+'stories/',wait_until='domcontentloaded')
 expect(reader.locator('html')).to_have_attribute('data-release-id',newseal['releaseId'],timeout=45000)
 assert studio.locator('html').get_attribute('data-release-id')==newseal['releaseId']
 reader.close();studio.bring_to_front()
 # Open hosted Studio after game download and go offline before first P-23 module request.
 state['wire']=False;ctx.set_offline(True)
 p23tab(studio).click(timeout=45000)
 expect(studio.locator('canvas[aria-label="私人時間動畫"]')).to_be_visible(timeout=35000)
 studio.wait_for_function('document.querySelector(\'canvas[aria-label="私人時間動畫"]\').width===1600',timeout=45000)
 assert not studio.get_by_text('缺少已驗證的動畫資源讀取器').count()
 studio.close()
 offline=ctx.new_page();offline.goto(url,wait_until='domcontentloaded');ready(offline,newseal['releaseId'],50000)
 click(offline,'slots');click(offline,'load:1')
 expect(offline.get_by_role('button',name='隨機事件',exact=True)).to_be_visible(timeout=50000)
 offline.get_by_role('button',name='隨機事件',exact=True).click()
 expect(offline.get_by_role('button',name='觀看動畫',exact=True)).to_be_visible(timeout=35000)
 offline.reload(wait_until='domcontentloaded');ready(offline,newseal['releaseId'],50000)
 click(offline,'slots');click(offline,'load:1')
 expect(offline.get_by_role('button',name='觀看動畫',exact=True)).to_be_visible(timeout=35000)
 offline.get_by_role('button',name='觀看動畫',exact=True).click()
 expect(offline.get_by_role('button',name='繼續遊戲',exact=True)).to_be_visible(timeout=35000)
 offline.get_by_role('button',name='繼續遊戲',exact=True).click()
 expect(offline.get_by_role('button',name='進入下一天',exact=True)).to_be_visible(timeout=35000)
 assert not offline.get_by_role('button',name='隨機事件',exact=True).count()
 assert not errors,errors
 print(json.dumps({'old':oldseal['releaseId'],'new':newseal['releaseId'],'verifiedAssets':len(newseal['privateTimeAssets']),'modules':len(newseal['privateTimeModules']),'wire':state,'threePages':True,'offlineStudio':True,'offlineFormalReload':True,'errors':errors}),flush=True)
 ctx.close()
