"""Small isolation proof using real media with a reduced, synthetic release seal.

Run: CHROMIUM_BIN=/path/to/chromium python scripts/verify-studio-shared-media-browser.py
Does not claim a full download or use a player save.
"""
import hashlib,json,os,threading
from pathlib import Path
from http.server import BaseHTTPRequestHandler,ThreadingHTTPServer
from playwright.sync_api import sync_playwright
repo=Path(__file__).resolve().parent.parent
student='preview/web/assets/characters/students/student-001/student-001-full-sheet-uniform-summer.png'
npc='preview/web/assets/characters/adults/adult-young-male-01.png'
cal='preview/web/portrait-calibration.json'
pins=['three-page-release.json','preview/manifest-fixture.json','stories/data/index.json','stories/formal-data/index.json','stories/p-data/index.json']
fixtures={k:('test-only '+k).encode() for k in pins}
background='preview/web/assets/backgrounds/desktop/school-classroom-day.webp'
mobile='preview/web/assets/backgrounds/mobile/school-classroom-day.webp'
school='preview/web/assets/music/school.ogg'
home='preview/web/assets/music/home.ogg'
for p in (student,npc,cal,background,mobile,school,home):fixtures[p]=(repo/p.removeprefix('preview/')).read_bytes()
categories={student:'student',npc:'npc',cal:'calibration',background:'background',mobile:'background',school:'music',home:'music'}
rows=[dict(path=p,size=len(b),sha256=hashlib.sha256(b).hexdigest(),category=categories.get(p,'module'),background=('desktop' if p==background else 'mobile' if p==mobile else 'all'),required=True,dependencies=[]) for p,b in fixtures.items()]
manifest=dict(schema='player-resources/1',releaseId='1'*64,sourceCommit='2'*40,files=rows)
dig={r['path']:r['sha256'] for r in rows}
release=dict(releaseId=manifest['releaseId'],sourceCommit=manifest['sourceCommit'],commonSHA256=dig[pins[0]],moduleManifest=pins[1],moduleManifestSHA256=dig[pins[1]],tgBaseIndexSHA256=dig[pins[2]],tgIndexSHA256=dig[pins[3]],pIndexSHA256=dig[pins[4]])
events=[]
class Handler(BaseHTTPRequestHandler):
 def log_message(self,*a): pass
 def do_GET(self):
  ct='text/html'; name=self.path.split('?')[0].removeprefix('/project/')
  if name=='studio/':
   b=b'<meta charset=utf-8><base href="../preview/"><main id="area"></main>'
  elif name in fixtures:
   b=fixtures[name]; ct='image/png' if name.endswith('.png') else 'image/webp' if name.endswith('.webp') else 'audio/ogg' if name.endswith('.ogg') else 'application/json'
   if name in categories: events.append([self.path,len(b)])
  else:
   f=repo/name.removeprefix('preview/')
   if not f.is_file():self.send_error(404);return
   b=f.read_bytes();ct='text/javascript'
  self.send_response(200);self.send_header('Content-Type',ct);self.send_header('Content-Length',str(len(b)));self.send_header('Cache-Control','public,max-age=3600');self.end_headers()
  try:self.wfile.write(b)
  except (BrokenPipeError,ConnectionResetError):pass
server=ThreadingHTTPServer(('127.0.0.1',0),Handler);threading.Thread(target=server.serve_forever,daemon=True).start()
with sync_playwright() as p:
 browser=p.chromium.launch(executable_path=os.environ.get('CHROMIUM_BIN'),args=['--no-sandbox','--disable-dev-shm-usage'])
 context=browser.new_context()
 page=context.new_page();page.goto(f'http://127.0.0.1:{server.server_port}/project/studio/')
 page.evaluate('''async ([manifest,release])=>{
  const root=new URL('../',document.baseURI);
  const s=await import('./web/player-resource-store.js');
  const cache=await caches.open(s.CACHE);
  await s.createResourceStore({root,cache,device:{}}).install(manifest);
  const read=s.createSharedAssetReader({projectRoot:root,sealedRelease:release});
  window.metrics={reads:0,hits:0};
  window.read=async(...args)=>{metrics.reads++;const v=await read(...args);if(v)metrics.hits++;return v};
 }''',[manifest,release])

 events.clear()
 page.evaluate("""async()=>{
  const {mountSceneBackground}=await import('./web/scene-background.js');
  const {BACKGROUND_ENTRIES}=await import('./web/background-scenes.js');
  let area=document.querySelector('#area');
  const entry=BACKGROUND_ENTRIES.find(e=>e.filename==='school-classroom-day.webp');
  if(!entry)throw Error(BACKGROUND_ENTRIES.slice(0,4).map(e=>e.filename));
  window.mountBg=()=>mountSceneBackground(area,entry,{preview:true,readAsset:read});
  await mountBg();
  const {mountStoryPortraits}=await import('./web/story-portraits.js');
  area.innerHTML='<div class="story-actor"><canvas data-story-portrait="student-001"></canvas></div><div class="story-actor"><canvas data-story-adult="adult-young-male-01"></canvas></div>';
  await mountStoryPortraits(area,{readAsset:read});
  const {MusicPlayer}=await import('./web/music-player.js');
  window.player=new MusicPlayer({store:null,readAsset:read});
  player.setVolume(.02);
 }""")
 assert page.locator('.story-actor--art-ready').count()==2
 assert page.locator('#area').get_attribute('data-scene-asset')=='ready'
 page.locator('body').click(position={'x':5,'y':6})
 page.wait_for_function("player.active?.audio.src.startsWith('blob:') && player.active.audio.currentTime>0")
 page.evaluate("player.select('home')")
 page.wait_for_function("player.active?.key==='home' && player.active.audio.src.startsWith('blob:') && player.active.audio.currentTime>0")
 page.evaluate("player.setEnabled(false)")
 assert page.evaluate("player.active.audio.paused")
 assert not events,events
 installed=page.evaluate('metrics')
 context.set_offline(True)
 page.evaluate("mountBg()")
 assert page.locator('#area').get_attribute('data-scene-asset')=='ready'
 context.set_offline(False)
 page.evaluate("async()=>{const s=await import('./web/player-resource-store.js');await caches.delete(s.CACHE)}")
 page.evaluate("mountBg()")
 assert page.locator('#area').get_attribute('data-scene-asset')=='ready'
 assert len(events)==1 and events[0][1]==len(fixtures[background]),events
 print(json.dumps(dict(chromium=browser.version,installed=installed,installedBytes=0,
   played=['school','home'],stopped=True,offlineBg=True,
   missingFallbackRequests=events,metrics=page.evaluate('metrics')),indent=2))
