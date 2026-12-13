"""Read a genuinely sealed v3 through the unmodified built player.
Local isolated profile only. Requires Playwright and a built dist/."""
import functools
import hashlib
import json
import os
from pathlib import Path
import subprocess
import sys
import tempfile
import threading
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from playwright.sync_api import sync_playwright, expect, TimeoutError as BrowserTimeout
expect.set_options(timeout=600000)

ROOT = Path(__file__).resolve().parents[1]
SAVE = Path(sys.argv[1]).resolve()
OUTPUT = Path(sys.argv[2]).resolve()
OUTPUT.mkdir(mode=0o700, parents=True, exist_ok=True)
raw = SAVE.read_bytes()
source = json.loads(raw)
digest = lambda b: hashlib.sha256(b).hexdigest()
runtime_key = 'teacher-hell/world'
world = source['world']
lane = source['postGraduation']
history = world['extensions'][runtime_key]['history']
assert source['version'] == 3 and lane['stage'] == 'sealed'
assert world['position']['date'] == '2029-06-29'
assert sum(h['type'] == 'career-completion' for h in history) == 1
assert sum(h['type'] == 'semester-review' for h in history) == 6
assert lane['admissions']['receipts'][-1]['request']['nodeId'] == 'seal'
resume=os.environ.get('BROWSER_RESUME')=='1'
finish_only=os.environ.get('BROWSER_FINISH')=='1'
assert not finish_only or resume
if not resume:subprocess.run(['node','--input-type=module','-e',
    "import {restoreSave} from './src/storage/format.js'; import {readFileSync} from 'node:fs'; restoreSave(readFileSync(process.argv[1],'utf8'));", str(SAVE)], cwd=ROOT, check=True, timeout=240)

class Local(SimpleHTTPRequestHandler):
    def log_message(self,*args):
        pass
port=0
if resume:
    # IndexedDB origin includes the port. Reopen the exact test origin carrying
    # the imported blobs, never a fresh random port.
    import re
    profiles=list((OUTPUT/'profile.private'/'Default'/'IndexedDB').glob('http_127.0.0.1_*.indexeddb.blob'))
    assert len(profiles)==1,'No unique origin with the two previously imported player slots'
    port=int(re.fullmatch(r'http_127\.0\.0\.1_(\d+)\.indexeddb\.blob',profiles[0].name)[1])
server = ThreadingHTTPServer(('127.0.0.1',port), functools.partial(Local, directory=ROOT/'dist'))
threading.Thread(target=server.serve_forever,daemon=True).start()
url = f'http://127.0.0.1:{server.server_port}/'
js_worker = """msg=>new Promise((resolve,reject)=>{
 const w=new Worker('/web/progress-worker.js',{type:'module'});
 w.onmessage=e=>{w.terminate();resolve(e.data)};
 w.onerror=e=>{w.terminate();reject(Error(e.message))};
 w.postMessage(msg);
})"""
evidence = json.loads((OUTPUT/'browser-result.json').read_text()) if resume else {'inputSHA256':digest(raw),'bytes':len(raw),
  'source':subprocess.check_output(['git','rev-parse','HEAD'],cwd=ROOT,text=True).strip(),
  'stage':'startup','checks':{},'pageErrors':[]}
if resume:
    assert evidence['inputSHA256']==digest(raw)
    assert evidence['checks']['initialImportExportOtherEmptySlot']['sameSHA256']==digest(raw)
    assert (OUTPUT/'slot1.private.json').read_bytes()==raw
    assert (OUTPUT/'profile.private').exists()
    evidence.setdefault('previousPartialRuns',[]).append({'stage':evidence['stage'],'error':evidence.pop('error',None)})
    if finish_only:
        previous=(OUTPUT/'final-probe-traceback.private.txt').read_text()
        assert evidence['stage']=='reopened-and-checked' and len(evidence['checks']['validatedWorkerViewKeys'])==3
        assert (OUTPUT/'farewell.jpg').exists()
        assert 'AssertionError' in previous
        evidence['checks']['priorReviewScreens']=['completed-readonly','six-semesters','album','four-score-rating','farewell-replay']


def bookmark():
    (OUTPUT/'browser-result.json').write_text(json.dumps(evidence,ensure_ascii=False,indent=2)+'\n')

def action(page, name):
    page.locator(f'[data-action="{name}"]').click(timeout=360000)

def show_slots(page):
    page.goto(url,wait_until='domcontentloaded',timeout=360000)
    action(page,'slots')
    expect(page.locator('.ui4-slot-card')).to_have_count(3,timeout=360000)

def import_save(page, slot, filename):
    card=page.locator('.ui4-slot-card').nth(slot-1)
    card.locator('summary').click()
    with page.expect_file_chooser() as picker:
        action(page,f'import:{slot}')
    picker.value.set_files(filename)
    expect(card).to_contain_text('唯讀查閱',timeout=600000)

def export_save(page, slot, filename):
    details=page.locator('.ui4-slot-card').nth(slot-1).locator('summary')
    if not details.evaluate('(el)=>el.parentElement.open'): details.click()
    with page.expect_download(timeout=600000) as download:
        action(page,f'export:{slot}')
    download.value.save_as(filename)
    assert filename.read_bytes()==raw, f'slot {slot} exported different v3 bytes'

