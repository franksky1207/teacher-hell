"""Controlled short v3 with real IndexedDB. Production projection parity and guards."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from threading import Thread
import json
import os

from playwright.sync_api import sync_playwright


class QuietHandler(SimpleHTTPRequestHandler):
    def log_message(self, *_):
        pass


server = ThreadingHTTPServer(('127.0.0.1', 0), partial(QuietHandler, directory='.'))
Thread(target=server.serve_forever, daemon=True).start()
with sync_playwright() as playwright:
    browser = playwright.chromium.launch(
        executable_path=os.environ.get('CHROMIUM_BIN'),
        args=['--no-sandbox', '--disable-dev-shm-usage'],
    )
    context = browser.new_context(service_workers='block')
    page = context.new_page()
    page.goto(f'http://127.0.0.1:{server.server_port}/package.json')
    result = page.evaluate(r"""async()=>{
      const checks=[];
      const eq=(a,b,m)=>{if(JSON.stringify(a)!==JSON.stringify(b))throw Error(m);checks.push(m);};
      function rejects(fn,m){try{fn();}catch(e){if(e.code!=='UNVERIFIED_VIEW')throw e;checks.push(m);return;}throw Error(m);}
      const {createSave,encodeSave}=await import('/src/storage/format.js');
      const {createIndexedDBStorage}=await import('/src/storage/indexeddb.js');
      const {createIntegratedDirectOpening}=await import('/src/runtime/opening.js');
      const {createDirectAbilityDraft}=await import('/src/player/direct-ability-draft.js');
      const {projectPhase20Journal,projectPhase20JournalFromStoredWorld}=await import('/web/phase20-journal.js');
      const {projectPhase20People,projectPhase20PeopleFromStoredWorld}=await import('/web/phase20-people.js');
      const {projectNotebookAcademics,projectNotebookAcademicsFromStoredWorld}=await import('/web/notebook-academics.js');
      const {readFormalEndingSequence,readFormalEndingSequenceFromStoredWorld}=await import('/web/phase22-ending-sequence.js');
      const {notebookRoster,notebookRosterFromStoredWorld}=await import('/web/notebook-roster.js');
      const seed=881,difficulty='normal',opening=createIntegratedDirectOpening({
        seed,difficulty,subject:'數學',careerKey:'e3-short-view',taipeiDate:'2026-12-12',
        abilityDraft:createDirectAbilityDraft(seed,difficulty)
      });
      const storage=createIndexedDBStorage({factory:indexedDB,namespace:'test',testId:'phase26e-projection-short'});
      const output=await storage.write(1,createSave(opening,opening),null);
      const {payload,token}=await storage.read(1),world=payload.world,before=encodeSave(payload);
      eq(token,output.token,'stored installed revision');
      const views=[
        ['roster',notebookRoster,notebookRosterFromStoredWorld],
        ['journal',projectPhase20Journal,projectPhase20JournalFromStoredWorld],
        ['people',projectPhase20People,projectPhase20PeopleFromStoredWorld],
        ['academics',w=>projectNotebookAcademics(w,null,null,{player:true}),w=>projectNotebookAcademicsFromStoredWorld(w,null,null,{player:true})],
        ['class summary',w=>projectNotebookAcademics(w,null,null,{summary:true}),w=>projectNotebookAcademicsFromStoredWorld(w,null,null,{summary:true})],
        ['ending',readFormalEndingSequence,readFormalEndingSequenceFromStoredWorld],
      ];
      for(const [name,strict,fast] of views){
        rejects(()=>fast(opening),name+' rejects validated-looking but nondurable unregistered world');
        rejects(()=>fast(structuredClone(world)),name+' rejects clone instead of durable identity');
        eq(fast(world),strict(world),name+' parity with strict projection');
      }
      const summary=views[4][2](world);
      eq(summary.exams.every(exam=>!exam.published&&exam.rows.length===0),true,'no scores before official publication');
      summary.exams[0].rows.push({name:'bad'});
      summary.students[0].name='bad';
      eq(views[4][2](world),views[4][1](world),'caller mutation cannot corrupt repeated class projection');
      eq(encodeSave(payload),before,'all views leave authoritative data untouched');
      eq((await storage.inspect(1)).token,token,'all views leave durable generation untouched');
      await storage.close();
      return {checks,passed:checks.length,failed:0};
    }""")
    print(json.dumps({'browser': browser.version, **result}, ensure_ascii=False))
    context.close()
    browser.close()
