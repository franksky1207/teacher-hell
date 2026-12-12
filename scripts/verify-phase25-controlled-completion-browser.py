"""Tier 3: actual browser/Worker/IDB on controlled June and review prerequisites.

Only fresh localhost profiles and a separate test namespace; not a natural
three-year save, not a release candidate and not accepted by formal restore.
"""
import hashlib
import json
import os
import subprocess
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from tempfile import TemporaryDirectory
from threading import Thread
from urllib.parse import urlsplit

from playwright.sync_api import TimeoutError as BrowserTimeout, sync_playwright, expect
expect.set_options(timeout=45000)

repo=Path(__file__).resolve().parent.parent
dist=Path(os.environ['PLAYER_ENGINEERING_DIST']).resolve()
artifact=Path(os.environ['PLAYER_CONTROLLED_EVIDENCE']).resolve()
artifact.mkdir(parents=True,exist_ok=False)
proof='/test/support/phase25-terminal-browser-adapter.mjs'
fixture='/test/support/phase25-terminal-fixture.mjs'
label='受控驗收環境，非自然通關'
ns='phase25-tier3-browser-controlled'
before_after={}
def proof_import(names,tail=''):
    return f"import {{{names}}} from '{proof}';"+tail

# Each opt-in adapter is targeted to the smallest importing boundary. The
# canonical source modules, validateWorldState, rule checks, replay algorithm,
# operation IDs, save format, file picker, Worker messages and IDB are unchanged.
changes={
 'src/storage/format.js':[
  ("import {careerResult} from '../runtime/career.js';",proof_import('browserCareerResult as careerResult')),
  ("import {frozenTeacherArchiveOfValidatedWorld,frozenTeacherSaveSection} from '../runtime/post-graduation.js';",
   proof_import('browserFreeze as frozenTeacherArchiveOfValidatedWorld',"\nimport {frozenTeacherSaveSection} from '../runtime/post-graduation.js';"))
 ],
 'src/storage/session.js':[
  ("import { careerResult } from '../runtime/career.js';",proof_import('browserCareerResult as careerResult'))
 ],
 'src/runtime/official-summer.js':[
  ("import {summerIntakeOfValidatedWorld} from './summer-intake.js';",proof_import('browserIntake as summerIntakeOfValidatedWorld')),
  ("import {academicState} from './academics.js';",proof_import('browserOfficialAcademicState as academicState'))
 ],
 'web/progress-worker.js':[
  ("import {careerResult} from '../src/runtime/career.js';",proof_import('browserCareerResult as careerResult')),
  ("import {readFormalEndingSequence} from './phase22-ending-sequence.js';",proof_import('browserEnding as readFormalEndingSequence')),
  ("testId:'preview-no-events'",f"testId:'{ns}'")
 ],
 'web/phase20-career-view.js':[
  ("import {readCareerCompletion} from '../src/runtime/career.js';",proof_import('browserCareerCompletion as readCareerCompletion')),
  ("import {readSemesterReviews,REVIEW_KEY} from '../src/runtime/reviews.js';",
   proof_import('browserSemesterReviews as readSemesterReviews',"\nimport {REVIEW_KEY} from '../src/runtime/reviews.js';")),
  ("import {readHomeCompletionArchive} from './notebook-roster.js';",proof_import('browserHomeArchive as readHomeCompletionArchive'))
 ],
 'web/game.js':[
  ("import {careerResult,readCareerCompletion} from '../src/runtime/career.js';",
   proof_import('browserCareerResult as careerResult,browserCareerCompletion as readCareerCompletion,isControlledBrowserWorld')),
  ("const narration=!pendingPanelSettlement(w)&&","const narration=!isControlledBrowserWorld(w)&&!pendingPanelSettlement(w)&&"),
  ("d.years===3&&w.position.date==='2029-06-29'?","d.years===3&&(w.position.date==='2029-06-29'||isControlledBrowserWorld(w))?"),
  ("testId:'preview-no-events'",f"testId:'{ns}'")
 ]
}
programs={}
def sha(b):return hashlib.sha256(b).hexdigest()
for p, replacements in changes.items():
    # Raw compiled source is read-only. Refuse if stale, not patch arbitrary JS.
    raw=(dist/p).read_bytes()
    assert raw==(repo/p).read_bytes(),f'engineering build drift: {p}'
    code=raw.decode()
    for old,new in replacements:
        assert code.count(old)==1,(p,old)
        code=code.replace(old,new,1)
    patched=code.encode()
    programs['/'+p]=('text/javascript; charset=utf-8',patched)
    before_after[p]={'rawSHA256':sha(raw),'isolatedSHA256':sha(patched),'adaptedAnchors':len(replacements)}
