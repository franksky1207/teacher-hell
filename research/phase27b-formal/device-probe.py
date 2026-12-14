"""Actual Pages-layout, local cross-device and short offline player checks."""
import hashlib
import json
import os
import socket
import tempfile
import time
from pathlib import Path
from threading import Thread
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright,expect

kind=os.environ.get('PLAYER_DEVICE','computer')
assert kind in ('computer','phone','tablet')
width,height,device={'computer':(1366,768,None),'phone':(390,844,'iPhone'),'tablet':(1024,768,'iPad')}[kind]
asset_type='mobile' if kind=='phone' else 'desktop'
root=Path(os.environ['PLAYER_SITE_DIR'])
release=json.loads((root/'teacher-hell/preview/release.json').read_text())['releaseId']
catalog=json.loads((root/f'teacher-hell/preview/player-resources-{release[:16]}.json').read_text())
expected={'/teacher-hell/'+f['path'] for f in catalog['files'] if f['background']==asset_type}
assert expected and catalog['releaseId']==release
online=True
class Handler(SimpleHTTPRequestHandler):
    def __init__(self,*args,**kw):super().__init__(*args,directory=root,**kw)
    def do_GET(self):
        if not online:
            self.close_connection=True
            try:self.connection.shutdown(socket.SHUT_RDWR)
            except OSError:pass
            return
        super().do_GET()
    def log_message(self,*args):pass
server=ThreadingHTTPServer(('127.0.0.1',0),Handler)
Thread(target=server.serve_forever,daemon=True).start()
base=f'http://127.0.0.1:{server.server_port}/teacher-hell/'
entry=os.environ.get('PLAYER_ENTRY','preview')
assert entry in ('root','preview')
player=base+('' if entry=='root' else 'preview/')
evidence={'entry':entry}
def checkpoint():
    Path(os.environ['PLAYER_EVIDENCE']).write_text(json.dumps(evidence,indent=2))