def read(page,msg):
    return page.evaluate(js_worker,msg)
def inspect_token(page,slot):
    return page.evaluate('''async slot=>{
      const {createIndexedDBStorage}=await import('/src/storage/indexeddb.js');
      const storage=createIndexedDBStorage({factory:indexedDB,namespace:'test',testId:'preview-no-events'});
      try{return (await storage.inspect(slot)).token;}finally{await storage.close();}
    }''',slot)

def skip_animation(page, selector):
    page.wait_for_function("(s)=>!!document.querySelector(s)||!!document.querySelector('.career-animation-layer button')",arg=selector,timeout=360000)
    skip=page.locator('.career-animation-layer button').filter(has_text='略過動畫')
    if skip.is_visible():
        try: skip.click(timeout=1500)
        except BrowserTimeout:
            if page.locator('.career-animation-layer').count(): raise
    expect(page.locator(selector)).to_be_visible(timeout=360000)

try:
  with sync_playwright() as p:
    profile=OUTPUT/'profile.private'
    def launch():
        options={'viewport':{'width':1366,'height':820},'accept_downloads':True,
                 'args':['--no-sandbox','--disable-dev-shm-usage'],'reduced_motion':'reduce'}
        if os.environ.get('CHROMIUM_BIN'):options['executable_path']=os.environ['CHROMIUM_BIN']
        ctx=p.chromium.launch_persistent_context(profile,**options)
        ctx.route('**/*',lambda route: route.continue_() if route.request.url.startswith(url) else route.abort())
        pg=ctx.new_page()
        pg.set_default_timeout(360000)
        pg.on('dialog',lambda d:d.accept())
        pg.on('pageerror',lambda e:evidence['pageErrors'].append(str(e)))
        evidence['chromium']=ctx.browser.version if ctx.browser else pg.evaluate('navigator.userAgent')
        return ctx,pg
    ctx,page=launch()
    first=OUTPUT/'slot1.private.json'
    if resume:
        one=evidence['checks']['initialImportExportOtherEmptySlot']['slot1']
        two=evidence['checks']['initialImportExportOtherEmptySlot']['slot2']
    else:
      show_slots(page)
      expect(page.locator('.ui4-slot-card--empty')).to_have_count(3)
      import_save(page,1,SAVE)
      evidence['stage']='slot1-imported';evidence['checks']['slot1Token']=inspect_token(page,1);bookmark()
      first=OUTPUT/'slot1.private.json'
      export_save(page,1,first)
      evidence['stage']='slot1-exported';evidence['checks']['slot1ExportSHA256']=digest(raw);bookmark()
      import_save(page,2,first)
      one,two=(inspect_token(page,i) for i in [1,2])
      assert all(x['generation']==1 and x['revision']==18701 for x in [one,two])
      assert inspect_token(page,3) is None
      evidence['checks']['initialImportExportOtherEmptySlot']={'slot1':one,'slot2':two,'sameSHA256':digest(first.read_bytes())}
      evidence['stage']='slot2-imported';bookmark()
      ctx.close()
      ctx,page=launch()
    if finish_only:page.goto(url,wait_until='domcontentloaded',timeout=360000)
    else:
        show_slots(page)
        expect(page.locator('.ui4-slot-card').nth(1)).to_contain_text('唯讀查閱')
    assert inspect_token(page,2)==two
    token=two
    if not finish_only:
      evidence['stage']='slot2-reopened';bookmark()
      action(page,'load:2')
      expect(page.locator('.phase20-completion')).to_contain_text('三年完成・唯讀')
      expect(page.locator('[data-action="progress"],[data-action^="summer-advance:"],[data-action="ending-seal"]')).to_have_count(0)
      page.screenshot(path=OUTPUT/'completion.jpg',type='jpeg')
      evidence['stage']='reopened-readonly';bookmark()
      token=two
      snapshots={}
      for key in ['career','classSummary','ending']:
          restored=read(page,{'slot':2,'view':key,'token':token})
          assert restored['ok'],key
          snapshots[key]=restored['projection'];evidence['checks']['validatedWorkerViewKeys']=list(snapshots);bookmark()
      stages=snapshots['career']['stages']
      assert len(stages)==6 and all(s['status']=='已完成' for s in stages)
      album=snapshots['career']['album']
      member_ids=[a['id'] for a in album]
      assert len(member_ids)==len(set(member_ids))
      sealed_ids=[r['personId'] for r in next(h['data']['outcomes'] for h in history if h['type']=='cohort-completion')]
      assert set(member_ids)==set(sealed_ids)
      exams=snapshots['classSummary']['exams']
      published=[x for x in exams if x.get('type')=='semester' or x.get('round')=='semester']
      assert len({x['termId'] for x in published if x['published']})==6
      evidence['checks']['reopenedImmutableProjections']={'sixReviewedTerms':[s['date'] for s in stages],
         'sixPublishedTermIDs':[x['termId'] for x in published if x['published']],
         'albumCount':len(album),'frozenRating':snapshots['career']['terminal'],
         'summerReceiptCount':len(lane['admissions']['receipts']),
         'viewsSHA256':{k:digest(json.dumps(v,ensure_ascii=False,separators=(',',':'),sort_keys=True).encode()) for k,v in snapshots.items()}}
      evidence['stage']='reopened-and-checked';bookmark()
      action(page,'notebook')
      action(page,'notebook-tab:career')
      skip_animation(page,'.phase20-career__terms')
      for i in range(6):
         action(page,f'notebook-career-stage:{i}')
         skip_animation(page,'.notebook-term-summary')
         expect(page.locator('[data-stage-state=completed]')).to_have_count(6)
      action(page,'notebook-career-mode:album')
      skip_animation(page,'.notebook-album-spread')
      expect(page.locator('.phase20-album li')).to_have_count(len(album))
      action(page,'notebook-album-person:'+member_ids[0])
      expect(page.locator('.notebook-album-spread')).to_contain_text(album[0]['name'])
      page.screenshot(path=OUTPUT/'album.jpg',type='jpeg')
      action(page,'notebook-career-mode:rating')
      skip_animation(page,'.phase20-rating')
      expect(page.locator('.phase20-rating dl dt')).to_have_count(4)
      expect(page.locator('.phase20-rating')).to_contain_text(snapshots['career']['terminal']['grade'])
      page.get_by_role('dialog',name='筆記本').get_by_role('button',name='關閉',exact=True).click()
      action(page,'ending-open')
      expect(page.locator('[data-phase22-ending]')).to_be_visible()
      for _ in range(16):
          if page.locator('.phase22-ending .story-actor').count(): break
          nxt=page.locator('[data-phase22-ending] [data-story-action=next]')
          previous=page.locator('.story-page-number').text_content()
          nxt.click()
          expect(page.locator('.story-page-number')).not_to_have_text(previous)
      expect(page.locator('.phase22-ending .story-actor').first).to_be_visible()
      page.screenshot(path=OUTPUT/'farewell.jpg',type='jpeg')
      action(page,'ending-close')
      action(page,'ending-open')
      expect(page.locator('[data-phase22-ending]')).to_be_visible()
      action(page,'ending-close')
      duplicate=read(page,{'slot':2,'summerAdvance':'seal','expectedToken':token,'summary':True})
      assert duplicate['ok'] and duplicate['token']==token
      unexpected=read(page,{'slot':2,'summerAdvance':'natural-closed-check','expectedToken':token})
      assert not unexpected['ok'] and 'not available' in unexpected['message']
      retry=read(page,{'slot':2,'retry':{},'expectedToken':token})
      assert not retry['ok'] and retry['code']=='CAREER_COMPLETE'
      stale=read(page,{'slot':2,'retry':{},'expectedToken':{**token,'generation':token['generation']+1}})
      assert not stale['ok'] and stale['code']=='STALE'
    if finish_only:
        duplicate=read(page,{'slot':2,'summerAdvance':'seal','expectedToken':token,'summary':True})
        evidence['checks']['focusedDuplicateSeal']=duplicate;bookmark()
        # Always preserve a final actual UI export even if a focused Worker
        # boundary reports a failure. The Node probe separately checks codes.
        assert inspect_token(page,2)==two
        show_slots(page)
        second=OUTPUT/'slot2.private.json'
        export_save(page,2,second)
        evidence['checks']['afterReadOnlyReplay']={'sha256':digest(second.read_bytes()),'sameToken':token,
           'duplicateSealNoWrite':bool(duplicate.get('ok') and duplicate.get('token')==token)}
        evidence['stage']='roundtrip-byte-identical';bookmark()
        second.unlink()
        ctx.close()
        sys.exit(0)
    r=world['extensions'][runtime_key]
    command={'id':'operation:["phase25-natural-closed-check"]','expectedRevision':r['revision'],
      'attemptId':world['identity']['attemptId'],'actorId':world['identity']['playerId'],
      'preconditions':[],'calendarContext':{'kind':'routine'},
      'operations':[{'type':'advance-time','planId':r['plan']['id'],'steps':1}]}
    rejected=read(page,{'slot':2,'request':command,'expectedToken':token})
    evidence['checks']['canonicalTimeRejected']=rejected;bookmark()
    assert not rejected['ok'] and rejected['code']=='CAREER_COMPLETE'
    assert inspect_token(page,1)==one
    assert inspect_token(page,2)==two
    show_slots(page)
    second=OUTPUT/'slot2.private.json'
    export_save(page,2,second)
    evidence['checks']['afterReadOnlyReplay']={'sha256':digest(second.read_bytes()),'sameToken':token,
       'duplicateSealNoWrite':True,'summerAndTimeBlocked':True,'staleRejected':True}
    first.unlink()
    second.unlink()
    assert not evidence['pageErrors'],evidence['pageErrors']
    evidence['stage']='passed'
    ctx.close()
except Exception as e:
    evidence['error']=str(e)
    raise
finally:
    bookmark()
    server.shutdown()