for relative in (fixture,proof):
    programs[relative]=('text/javascript; charset=utf-8',(repo/relative.lstrip('/')).read_bytes())
notice=f'<aside aria-label="{label}" style="position:fixed;z-index:99999;bottom:0;right:0;background:#ffe38a;color:#17233a;padding:.28rem .6rem;pointer-events:none">{label}</aside>'
entry=(dist/'index.html').read_text()
assert entry.count('</body>')==1
programs['/']=('text/html; charset=utf-8',entry.replace('</body>',notice+'</body>').encode())
programs['/__controlled_setup__']=('text/html; charset=utf-8',
    ('<!doctype html><title>'+label+'</title><p>'+label+'</p>').encode())
class Handler(SimpleHTTPRequestHandler):
    def log_message(self,*_):pass
    def do_GET(self):
        path=urlsplit(self.path).path
        if path in programs:
            mime,body=programs[path]
            self.send_response(200); self.send_header('Content-Type',mime)
            self.send_header('Cache-Control','no-store');self.send_header('Content-Length',str(len(body)))
            self.end_headers();self.wfile.write(body);return
        if path.startswith(('/test/','/docs/')) or path=='/health-fixture.json':
            self.send_error(404);return
        return super().do_GET()

server=ThreadingHTTPServer(('127.0.0.1',0),partial(Handler,directory=dist))
Thread(target=server.serve_forever,daemon=True).start()
url=f'http://127.0.0.1:{server.server_port}/'
setup=f"""async(backup)=>{{
  const {{controlledBrowserOpening}}=await import('{proof}');
  const {{createSave,encodeSave}}=await import('/src/storage/format.js');
  const {{world,opening,inputs}}=controlledBrowserOpening();
  const prepared=backup??encodeSave(createSave(world,opening));
  const worker=new Worker('/web/progress-worker.js',{{type:'module'}});
  const tell=(msg)=>new Promise((resolve,reject)=>{{
    const timer=setTimeout(()=>reject(Error('Controlled setup worker did not answer: '+Object.keys(msg).join(','))),40000);
    worker.onmessage=e=>{{clearTimeout(timer);resolve(e.data);}};
    worker.onerror=e=>{{clearTimeout(timer);reject(Error(e.message));}};
    worker.postMessage({{slot:backup?2:1,...msg}});
  }});
  try {{
    const imported=await tell({{import:prepared,expectedToken:null}});
    if(!imported.ok)throw Error(imported.message);
    const advanced=backup?JSON.parse(backup).postGraduation.admissions.receipts.map(r=>r.request.nodeId):[];
    for(let i=0;i<30;i++){{
      const read=await tell({{}});
      if(!read.ok)throw Error(read.message);
      if(read.record.payload.graduationStage==='sealed')return {{advanced,token:read.record.token,
        student:inputs.people[0].displayName,studentId:inputs.people[0].personId,score:inputs.anchor.rating.score,
        grade:inputs.anchor.rating.grade,dates:[world.position.date,opening.position.date]}};
      const node=read.record.payload.summer.next;
      if(!node)throw Error('Controlled prerequisite did not reach sealed state: '+JSON.stringify(read.record.payload.summer.unresolved));
      const answer=await tell({{summerAdvance:node.id,expectedToken:read.record.token}});
      if(!answer.ok)throw Error(node.id+': '+answer.message);
      advanced.push(node.id);
    }}
    throw Error('Exceeded bounded summer milestone list; no calendar advancement was requested');
  }} finally {{worker.terminate();}}
}}"""
ask="""data=>new Promise((resolve,reject)=>{
    const worker=new Worker('/web/progress-worker.js',{type:'module'});
    worker.onmessage=e=>{worker.terminate();resolve(e.data);};
    worker.onerror=e=>{worker.terminate();reject(Error(e.message));};
    worker.postMessage(data);
})"""
grade_render=f"""async studentName=>{{
  // Compiler output is real; these six independent read-only marks are labeled
  // test projection data, not historic receipts nor part of either save.
  const {{renderClassSummary}}=await import('/web/phase20-academics.js');
  const {{controlledBrowserOpening}}=await import('{proof}');
  const {{inputs}}=controlledBrowserOpening();
  const student={{id:inputs.people[0].personId,name:studentName,seatNo:1}};
  const marks=[78.25,79.5,80,81.125,82.75,83.9];
  const exams=inputs.expectedTermIds.map((termId,i)=>({{termId,key:termId,round:'semester',
    published:true,subjects:['數學'],rows:[{{...student,marks:{{數學:marks[i]}},average:marks[i],classRank:1,gradeRank:1}}]}}));
  const pane=document.createElement('section');
  pane.id='tier3-grade-projection';
  pane.style='position:fixed;inset:0;z-index:99990;overflow:auto;background:#17233a;padding:2rem;color:white';
  document.body.append(pane);
  const cells=exams.map(exam=>{{
   pane.innerHTML='<h2>受控驗收環境，非自然通關｜六學期各一項成績顯示投影（沒有已保存成績收據）</h2>'+
     renderClassSummary({{students:[student],exams}},{{kind:'semester',termId:exam.termId}});
   return Array.from(pane.querySelectorAll('tbody td')).map(td=>td.textContent);
  }});
  return {{terms:inputs.expectedTermIds,shownCells:cells}};
}}"""
def sha_file(path):return sha(path.read_bytes())
def export_ui(page,slot,dest):
    details=page.locator('.ui4-slot-card').nth(slot-1).locator('summary')
    if details.count() and not details.evaluate('(el)=>el.parentElement.open'):
        details.click()
    with page.expect_download(timeout=45000) as event:
        page.locator(f'[data-action="export:{slot}"]').click()
    event.value.save_as(dest)
