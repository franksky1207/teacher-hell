"""Actual sealed Pages-layout P29 resource smoke and optional prior-version upgrade.
Only local isolated sites, cache and browser profiles. No player records or publish.
Usage: python scripts/verify-student-appearance-release-browser.py NEW_SITE [OLD_SITE]
Both paths are parents of teacher-hell/, assembled and checked by the release SOP.
"""
import argparse
import collections
import functools
import http.server
import json
import pathlib
import tempfile
import threading
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright, expect

parser=argparse.ArgumentParser()
parser.add_argument('new_site', type=pathlib.Path)
parser.add_argument('old_site', nargs='?', type=pathlib.Path)
parser.add_argument('--chromium',default='/usr/bin/chromium')
args=parser.parse_args()
new=args.new_site.resolve()
old=args.old_site.resolve() if args.old_site else None
seal=json.loads((new/'teacher-hell/three-page-release.json').read_text())
assert seal['runtimePinned'] and len(seal['studentAppearanceNarrations'])==44
before=json.loads((old/'teacher-hell/three-page-release.json').read_text()) if old else None
mode={'site':new,'label':'new'}
hits=collections.Counter()
class Handler(http.server.SimpleHTTPRequestHandler):
    def __init__(self,*a,**kw):super().__init__(*a,directory=mode['site'],**kw)
    def log_message(self,*_):pass
    def do_GET(self):
        hits[(mode['label'],urlsplit(self.path).path)]+=1
        try:super().do_GET()
        except (BrokenPipeError,ConnectionError):pass
server=http.server.ThreadingHTTPServer(('127.0.0.1',0),Handler)
threading.Thread(target=server.serve_forever,daemon=True).start()
url=f'http://127.0.0.1:{server.server_port}/teacher-hell/'
rows=seal['studentAppearanceNarrations']
logical=lambda n:f'web/assets/characters/students/student-{n:03d}/student-{n:03d}-narrations.json'
path=lambda n:'/teacher-hell/'+rows[logical(n)]['path']
render=lambda n,e='calm':json.loads((new/'teacher-hell'/rows[logical(n)]['path']).read_bytes())['narrations']['uniform-summer'][e]
def ready(p,rid):
    expect(p.get_by_role('button',name='導師生涯指南',exact=True)).to_be_visible(timeout=180000)
    expect(p.locator('html')).to_have_attribute('data-release-id',rid)
def read_assets(p):
    return p.evaluate("""async ids=>Promise.all(ids.map(async id=>{
      const logical='web/assets/characters/students/'+id+'/'+id+'-narrations.json';
      const blob=await document.studentAppearanceAsset(new URL(logical,document.baseURI));
      if(!blob)return null;
      return {id:JSON.parse(await blob.text()).studentId,size:blob.size,type:blob.type}
    }))""", ['student-001','student-044'])
try:
    with sync_playwright() as pw,tempfile.TemporaryDirectory(prefix='p29-release-') as profile:
        browser=pw.chromium.launch(executable_path=args.chromium,args=['--no-sandbox','--disable-dev-shm-usage'])
        studio=browser.new_context(viewport={'width':1280,'height':800})
        sp=studio.new_page(); errors=[];sp.on('pageerror',lambda e:errors.append(str(e)))
        sp.goto(url+'studio/');expect(sp.locator('html')).to_have_attribute('data-release-id',seal['releaseId'],timeout=60000)
        assert not any('/student-narrations/' in p for stage,p in hits)
        sp.locator('button[data-studio-tab=avg]').click();sp.locator('[data-avg-mode]').select_option('student')
        expect(sp.locator('.student-appearance__text')).to_have_text(render(1),timeout=30000)
        sp.locator('[data-appearance-studio-field=expression]').select_option('happy')
        expect(sp.locator('.student-appearance__text')).to_have_text(render(1,'happy'))
        assert hits['new',path(1)]==1
        sp.locator('[data-appearance-studio-field=student]').select_option('student-002')
        expect(sp.locator('.student-appearance__text')).to_have_text(render(2,'happy'))
        assert hits['new',path(2)]==1
        assert not any(p.endswith('-narrations.json') for stage,p in hits)
        assert not errors,errors
        print(json.dumps({'sealedStudio':True,'initialNarrations':0,'exactImmutableNetworkRows':[path(1),path(2)],'sameStudentSixCellReuse':True}),flush=True)
        studio.close();browser.close()
        mode.update(site=old or new,label='old' if old else 'new')
        ctx=pw.chromium.launch_persistent_context(profile,executable_path=args.chromium,viewport={'width':1280,'height':800},args=['--no-sandbox','--disable-dev-shm-usage','--disk-cache-size=10485760'])
        p=ctx.new_page();p.on('pageerror',lambda e:errors.append(str(e)))
        p.goto(url,wait_until='domcontentloaded')
        p.get_by_role('button',name='確認下載').click(timeout=60000)
        if old:
            p.wait_for_function("document.querySelector('[data-progress]')?.value > 0",timeout=60000)
            p.get_by_role('button',name='暫停',exact=True).click(timeout=10000)
            expect(p.locator('body')).to_contain_text('已暫停',timeout=45000)
            p.close();p=ctx.new_page();p.goto(url,wait_until='domcontentloaded')
            p.get_by_role('button',name='繼續下載').click(timeout=60000)
        ready(p,before['releaseId'] if before else seal['releaseId'])
        print(json.dumps({'installedBaseline':before['releaseId'] if before else None,'pauseResume':bool(old)}),flush=True)
        if old:
            mode.update(site=new,label='update')
            p=ctx.new_page();p.goto(url,wait_until='domcontentloaded')
            button=p.get_by_role('button',name='更新並進入遊戲')
            expect(button).to_be_visible(timeout=60000);button.click()
            ready(p,seal['releaseId'])
            assert not any(stage=='update' and '/assets/characters/students/' in path and path.endswith('.png') for stage,path in hits)
        active=read_assets(p)
        assert active==[{'id':f'student-{n:03d}','size':rows[logical(n)]['size'],'type':'application/json'} for n in [1,44]]
        ctx.set_offline(True);p.reload(wait_until='domcontentloaded');ready(p,seal['releaseId'])
        assert read_assets(p)==active
        assert not errors,errors
        ctx.close()
        print(json.dumps({'sealedGame':True,'releaseId':seal['releaseId'],'baselineUpgrade':bool(old),'reusedExistingPng':bool(old),
                          'offlineReloadNarrations':active,'requests':sum(hits.values()),'jsErrors':errors}),flush=True)
finally:server.shutdown()