try:
    with sync_playwright() as p,tempfile.TemporaryDirectory(prefix='p24-device-',dir=os.environ.get('PLAYER_PROFILE_ROOT')) as profile:
        options={'viewport':{'width':width,'height':height},'executable_path':os.environ['CHROMIUM_BIN'],
                 'args':['--no-sandbox','--disable-dev-shm-usage']}
        if device:
            options.update(user_agent=f'Mozilla/5.0 ({device}; CPU OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Mobile Safari/604.1',
                           is_mobile=True,has_touch=True)
        ctx=p.chromium.launch_persistent_context(profile,**options)
        page=ctx.new_page()
        routes, errors=[],[]
        page.on('response',lambda r:routes.append((r.status,urlsplit(r.url).path,r.from_service_worker)))
        page.on('pageerror',lambda e:errors.append(str(e)))
        page.goto(player,wait_until='domcontentloaded')
        btn=page.get_by_role('button',name='確認下載',exact=True)
        expect(btn).to_be_visible(timeout=60000)
        start=time.monotonic()
        btn.click()
        home=page.get_by_role('button',name='導師生涯指南',exact=True)
        expect(home).to_be_visible(timeout=190000)
        elapsed=round(time.monotonic()-start,2)
        assert page.locator('html').get_attribute('data-release-id')==release
        scene_responses={path for status,path,sw in routes if status<400 and '/assets/backgrounds/' in path}
        assert scene_responses==expected, scene_responses ^ expected
        assert all(f'/backgrounds/{asset_type}/' in path for path in scene_responses)
        evidence['downloadCheckpoint']={'browser':ctx.browser.version if ctx.browser else page.evaluate('navigator.userAgent'),'release':release,'entry':entry,'backgrounds':len(scene_responses),'seconds':elapsed};checkpoint()
        cdp=ctx.new_cdp_session(page)
        cdp.send('Performance.enable')
        metrics={x['name']:x['value'] for x in cdp.send('Performance.getMetrics')['metrics']}
        assert page.evaluate('document.documentElement.scrollWidth<=innerWidth+1')
        if device:
            wrong='landscapePrimary' if kind=='phone' else 'portraitPrimary'
            cdp.send('Emulation.setDeviceMetricsOverride',{'width':height,'height':width,'deviceScaleFactor':1,'mobile':True,
                 'screenOrientation':{'type':wrong,'angle':90 if kind=='phone' else 0}})
            expect(page.locator('.phase20-rotate-notice')).to_be_visible(timeout=20000)
            expect(page.locator('.phase20-rotate-notice')).to_contain_text('請轉回直式' if kind=='phone' else '請轉回橫式')
            expect(home).not_to_be_visible()
            cdp.send('Emulation.setDeviceMetricsOverride',{'width':width,'height':height,'deviceScaleFactor':1,'mobile':True,
                 'screenOrientation':{'type':'portraitPrimary' if kind=='phone' else 'landscapePrimary',
                                      'angle':0 if kind=='phone' else 90}})
            expect(home).to_be_visible()
            assert not [path for _,path,_ in routes if '/assets/backgrounds/' in path and f'/backgrounds/{asset_type}/' not in path]
        else:
            page.set_viewport_size({'width':844,'height':650})
            expect(home).to_be_visible()
            assert page.evaluate('document.documentElement.scrollWidth<=innerWidth+1')
        evidence.update(profile=kind, release=release, chosenBackground=asset_type, backgrounds=len(scene_responses),
                        downloadSeconds=elapsed,mainJSHeapAtHome=round(metrics['JSHeapUsedSize']))
        if kind=='computer':
            reader=ctx.new_page()
            reader_response=reader.goto(base+'stories/#G0904',wait_until='domcontentloaded')
            assert reader_response.ok and not reader_response.from_service_worker
            expect(reader.locator('#story-content')).to_contain_text('進步五名',timeout=45000)
            assert reader.locator('html').get_attribute('data-release-id')==release
            if entry=='preview':assert not reader.evaluate('!!navigator.serviceWorker.controller')
            reader.close()
            studio=ctx.new_page()
            studio_response=studio.goto(base+'studio/',wait_until='domcontentloaded')
            assert studio_response.ok and not studio_response.from_service_worker
            expect(studio.locator('.studio-art .art-preview')).to_be_visible(timeout=45000)
            studio.locator('[data-studio-tab=avg]').click()
            studio.locator('[data-action="avg-kind:system"]').click()
            studio.locator('[data-avg-search]').fill('system/opening')
            studio.locator('[data-action="avg-select-story:system/opening"]').click()
            studio.locator('[data-action="avg-start"]').click()
            expect(studio.locator('[data-system-preview="system/opening"]')).to_be_visible()
            assert studio.locator('html').get_attribute('data-release-id')==release
            if entry=='preview':assert not studio.evaluate('!!navigator.serviceWorker.controller')
            studio.close()
            evidence['sameVersionReaderStudio']=True;checkpoint()
            online=False
            ctx.set_offline(True)
            offline_start=len(routes)
            def act(key):page.locator('[data-action='+json.dumps(key,ensure_ascii=False)+']').click(timeout=45000)
            act('slots');act('new:1')
            page.locator('input[name=teacher-surname]').fill('林')
            page.locator('input[name=teacher-given-name]').fill('之恆')
            for a in ('teacher','subjects','subject:數學','review','create'):act(a)
            intro=page.locator('[data-phase21d-narration]')
            skip=page.get_by_role('button',name='略過動畫',exact=True)
            try:
                expect(intro.or_(skip)).to_be_visible(timeout=45000)
            except AssertionError:
                if not intro.is_visible() and not skip.is_visible():raise
            animation_scenes=[]
            def finish_animation():
                if not skip.is_visible():return
                frame=page.locator('.career-animation-layer iframe')
                code=frame.get_attribute('data-scene')
                stage=page.frame_locator('.career-animation-layer iframe')
                try:
                    expect(stage.locator('fieldset:not([disabled])')).to_be_visible(timeout=22000)
                except AssertionError:
                    print('ANIMATION FAILURE',code,stage.locator('body').inner_text()[:600],routes[-25:],flush=True)
                    raise
                animation_scenes.append(code)
                skip.click()
                expect(frame).to_have_count(0)
            finish_animation()

            expect(intro).to_be_visible(timeout=45000)
            for _ in range(6):
                if not intro.count():break
                control=intro.locator(':is([data-story-action=next],[data-story-action=finish]):enabled').first
                before=page.locator('.story-page-number').text_content()
                control.click()
                page.wait_for_function('p=>!document.querySelector("[data-phase21d-narration]")||document.querySelector(".story-page-number")?.textContent!==p',arg=before)
            expect(page.locator('[data-action=menu]')).to_be_visible(timeout=45000)
            try:
                page.wait_for_function('document.querySelector(".career-animation-layer") || !document.querySelector("[data-p-career-auto],.operation-status")',timeout=45000)
                finish_animation()
                page.wait_for_function('!document.querySelector("[data-p-career-auto],.operation-status,.career-animation-layer")',timeout=45000)
            except Exception:
                print('DAY-ONE STATE',page.locator('body').inner_text()[:1500],routes[-40:],errors,flush=True)
                raise
            act('menu');act('help')
            expect(page.locator('#career-guide-heading')).to_have_text('生涯與難度')
            page.locator('.phase20-guide-dialog [data-action=close]').click()
            # Cold navigation reopens the exact local snapshot and saved first day.
            page.goto(player,wait_until='domcontentloaded')
            act('slots')
            card=page.locator('.ui4-slot-card').first
            expect(card).to_contain_text('林之恆',timeout=45000)
            card.locator('summary').click()
            with page.expect_download(timeout=45000) as out:act('export:1')
            save=Path(profile)/'short-v3-backup.json'
            out.value.save_as(save)
            assert save.stat().st_size>0
            first=json.loads(save.read_bytes())
            assert first['version']==3 and first['world']['position']['date']=='2026-07-20'
            page.on('dialog',lambda d:d.accept())
            page.locator('.ui4-slot-card').nth(1).locator('summary').click()
            with page.expect_file_chooser() as picker:act('import:2')
            picker.value.set_files(save)
            expect(page.locator('.ui4-slot-card').nth(1)).to_contain_text('林之恆',timeout=45000)
            if entry=='root':
                page.goto(base+'preview/',wait_until='domcontentloaded')
                act('slots')
                for index in range(2):
                    expect(page.locator('.ui4-slot-card').nth(index)).to_contain_text('林之恆',timeout=45000)
                page.locator('.ui4-slot-card').nth(1).locator('summary').click()
                with page.expect_download(timeout=45000) as again:act('export:2')
                backup=Path(profile)/'short-v3-preview-copy.json'
                again.value.save_as(backup)
                assert json.loads(backup.read_bytes())==first
                evidence['previewRootSharedSlot']={'sameVersion':first['version'],'sameWorldAndOpening':True,
                    'rootSha256':hashlib.sha256(save.read_bytes()).hexdigest(),
                    'previewSha256':hashlib.sha256(backup.read_bytes()).hexdigest()}
            assert all(sw for status,path,sw in routes[offline_start:] if status<400 and not path.endswith('/favicon.ico'))
            evidence['shortOfflineCareer']={'newDaySaved':True,'pauseMenuGuide':True,'exportImport':True,
                'offlineAnimations':animation_scenes,
                'networkResponses':sum(not sw for status,path,sw in routes[offline_start:] if status<400)}
        assert not errors,errors
        evidence['fullRepresentativePassed']=True;checkpoint()
        ctx.close()
finally:
    server.shutdown()
Path(os.environ.get('PLAYER_EVIDENCE','/tmp/player-device-proof.json')).write_text(json.dumps(evidence,indent=2))
print(json.dumps(evidence,indent=2))
