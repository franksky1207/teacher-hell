"""Narrow local Chromium test of root service worker and renderer subclient pins.

Only tiny test resources are put into an isolated CacheStorage. Does not use or
write a world/save. Full candidate and formal source verification are separate.
"""
import hashlib
import json
import os
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from tempfile import TemporaryDirectory
from threading import Thread

from playwright.sync_api import Error, sync_playwright

repo = Path(__file__).resolve().parent.parent
source = repo / 'web/player-resource-sw.js'
with TemporaryDirectory(prefix='p25-root-scope-') as tmp:
    site = Path(tmp) / 'teacher-hell'
    sample = '<!doctype html><html lang="zh-Hant"><body>sample</body></html>'
    for sub in ('', 'preview', 'stories', 'studio'):
        d = site / sub
        d.mkdir(parents=True, exist_ok=True)
        (d / 'index.html').write_text(sample)
    (site/'player-resource-sw.js').write_text(source.read_text().replace(
        "const entryMode = 'preview';", "const entryMode = 'root';"))
    preview_current=source.read_bytes()
    preview_legacy=Path(os.environ['PLAYER_LEGACY_WORKER']).read_bytes() if 'PLAYER_LEGACY_WORKER' in os.environ else None
    if preview_legacy:
        assert preview_legacy!=preview_current
    (site/'preview/player-resource-sw.js').write_bytes(preview_legacy or preview_current)
    # Use the actual launcher function and its static module dependencies.
    launcher=site/'preview/web'
    launcher.mkdir()
    for name in ('player-download-ui.js','player-resource-store.js','player-resource-contract.js','player-resource-packs.js','device-profile.js'):
        (launcher/name).write_bytes((repo/'web'/name).read_bytes())
    sealed={
      'player-resource-sw.js':hashlib.sha256((site/'player-resource-sw.js').read_bytes()).hexdigest(),
      'preview/player-resource-sw.js':hashlib.sha256(preview_current).hexdigest(),
    }

    class Handler(SimpleHTTPRequestHandler):
        online = True
        def do_GET(self):
            if not self.online:
                # Force fetch rejection, not an HTTP error page.
                self.close_connection = True
                return
            return super().do_GET()
        def log_message(self, *_):
            pass

    server = ThreadingHTTPServer(('127.0.0.1', 0), partial(Handler,directory=tmp))
    Thread(target=server.serve_forever,daemon=True).start()
    root = f'http://127.0.0.1:{server.server_port}/teacher-hell/'
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=os.environ.get('CHROMIUM_BIN'),
            args=['--no-sandbox','--disable-dev-shm-usage'])
        context = browser.new_context()
        page = context.new_page()
        page.goto(root)
        ask = """async m=>await new Promise(resolve=>{
          const {port1,port2}=new MessageChannel();
          port1.onmessage=e=>{port1.close();resolve(e.data)};
          navigator.serviceWorker.controller.postMessage(m,[port2]);
        })"""
        legacy_guard = None
        if preview_legacy:
            preview=context.new_page()
            preview.goto(root+'preview/')
            preview.evaluate("""async()=>{const sw=navigator.serviceWorker;
              await sw.register('player-resource-sw.js');
              if(!sw.controller) await new Promise(r=>sw.addEventListener('controllerchange',r,{once:true}));
              const cache=await caches.open('teacher-hell-player-files-v1');
              await cache.put('../.player-cache/bootstrap/legacy-proof',new Response('retained bytes'));
            }""")
            # Prove the previous worker ignored the root window when deciding
            # whether the existing preview could clear the shared files.
            assert preview.evaluate(ask,{'type':'other-player-tabs'})['other'] is False
            (site/'preview/player-resource-sw.js').write_bytes(preview_current)

        page.evaluate("""async seal=>{
          const {installPlayerNavigationWorker} = await import('./preview/web/player-download-ui.js');
          const sw=navigator.serviceWorker;
          await installPlayerNavigationWorker({playerNavigationWorkers:seal},new URL('./',location.href),true);
          if(!sw.controller) await new Promise(r=>sw.addEventListener('controllerchange',r,{once:true}));
        }""",sealed)
        if preview_legacy:
            assert preview.evaluate(ask,{'type':'other-player-tabs'})['other'] is True
            assert preview.evaluate("""async()=>{
              const cache=await caches.open('teacher-hell-player-files-v1');
              return (await cache.match('../.player-cache/bootstrap/legacy-proof')).text();
            }""")=='retained bytes'
            legacy_guard=True
            preview.close()

        install = """async(id)=>{
            const cache=await caches.open('teacher-hell-player-files-v1');
            const marker=p=>new URL('.player-cache/'+p,location.href);
            const paths={};
            async function put(path,body,type){
              const arr=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(body));
              const digest=[...new Uint8Array(arr)].map(x=>x.toString(16).padStart(2,'0')).join('');
              paths[path]=digest;
              await cache.put(marker('sha256/'+digest),new Response(body,{headers:{'content-type':type}}));
            }
            const markerText=id[0];
            const pack='preview/releases/'+id+'/animation-player/';
            await put('index.html','<p>ROOT '+markerText,'text/html');
            await put('preview/index.html','<p>PREVIEW '+markerText,'text/html');
            await put('preview/test-renderer-data.txt',markerText,'text/plain');
            await put(pack+'program.js',"fetch('/teacher-hell/preview/test-renderer-data.txt').then(x=>x.text()).then(x=>{window.testRender=x});",'text/javascript');
            const record={manifest:{releaseId:id},paths};
            await cache.put(marker('release/'+id),Response.json(record));
            await cache.put(marker('active'),Response.json(record));
        }"""
        old,latest = 'a'*64,'b'*64
        page.evaluate(install,old)
        assert page.evaluate(ask,{'type':'pin-player-release','releaseId':old})['ok']
        page.evaluate(install,latest)
        body=b'transport bytes'
        transport='preview/player-packs/'+hashlib.sha256(body).hexdigest()+'.bin'
        (site/transport).parent.mkdir()
        (site/transport).write_bytes(body)
        (site/transport).with_name('not-a-pack.bin').write_bytes(body)
        assert page.evaluate("async p=>(await fetch(p)).text()",root+transport)==body.decode()
        assert page.evaluate("async p=>(await fetch(p)).status",root+'preview/player-packs/not-a-pack.bin')==503
        assert page.evaluate(ask,{'type':'describe-player-pin'})['releaseId']==old
        grant = page.evaluate(ask,{'type':'grant-career-animation-frame'})['token']
        frame_source = root+f'preview/releases/{old}/animation-player/program.js?career-frame='+grant
        Handler.online=False
        page.evaluate("""s=>{let frame=document.createElement('iframe');
          frame.id='sample-frame';
          frame.srcdoc='<script src="'+s+'"></'+'script>';
          document.body.append(frame);
        }""",frame_source)
        page.wait_for_function("document.querySelector('#sample-frame').contentWindow.testRender==='a'")
        bad_source = root+f'preview/releases/{latest}/animation-player/program.js?career-frame='+grant
        page.evaluate("""s=>{let frame=document.createElement('iframe');
          frame.id='bad-frame';
          frame.srcdoc='<script src="'+s+'"></'+'script>';
          document.body.append(frame);
        }""",bad_source)
        page.wait_for_function("document.querySelector('#bad-frame').contentDocument.readyState==='complete'")
        assert page.evaluate("document.querySelector('#bad-frame').contentWindow.testRender===undefined")

        assert page.evaluate("""async()=>{
          const r=await caches.open('teacher-hell-player-files-v1');
          return (await (await r.match('./.player-cache/active')).json()).manifest.releaseId;
        }""")==latest
        reopened=context.new_page()
        response=reopened.goto(root)
        assert response.from_service_worker and reopened.locator('body').inner_text()=='ROOT b'
        response=reopened.goto(root+'index.html')
        assert response.from_service_worker and reopened.locator('body').inner_text()=='ROOT b'
        response=reopened.goto(root+'preview/')
        assert response.from_service_worker and reopened.locator('body').inner_text()=='PREVIEW b'
        for tool in ('stories','studio'):
            probe=context.new_page()
            try:
                probe.goto(root+tool+'/',wait_until='domcontentloaded')
            except Error as error:
                assert 'net::ERR_' in str(error)
            else:
                raise AssertionError(f'{tool} must not substitute an offline player shell')
            finally:
                probe.close()
        Handler.online=True
        for tool in ('stories','studio'):
            probe=context.new_page()
            response=probe.goto(root+tool+'/')
            assert response.ok and not response.from_service_worker
            assert probe.locator('body').inner_text()=='sample'
            probe.close()
        print(json.dumps({'scope':root,'browser':browser.version,'rootOffline':True,'legacyGuardRetainedCache':legacy_guard,
          'previewOffline':True,'toolRoutesPassedThrough':True,'sealedPackPassthroughWithoutChangingPin':True,
          'olderAnimationSubclientKeptItsPin':True,'wrongReleaseGrantRejected':True,'activeReleaseUnchanged':True}))
        browser.close()
    server.shutdown()
