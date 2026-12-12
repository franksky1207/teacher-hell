"""Local Chromium acceptance for the real Pages-layout player resource gate."""
import json
import os
import time
import tempfile
import subprocess
import socket
from threading import Thread
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlsplit, unquote

from playwright.sync_api import sync_playwright, expect

wire={'online':True}
entry=os.environ.get('PLAYER_ENTRY','preview')
assert entry in ('root','preview')

if 'PLAYER_SITE_DIR' in os.environ:
    class FixtureHTTP(SimpleHTTPRequestHandler):
        def __init__(self,*args,**kwargs):
            super().__init__(*args,directory=os.environ['PLAYER_SITE_DIR'],**kwargs)
        def do_GET(self):
            if not wire['online']:
                self.close_connection=True
                try: self.connection.shutdown(socket.SHUT_RDWR)
                except OSError: pass
                return
            super().do_GET()
        def log_message(self,*args): pass
    server=ThreadingHTTPServer(('127.0.0.1',0),FixtureHTTP)
    Thread(target=server.serve_forever,daemon=True).start()
    URL=f'http://127.0.0.1:{server.server_port}/teacher-hell/'+('' if entry=='root' else 'preview/')
else:
    URL=os.environ['PLAYER_URL']
assert urlsplit(URL).hostname in ('localhost', '127.0.0.1', '::1')
evidence = {'entry':entry}
if entry=='root': assert urlsplit(URL).path.endswith('/teacher-hell/')

