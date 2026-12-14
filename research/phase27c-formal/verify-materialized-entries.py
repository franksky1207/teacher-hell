from pathlib import Path
from playwright.sync_api import sync_playwright,expect
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from functools import partial
from threading import Thread
import os,json
site=Path(os.environ['PLAYER_SITE_DIR'])
release=json.loads((site/'teacher-hell/three-page-release.json').read_text())['releaseId']
class Handler(SimpleHTTPRequestHandler):
 def log_message(self,*a):pass
with ThreadingHTTPServer(('127.0.0.1',0),partial(Handler,directory=str(site))) as host,sync_playwright() as pw:
 Thread(target=host.serve_forever,daemon=True).start()
 base=f'http://127.0.0.1:{host.server_port}/teacher-hell/'
 browser=pw.chromium.launch(executable_path=os.environ['CHROMIUM_BIN'],args=['--no-sandbox','--disable-gpu'])
 rows={}; errors={}
 for path in ('','preview/','stories/','studio/'):
  ctx=browser.new_context(viewport={'width':1280,'height':800})
  tab=ctx.new_page(); tab.set_default_timeout(17000)
  try:
   link=base+path+('#G0904' if path=='stories/' else '')
   resp=tab.goto(link,wait_until='domcontentloaded',timeout=20000);assert resp.ok
   if path in ('','preview/'):
    expect(tab.locator('[data-start]')).to_be_visible()
    assert not tab.locator('[data-start]').is_disabled()
    w=tab.evaluate('''async()=>{ const regs=await navigator.serviceWorker.getRegistrations();return regs.map(r=>({scope:new URL(r.scope).pathname,active:r.active?.state})); }''')
    assert any(x['scope']==('/teacher-hell/'+path) and x['active']=='activated' for x in w),w
    rows[path or '/']={'startup':'正式下載介面可操作，未開始全量下載','workers':w}
   else:
    tab.wait_for_function('(r)=>document.documentElement.dataset.releaseId===r',arg=release,timeout=17000)
    assert not resp.from_service_worker and not tab.evaluate('!!navigator.serviceWorker.controller')
    if path=='stories/':expect(tab.locator('#story-content')).to_contain_text('進步五名',timeout=17000)
    else:expect(tab.locator('.studio-art .art-preview')).to_be_visible()
    rows[path]={'contentVisible':True,'releaseId':release,'playerWorkerIntercepted':False}
  except Exception as e:errors[path or '/']=str(e).replace(base,'<isolated-site>/')[:600]
  finally:ctx.close()
 print(json.dumps({'browser':browser.version,'releaseId':release,'paths':rows,'errors':errors,'noInstall':True},ensure_ascii=False,indent=2))
 browser.close()
 if errors:raise SystemExit(1)
