"""Optional WPE WebKit cold-entry check of an already sealed local Pages tree.
This intentionally does not perform another ~700 MB full-device download.
Set PLAYER_SITE_DIR and, if needed, WEBKIT_BIN (MiniBrowser or pw_run.sh).
"""
import json
import os
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from urllib.parse import urlsplit
from playwright.sync_api import expect, sync_playwright

root = Path(os.environ['PLAYER_SITE_DIR']).resolve()
meta = json.loads((root/'teacher-hell/three-page-release.json').read_text())
assert meta.get('runtimePinned') is True
release = meta['releaseId']

class Handler(SimpleHTTPRequestHandler):
    def __init__(self,*args,**kwargs):
        super().__init__(*args,directory=root,**kwargs)
    def log_message(self,*_):
        pass

server=ThreadingHTTPServer(('127.0.0.1',0),Handler)
Thread(target=server.serve_forever,daemon=True).start()
base=f'http://127.0.0.1:{server.server_port}/teacher-hell/'
try:
    with sync_playwright() as p:
        browser=p.webkit.launch(executable_path=os.environ.get('WEBKIT_BIN'))
        ctx=browser.new_context(viewport={'width':1366,'height':768})
        page=ctx.new_page()
        errors,not_found=[],[]
        page.on('pageerror',lambda e:errors.append(str(e)))
        page.on('response',lambda r:not_found.append(r.url) if r.status>=400 and not urlsplit(r.url).path.endswith('/favicon.ico') else None)
        same={}
        for entry in ('','preview/'):
            with page.expect_response(lambda response: response.url==base+'preview/release.json' and response.ok,
                                      timeout=65000) as announcement:
                page.goto(base+entry,wait_until='domcontentloaded')
                expect(page.get_by_role('button',name='確認下載',exact=True)).to_be_visible(timeout=65000)
            # The app's DOM version mark is intentionally set after downloading
            # and launching the pinned player. This tests the actual cold gate,
            # not a completed download: verify the declaration the gate read.
            assert announcement.value.json()['releaseId']==release
            assert page.locator('script[src*="release-entry-"]').get_attribute('src').endswith('release-entry-'+release[:16]+'.js')
            same['root' if not entry else 'preview']=True
        page.goto(base+'stories/#G0904',wait_until='domcontentloaded')
        expect(page.locator('#story-content')).to_contain_text('進步五名',timeout=55000)
        expect(page.locator('html')).to_have_attribute('data-release-id',release)
        same['stories']=True
        page.goto(base+'studio/',wait_until='domcontentloaded')
        expect(page.locator('.studio-art .art-preview')).to_be_visible(timeout=55000)
        expect(page.locator('html')).to_have_attribute('data-release-id',release)
        same['studio']=True
        assert not errors and not not_found,(errors,not_found)
        print(json.dumps({'engine':'WPE WebKit','version':browser.version,'releaseId':release,
                          'sameReleaseColdEntries':same,'pageErrors':errors,
                          'scope':'cold roots and tools only; no full download'},ensure_ascii=False),flush=True)
        ctx.close()
        browser.close()
finally:
    server.shutdown()