with sync_playwright() as p, tempfile.TemporaryDirectory(prefix='player-profile-', dir=os.environ.get('PLAYER_PROFILE_ROOT')) as profile:
    context = p.chromium.launch_persistent_context(profile, executable_path=os.environ.get('CHROMIUM_BIN'),
        viewport={'width': 1366, 'height': 768}, args=['--no-sandbox', '--disable-dev-shm-usage'])
    version = context.browser.version if context.browser else ''

    page = context.new_page()
    errors, network = [], []
    context.on('response', lambda r: network.append((r.status, unquote(urlsplit(r.url).path), r.from_service_worker)))
    page.on('pageerror', lambda err: errors.append(str(err)))
    page.goto(URL, wait_until='domcontentloaded')
    expect(page.locator('.player-download')).to_be_visible(timeout=45000)
    assert not page.locator('html').get_attribute('data-release-id')
    expect(page.locator('[data-description]')).to_contain_text('本次需補')
    before = time.monotonic()
    page.get_by_role('button', name='確認下載').click()
    expect(page.locator('[data-progress]')).to_be_visible(timeout=60000)
    page.wait_for_function("document.querySelector('[data-progress]').value > 0", timeout=60000)
    page.get_by_role('button', name='暫停').click()
    expect(page.locator('[data-status]')).to_contain_text('已暫停', timeout=60000)
    partial = page.evaluate("""async () => {
       const store = await caches.open('teacher-hell-player-files-v1');
       return (await store.keys()).filter(k => k.url.includes('/sha256/')).length;
    }""")
    assert partial > 0
    page.close()
    page = context.new_page()
    page.on('pageerror', lambda err: errors.append(str(err)))
    page.goto(URL, wait_until='domcontentloaded')
    page.get_by_role('button', name='繼續下載').click(timeout=60000)
    page.wait_for_function("document.documentElement.dataset.releaseId || document.querySelector('[data-start]')?.hidden === false", timeout=160000)
    assert page.locator('html').get_attribute('data-release-id'), page.locator('[data-status]').text_content()
    expect(page.get_by_role('button', name='導師生涯指南', exact=True)).to_be_visible(timeout=70000)
    info = page.evaluate("""async () => {
       const store = await caches.open('teacher-hell-player-files-v1');
       const root = new URL('../', document.baseURI);
       const active = await (await store.match(new URL('.player-cache/active',root))).json();
       const paths = Object.keys(active.paths);
       const byPath = new Map(active.manifest.files.map(f => [f.path, f]));
       return {releaseId: active.manifest.releaseId, count:paths.length,
               bytes:paths.reduce((sum,path) => sum+byPath.get(path).size, 0),
               expected: active.manifest.files.filter(f=>f.background==='desktop').length,
               desktop: paths.filter(p=>p.includes('/backgrounds/desktop/')).length,
               mobile: paths.filter(p=>p.includes('/backgrounds/mobile/')).length};
    }""")
    if entry=='root':
        assert info['releaseId']==page.locator('html').get_attribute('data-release-id')
        assert page.evaluate("navigator.serviceWorker.controller?.scriptURL") == URL+'player-resource-sw.js'
        assert page.evaluate("document.baseURI") == URL+'preview/'
        assert page.url == URL and page.locator('link[rel=canonical]').get_attribute('href').endswith('/teacher-hell/')
        for area in ('stories','studio'):
            tool=context.new_page()
            tool.on('pageerror',lambda err: errors.append(str(err)))
            response=tool.goto(URL+area+'/',wait_until='domcontentloaded')
            assert response and response.ok and not response.from_service_worker,area
            tool.wait_for_function("document.documentElement.dataset.releaseId",timeout=45000)
            assert tool.locator('html').get_attribute('data-release-id')==info['releaseId']
            assert not tool.locator('html').get_attribute('data-release-error'),area
            # Tools still load shared files via HTTP and cannot request a
            # player's verified renderer pin from the root-scope worker.
            assert tool.evaluate("async(url)=>(await fetch(url,{cache:'no-store'})).ok",URL+'preview/release.json')
            assert tool.evaluate("""async()=>{const sw=navigator.serviceWorker.controller;
              if(!sw)return true;
              return new Promise(resolve=>{const {port1,port2}=new MessageChannel();
               setTimeout(()=>{port1.close();resolve(true)},300);
               port1.onmessage=()=>{port1.close();resolve(false)};
               sw.postMessage({type:'grant-career-animation-frame'},[port2]);});
            }"""),area
            tool.close()
        alternate=context.new_page()
        alternate.goto(URL+'preview/',wait_until='domcontentloaded')
        expect(alternate.get_by_role('button',name='導師生涯指南',exact=True)).to_be_visible(timeout=45000)
        assert alternate.locator('html').get_attribute('data-release-id')==info['releaseId']
        alternate.get_by_role('button',name='選擇存檔',exact=True).click()
        expect(alternate.locator('.ui4-slot-card--empty')).to_have_count(3)
        evidence['rootCoexistence']={'rootURL':page.url,'runtimeBase':page.evaluate("document.baseURI"),
          'previewSameRelease':True,'toolsNetworkNavigationsAndNoPlayerPin':True}
        alternate.close()
    assert info['desktop'] == info['expected'] > 0 and info['mobile'] == 0
    assert not errors, errors
    assert not [entry for entry in network if entry[0] >= 400 and not entry[1].endswith('/favicon.ico')], network[-25:]
    assert any(sw and '/preview/web/game.' in req for status,req,sw in network if status == 200)
    assert not [req for status,req,sw in network if '/backgrounds/mobile/' in req]
    evidence.update(info, pausedFiles=partial, durationSeconds=round(time.monotonic()-before, 2),
                    browser=version, runtimeFromCache=True, errors=errors)
    page.reload(wait_until='domcontentloaded')
    expect(page.get_by_role('button', name='導師生涯指南', exact=True)).to_be_visible(timeout=45000)
    assert not page.locator('.player-download').count()
    evidence['sameVersionReload'] = True
    page.get_by_role('button', name='選擇存檔', exact=True).click()
    expect(page.locator('.ui4-slot-card--empty')).to_have_count(3, timeout=45000)
    assert not errors, errors
    evidence['workerReadThreeSlots'] = True
    if os.environ.get('PLAYER_TEST_SETTINGS') == '1':
        fixture = json.loads(subprocess.check_output(['node','--input-type=module','-e', '''
          import {daily} from './test/support/rescue-cards.js';
          import {createSave} from './src/storage/format.js';
          const {opening}=daily(4,1,false);
          console.log(JSON.stringify(createSave(opening,opening)));
        '''], text=True))
        snap = """async fixture=>{
          const origin = new URL('../', document.baseURI);
          const cache = await caches.open('teacher-hell-player-files-v1');
          const current = await (await cache.match(new URL('.player-cache/active',origin))).json();
          async function module(base){
            const path = Object.keys(current.paths).find(p=>p===base+'.js'||p.startsWith(base+'.r-'));
            return import(new URL(path,origin));
          }
          const {createIndexedDBStorage} = await module('preview/src/storage/indexeddb');
          const {rememberNames,readNameMemory} = await module('preview/src/storage/name-memory');
          const namespace = 'test:three-page-formal-integrated-v1';
          const db = createIndexedDBStorage({factory:indexedDB, namespace:'test',testId:'three-page-formal-integrated-v1'});
          if(fixture){
            for(const i of [1,2,3]) await db.write(i,fixture,null);
            await rememberNames({factory:indexedDB,namespace,names:['驗收姓名']});
            localStorage.setItem('teacher-hell:avg-text:v1','large');
          }
          const summaries = [];
          for(const i of [1,2,3]){
            const {token,payload} = await db.read(i);
            const appearance=payload.world.numeric.evolution.world.registry.profiles;
            summaries.push({token,appearance:Object.values(appearance).map(p=>p.appearance??null)});
          }
          await db.close();
          return {summaries,names:await readNameMemory({factory:indexedDB,namespace}),
                  preference:localStorage.getItem('teacher-hell:avg-text:v1')};
        }"""
        original = page.evaluate(snap,fixture)
        page.goto(URL,wait_until='domcontentloaded')
        page.get_by_role('button',name='設定',exact=True).click()
        expect(page.locator('[data-resource-status]')).to_contain_text('資源齊全',timeout=30000)
        page.get_by_role('button',name='驗證及修復').click()
        expect(page.locator('[data-resource-status]')).to_contain_text('通過校驗',timeout=90000)
        other = context.new_page()
        other.goto(URL,wait_until='domcontentloaded')
        expect(other.get_by_role('button',name='導師生涯指南',exact=True)).to_be_visible(timeout=45000)
        page.on('dialog',lambda d:d.accept())
        page.get_by_role('button',name='清除本機遊戲資源').click()
        expect(page.locator('[data-resource-status]')).to_contain_text('請先關閉其他遊戲分頁')
        assert page.evaluate(snap,None)==original
        other.close()
        page.get_by_role('button',name='清除本機遊戲資源').click()
        expect(page.get_by_role('button',name='確認下載')).to_be_visible(timeout=45000)
        assert not page.locator('html').get_attribute('data-release-id')
        page.get_by_role('button',name='確認下載').click()
        expect(page.get_by_role('button',name='導師生涯指南',exact=True)).to_be_visible(timeout=160000)
        assert page.evaluate(snap,None)==original
        evidence['resourceSettings']={'verified':True,'blockedWithSecondTab':True,
           'explicitRedownload':True,'threeV3Saves':True,'appearanceNamesAndPreferences':True}
    if os.environ.get('PLAYER_TEST_OFFLINE') == '1':
        assert 'PLAYER_SITE_DIR' in os.environ, 'Offline acceptance needs a hard-disabled local HTTP origin'
        wire['online']=False
        context.close()
        context = p.chromium.launch_persistent_context(profile, executable_path=os.environ.get('CHROMIUM_BIN'),
            viewport={'width':1366,'height':768},args=['--no-sandbox','--disable-dev-shm-usage'])
        context.set_offline(True)
        page=context.new_page()
        page.on('pageerror',lambda err:errors.append(str(err)))
        context.on('response',lambda r:network.append((r.status,unquote(urlsplit(r.url).path),r.from_service_worker)))
        offline_start=len(network)
        page.goto(URL,wait_until='domcontentloaded')
        try:
            expect(page.get_by_role('button',name='導師生涯指南',exact=True)).to_be_visible(timeout=20000)
        except Exception:
            print('COLD OFFLINE DIAGNOSTIC',page.locator('body').inner_text()[:700],network[offline_start:][-25:],errors,flush=True)
            raise
        assert page.locator('html').get_attribute('data-release-id')==info['releaseId']
        page.get_by_role('button',name='導師生涯指南',exact=True).click()
        expect(page.locator('#career-guide-heading')).to_have_text('生涯與難度')
        reads=page.evaluate("""async()=>{
          const root=new URL('../',document.baseURI);
          const cache=await caches.open('teacher-hell-player-files-v1');
          const {paths}=await (await cache.match(new URL('.player-cache/active',root))).json();
          async function module(base){return import(new URL(Object.keys(paths).find(p=>p===base+'.js'||p.startsWith(base+'.r-')),root));}
          const {tgCareerStory}=await module('preview/src/runtime/tg-career-catalog');
          const {loadTGCareerAvg}=await module('preview/web/tg-career-view');
          const {pCareerStoryMetadata}=await module('preview/src/runtime/p-career-state');
          const {loadPCareerStory}=await module('preview/web/p-career-view');
          const tg=[];
          for(const id of ['T1-023','G0904']){
            const m=tgCareerStory(id);
            const result=await loadTGCareerAvg(document.baseURI,{storyId:id,sourceSha256:m.sha256,type:m.type});
            tg.push([id,result.pages.length,result.resultPages.length]);
          }
          const p=await loadPCareerStory(document.baseURI,pCareerStoryMetadata('P1-001'));
          return {tg,p:[p.id,p.pages.length]};
        }""")
        assert reads['tg'][0][2]==8 and reads['tg'][1][2]==4 and reads['p'][1]>0
        if os.environ.get('PLAYER_TEST_SETTINGS') == '1':
            assert page.evaluate(snap,None)==original
        assert not errors,errors
        assert all(sw for status,req,sw in network[offline_start:] if not req.endswith('/favicon.ico'))
        evidence['offlineColdRestart']={'guide':True,'officialBoundSources':reads,'allResponsesFromWorker':True,
          'sameV3Saves':os.environ.get('PLAYER_TEST_SETTINGS')=='1'}
        if entry=='root':
            from playwright.sync_api import Error as BrowserError
            for area in ('stories','studio'):
                offline_tool=context.new_page()
                try:
                    response=offline_tool.goto(URL+area+'/',wait_until='domcontentloaded',timeout=8000)
                except BrowserError:
                    pass # No worker-owned fallback for an offline tool.
                else:
                    assert response is None or not response.from_service_worker,area
                    assert offline_tool.url.endswith('/'+area+'/')
                offline_tool.close()
            assert page.url==URL and page.evaluate("document.baseURI")==URL+'preview/'
            evidence['offlineRootToolsNotSubstituted']=True
        # Asset loss inside a previously verified session must stop interaction.
        page.evaluate("""async()=>{
          const root=new URL('../',document.baseURI);
          const cache=await caches.open('teacher-hell-player-files-v1');
          const {paths}=await (await cache.match(new URL('.player-cache/active',root))).json();
          const path=Object.keys(paths).find(p=>p.endsWith('/P1-001.json'));
          await cache.delete(new URL('.player-cache/sha256/'+paths[path],root));
          const unavailable=await fetch(new URL(path,root));
          if(unavailable.status!==503)throw Error('Missing asset was not blocked');
        }""")
        expect(page.get_by_role('heading',name='本機遊戲資源缺漏')).to_be_visible()
        page.close()
        page=context.new_page()
        page.goto(URL,wait_until='domcontentloaded')
        expect(page.locator('#app')).to_contain_text('本機資源有缺漏',timeout=60000)
        wire['online']=True
        context.set_offline(False)
        if entry=='root':
            page.locator('#app a').click()
            assert urlsplit(page.url).path==urlsplit(URL).path
        else:
            page.reload(wait_until='domcontentloaded')
        expect(page.get_by_role('button',name='導師生涯指南',exact=True)).to_be_visible(timeout=60000)
        if os.environ.get('PLAYER_TEST_SETTINGS') == '1':
            assert page.evaluate(snap,None)==original
        evidence['offlineMissingAsset']={'blocked':True,'recoveredOnline':True}
    context.close()
Path(os.environ.get('PLAYER_EVIDENCE', '/tmp/player-download-evidence.json')).write_text(json.dumps(evidence, indent=2))
print(json.dumps(evidence, indent=2))
