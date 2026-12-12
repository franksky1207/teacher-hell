"""Exercise a real two-release local Pages preview and inject one damaged file.
No real saves, deployment, or title/version identifiers in the player UI.
"""
import json
import os
import tempfile
import threading
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlsplit

from playwright.sync_api import expect, sync_playwright

roots = [Path(os.environ[k]).resolve() for k in ('PLAYER_RELEASE_A','PLAYER_RELEASE_B')]
release = [json.loads((root/'teacher-hell/preview/release.json').read_text())['releaseId'] for root in roots]
assert release[0] != release[1]
state = {'release':0,'damage':False,'damageHits':0,'secondBackgrounds':0}
class Handler(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args,directory=roots[state['release']],**kwargs)
    def do_GET(self):
        path=urlsplit(self.path).path
        if state['release']==1 and '/assets/backgrounds/' in path:
            state['secondBackgrounds']+=1
        if (state['damage'] and path=='/teacher-hell/preview/index.html') or (
          state.get('indexDamage') and path=='/teacher-hell/stories/formal-data/index.json'):
            if not state.get('indexDamage'): state['damageHits']+=1
            actual=(roots[1]/path.lstrip('/')).read_bytes()
            damaged=bytes([actual[0]^1])+actual[1:]
            self.send_response(200)
            self.send_header('Content-Type','text/html')
            self.send_header('Content-Length',str(len(damaged)))
            self.end_headers()
            self.wfile.write(damaged)
            return
        super().do_GET()
    def log_message(self,*args):
        pass

server=ThreadingHTTPServer(('127.0.0.1',0),Handler)
threading.Thread(target=server.serve_forever,daemon=True).start()
url='http://127.0.0.1:'+str(server.server_port)+'/teacher-hell/preview/'
home=lambda page:page.get_by_role('button',name='導師生涯指南',exact=True)
async_pin="""async()=> (await (await fetch('./release.json',{cache:'no-store'})).json()).releaseId"""
evidence={}
try:
    with sync_playwright() as p, tempfile.TemporaryDirectory(prefix='phase24-update-',dir=os.environ.get('PLAYER_PROFILE_ROOT')) as profile:
        context=p.chromium.launch_persistent_context(profile,executable_path=os.environ['CHROMIUM_BIN'],
            viewport={'width':1366,'height':768},args=['--no-sandbox','--disable-dev-shm-usage'])
        first=context.new_page()
        first.goto(url,wait_until='domcontentloaded')
        first.get_by_role('button',name='確認下載').click(timeout=45000)
        expect(home(first)).to_be_visible(timeout=160000)
        assert first.evaluate(async_pin)==release[0]
        state.update(release=1,damage=True)
        update=context.new_page()
        update.goto(url,wait_until='domcontentloaded')
        expect(update.locator('[data-status]')).to_contain_text('檔案校驗失敗',timeout=90000)
        assert not update.locator('html').get_attribute('data-release-id')
        assert state['damageHits']==3
        assert first.evaluate(async_pin)==release[0]
        # A new offline window must not silently run the prior release now.
        context.set_offline(True)
        blocked=context.new_page()
        blocked.goto(url,wait_until='domcontentloaded')
        expect(blocked.locator('body')).to_contain_text('已有待完成的資源更新')
        assert not blocked.locator('html').get_attribute('data-release-id')
        blocked.close()
        assert first.evaluate(async_pin)==release[0]
        context.set_offline(False)
        state['damage']=False
        update.get_by_role('button',name='重新檢查並下載',exact=True).click()
        expect(home(update)).to_be_visible(timeout=95000)
        assert update.evaluate(async_pin)==release[1]
        assert first.evaluate(async_pin)==release[0]
        assert state['secondBackgrounds']==0,state
        # Stale index injected at discovery is not usable by a new tab; the
        # current pinned player is unaffected. The server stays local.
        state['indexDamage']=True
        stale=context.new_page()
        stale.goto(url,wait_until='domcontentloaded')
        expect(stale.locator('#app')).to_contain_text('索引與共用來源不符',timeout=30000)
        assert update.evaluate(async_pin)==release[1]
        state['indexDamage']=False
        stale.reload(wait_until='domcontentloaded')
        expect(home(stale)).to_be_visible(timeout=45000)
        evidence=dict(mixedIndexRejected=True,initialRelease=release[0],updatedRelease=release[1],
            rejectedBadBytes=True,oldWindowPinned=True,offlineKnownUpdateBlocked=True,
            repairedAndSwitched=True,retryCount=state['damageHits'],backgroundRedownloads=state['secondBackgrounds'])
        context.close()
finally:
    server.shutdown()
Path(os.environ.get('PLAYER_EVIDENCE','/tmp/phase24-update.json')).write_text(json.dumps(evidence,indent=2))
print(json.dumps(evidence,indent=2))