def capture(page,name):
    page.screenshot(path=str(artifact/(name+'.jpg')),type='jpeg',quality=77,timeout=30000)
evidence={'label':label,'scope':'fresh localhost, real UI/Worker/IDB; synthetic boundary proofs',
          'isolatedAdapterModules':before_after}
try:
 with sync_playwright() as p,TemporaryDirectory(prefix='tier3-v3-browser-',dir='/tmp') as temp:
    folder=Path(temp)
    errors=[]
    def launch():
        opts={'viewport':{'width':1366,'height':820},'accept_downloads':True,
          'executable_path':os.environ.get('CHROMIUM_BIN'),'args':['--no-sandbox','--disable-dev-shm-usage'],
          'reduced_motion':'reduce'}
        current=p.chromium.launch_persistent_context(folder/'profile',**opts)
        current.on('page',lambda pg:pg.on('pageerror',lambda err:errors.append(str(err))))
        current.set_default_timeout(30000)
        return current,current.new_page()
    ctx,page=launch()
    page.goto(url+'__controlled_setup__')
    print('TIER3 setup: real browser worker writing isolated July/August receipts',flush=True)
    existing=os.environ.get('PLAYER_CONTROLLED_BACKUP')
    reused=Path(existing).read_text() if existing else None
    if reused:evidence['reusedPreviousBrowserFixtureExportSHA256']=sha(reused.encode())
    controlled=page.evaluate(setup,reused)
    print('TIER3 setup done:',controlled['advanced'],flush=True)
    evidence['controlledInitialization']=controlled
    assert controlled['dates']==['2026-07-20','2026-07-20'] and controlled['advanced'].count('seal')==1
    assert any(x=='ast-score-release' for x in controlled['advanced'])
    page.goto(url)
    act=lambda key:page.locator('[data-action='+json.dumps(key,ensure_ascii=False)+']').click()
    act('slots')
    if reused:
        original=folder/'controlled-local-1.json'
        original.write_text(reused)
        initial=json.loads(reused)
        assert initial['world']['position']['date']=='2026-07-20' and initial['version']==3
        initial_admissions=initial['postGraduation']['admissions']['receipts']
        assert len(initial_admissions)==7 and initial['postGraduation']['stage']=='sealed'
        receipt_dates={r['request']['nodeId']:r['request']['date'] for r in initial_admissions}
        assert receipt_dates['ast-score-release']=='2029-07-30' and receipt_dates['distribution-confirmation'].startswith('2029-08-')
        before_two={'token':controlled['token']}
        grades_before=page.evaluate(grade_render,controlled['student'])
        assert [row[-3] for row in grades_before['shownCells']]==['78.25','79.50','80.00','81.13','82.75','83.90']
        page.locator('#tier3-grade-projection').evaluate('(el)=>el.remove()')
        print('TIER3 reused exact verified export; prior UI copy/reopen not repeated',flush=True)
    else:
        expect(page.locator('.ui4-slot-card').nth(0)).to_contain_text('唯讀查閱')
        expect(page.locator('.ui4-slot-card--empty')).to_have_count(2)
        capture(page,'01-original-slot')
        print('TIER3 original slot UI readonly',flush=True)
        original=folder/'controlled-local-1.json'
        export_ui(page,1,original)
        assert original.is_file()
        initial=json.loads(original.read_bytes())
        assert initial['world']['position']['date']=='2026-07-20'
        assert initial['version']==3 and initial['postGraduation']['stage']=='sealed'
        main_history=initial['world']['extensions']['teacher-hell/world']['history']
        assert not any(row['type']=='career-completion' for row in main_history)
        initial_admissions=initial['postGraduation']['admissions']['receipts']
        assert len(initial_admissions)==len(controlled['advanced'])
        receipt_dates={r['request']['nodeId']:r['request']['date'] for r in initial_admissions}
        assert receipt_dates['ast-score-release']=='2029-07-30' and receipt_dates['distribution-confirmation'].startswith('2029-08-')
        # Explicitly prove this browser-local envelope is refused by unmodified
        # formal restore, so it cannot escape as a real player's completed save.
        strict=subprocess.run(['node','--input-type=module','-e',
          "import {restoreSave} from './src/storage/format.js'; import {readFileSync} from 'node:fs'; try { restoreSave(readFileSync(0,'utf8')); process.exitCode=3; } catch(e) { if(e.code!=='POST_GRADUATION') throw e; console.log(e.code); }"],
          cwd=repo,input=original.read_text(),text=True,capture_output=True,check=True)
        assert strict.stdout.strip()=='POST_GRADUATION'
        evidence['unmodifiedProductionRejectsControlledEnvelope']=True

        page.on('dialog',lambda d:d.accept())
        empty=page.locator('.ui4-slot-card').nth(1).locator('summary')
        if not empty.evaluate('(el)=>el.parentElement.open'): empty.click()
        wrong=folder/'controlled-damaged.json'
        bad=json.loads(original.read_bytes())
        bad['postGraduation']['admissions']['receipts'][0]['request']['id']='inconsistent-test-id'
        wrong.write_text(json.dumps(bad,ensure_ascii=False))
        rejected=page.evaluate(ask,{'slot':2,'import':wrong.read_text(),'expectedToken':None})
        assert rejected['ok'] is False and 'operation identity' in rejected['message']
        assert page.evaluate(ask,{'slot':2,'summary':True})['token'] is None
        evidence['invalidReceiptImportRejectedBeforeAnyWrite']=True
        # Import valid bytes via the real review/file-picker workflow.
        with page.expect_file_chooser() as picker:act('import:2')
        picker.value.set_files(original)
        expect(page.locator('.ui4-slot-card').nth(1)).to_contain_text('唯讀查閱',timeout=45000)
        grades_before=page.evaluate(grade_render,controlled['student'])
        assert [row[-3] for row in grades_before['shownCells']]==['78.25','79.50','80.00','81.13','82.75','83.90']
        page.locator('#tier3-grade-projection').evaluate('(el)=>el.remove()')
        before_one=page.evaluate(ask,{'slot':1,'summary':True})
        before_two=page.evaluate(ask,{'slot':2,'summary':True})
        assert before_one['ok'] and before_two['ok'] and before_two['token']['generation']==1
        assert before_one['token']==controlled['token']
        assert before_one['token']['revision']==before_two['token']['revision']
        evidence['beforeReopen']={'originalBackupSha256':sha_file(original),
            'slot1Token':before_one['token'],'slot2Token':before_two['token'],'originalReceipts':len(initial_admissions)}
        evidence['semesterGradeRenderOnlyBeforeExtracted']=grades_before
        ctx.close()
        print('TIER3 import complete, reopening browser',flush=True)

        ctx,page=launch()
        page.on('dialog',lambda d:d.dismiss())
        page.goto(url)
        act('slots')
        expect(page.locator('.ui4-slot-card').nth(1)).to_contain_text('唯讀查閱',timeout=45000)
        capture(page,'02-imported-and-reopened')
    act('load:2')
    expect(page.locator('.phase20-completion')).to_contain_text('三年完成・唯讀',timeout=45000)
    expect(page.locator('[data-action="progress"],[data-action^="summer-advance:"],[data-action="ending-seal"]')).to_have_count(0)
    page.get_by_text('已公布分科成績',exact=True).click()
    expect(page.get_by_text('分發與確認結果',exact=True)).to_be_visible()
    expect(page.locator('.summer-admissions')).to_contain_text('歷史：')
    expect(page.locator('.summer-admissions')).to_contain_text('已確認錄取')
    expect(page.locator('.summer-admissions')).to_contain_text(controlled['student'])
    evidence['recordedSummerMilestoneDates']=receipt_dates
    capture(page,'03-summer-confirmations')
    evidence['nativeReopenReadOnlySummerUI']=True
    print('TIER3 real post-reopen readonly/summer UI',flush=True)
    def after_read_animation(selector,text=None):
        page.wait_for_function("""([selector,text])=>{
          if(document.querySelector('.career-animation-layer > button'))return true;
          const node=document.querySelector(selector);
          return !!node&&(text===null||node.textContent.includes(text));
        }""",arg=[selector,text],timeout=45000)
        skip=page.locator('.career-animation-layer > button').filter(has_text='略過動畫')
        if skip.is_visible():
            try:
                skip.click(timeout=1500)
            except BrowserTimeout:
                # Short interludes may close themselves exactly while Playwright
                # is checking actionability. Only accept a real disappearance.
                if page.locator('.career-animation-layer').count():raise
            expect(page.locator('.career-animation-layer')).to_have_count(0)
        target=page.locator(selector)
        if text is not None:expect(target).to_contain_text(text)
        else:expect(target).to_be_visible()
    act('notebook')
    act('notebook-tab:career')
    after_read_animation('.phase20-career__terms')
    for i in range(6):
        act('notebook-career-stage:'+str(i))
        after_read_animation('.notebook-term-summary',f'第 {i+1} 學期投影')
        expect(page.locator('[data-stage-state=completed]')).to_have_count(6)
    capture(page,'04-six-semesters')
    evidence['sixSemesterReviewPanels']=True
    act('notebook-career-mode:album')
    after_read_animation('.notebook-album-spread')
    expect(page.locator('.phase20-album li')).to_have_count(40)
    act('notebook-album-person:'+controlled['studentId'])
    expect(page.locator('.notebook-album-spread')).to_contain_text(controlled['student'])
    expect(page.locator('.phase20-album-preview canvas')).to_be_visible()
    capture(page,'05-graduation-album')
    evidence['albumAndOriginalCohort']=True
    act('notebook-career-mode:rating')
    after_read_animation('.phase20-rating')
    expect(page.locator('.phase20-rating dl dt')).to_have_count(4)
    expect(page.locator('.phase20-rating')).to_contain_text(controlled['grade'])
    capture(page,'06-rating')
    evidence['formalFourComponentRenderer']=True
    page.get_by_role('dialog',name='筆記本').get_by_role('button',name='關閉',exact=True).click()
    act('ending-open')
    expect(page.locator('[data-phase22-ending]')).to_be_visible()
    saw_farewell=False
    for i in range(17):
        if page.locator('.phase22-ending .story-actor').count()>0:
            saw_farewell=True;break
        nxt=page.locator('[data-phase22-ending] [data-story-action=next]')
        expect(nxt).to_be_enabled(timeout=30000)
        previous=page.locator('.story-page-number').text_content()
        nxt.click()
        expect(page.locator('.story-page-number')).not_to_have_text(previous)
    assert saw_farewell
    capture(page,'07-formal-farewell-render')
    evidence['formalFarewellRenderer']=True
    act('ending-close')
    expect(page.locator('.phase20-completion')).to_be_visible()
    grades_after=page.evaluate(grade_render,controlled['student'])
    assert grades_after==grades_before
    capture(page,'08-read-only-grade-render-projections')
    page.locator('#tier3-grade-projection').evaluate('(el)=>el.remove()')
    evidence['semesterGradeRenderOnly']={'beforeAndAfterSame':True,'persistedGradeReceipts':0,**grades_after}
    denied=page.evaluate(ask,{'slot':2,'summerAdvance':'phase25-nonexistent-after-seal','expectedToken':before_two['token']})
    assert denied['ok'] is False and 'not available' in denied['message']
    readonly_retry=page.evaluate(ask,{'slot':2,'retry':{'attemptId':'should-not-start'},'expectedToken':before_two['token']})
    assert readonly_retry['ok'] is False and readonly_retry['code']=='CAREER_COMPLETE'
    again=page.evaluate(ask,{'slot':2,'summerAdvance':'seal','expectedToken':before_two['token']})
    assert again['ok'] is True and again['record']['token']==before_two['token']
    if not reused:assert page.evaluate(ask,{'slot':1,'summary':True})==before_one
    assert page.evaluate(ask,{'slot':2,'summary':True})['token']==before_two['token']
    page.goto(url)
    act('slots')
    original_after=folder/'controlled-local-1-rechecked.json'
    second=folder/'controlled-local-2.json'
    if not reused:
        export_ui(page,1,original_after)
        assert original_after.read_bytes()==original.read_bytes()
    export_ui(page,2,second)
    assert second.read_bytes()==original.read_bytes() and not errors
    evidence.update({'browser':subprocess.check_output([os.environ['CHROMIUM_BIN'],'--version'],text=True).strip(),
      'beforeAfterTokens':{'slot1':None if reused else before_one['token'],'slot2':before_two['token'],'unchangedOnReadAndResend':True},
      'beforeAfterSha256':{'slot1Initial':sha_file(original),'slot1After':None if reused else sha_file(original_after),'slot2After':sha_file(second)},
      'receipts':{'count':len(initial_admissions),'idsAndOrderUnchanged':True,'singleSeal':True},
      'reading':{'summerJulyAugust':True,'sixSemesterProjections':True,'album40':True,'farewellActors':True,'fourRatingComponents':True,'noCommandControls':True,'extraSummerRejected':True,'retryRejected':True,'sealResendIdempotent':True},
      'screenshots':sorted(p.name for p in artifact.glob('*.jpg')),'pageErrors':errors})
    ctx.close()
finally:
 server.shutdown()
 (artifact/'controlled-browser-evidence.json').write_text(json.dumps(evidence,ensure_ascii=False,indent=2)+'\n')
print(json.dumps(evidence,ensure_ascii=False))
