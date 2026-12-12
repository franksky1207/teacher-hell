"""Short local player UI verification; requires npm run build and Python Playwright."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from threading import Thread
import json, os
from playwright.sync_api import sync_playwright, expect

class QuietHandler(SimpleHTTPRequestHandler):
    def log_message(self, *_):
        pass

server = ThreadingHTTPServer(('127.0.0.1', 0), partial(QuietHandler, directory='dist'))
Thread(target=server.serve_forever, daemon=True).start()
url = f'http://127.0.0.1:{server.server_port}/'
shim = """
(() => {
 const Real=window.Worker;
 if(!Real)return;
 window.saveFault=null;window.lastBackupPrompt=null;window.restoreConfirmed=true;
 window.initialWrites=0;window.readChecks=0;
 window.confirm=text=>{window.lastBackupPrompt=text;return window.restoreConfirmed};
 window.Worker=class extends EventTarget {
  constructor(url, options){
   super();this.real=new Real(url,options);this.mode=null;
   for(const t of ['message','messageerror','error'])this.real.addEventListener(t,event=>{
    if(t==='message'&&this.mode==='lose-after-commit'&&event.data?.ok){
     this.dispatchEvent(new Event('messageerror'));return;
    }
    if(t==='message'&&this.mode==='hold-after-commit'&&event.data?.ok)return;
    this.dispatchEvent(t==='message'?new MessageEvent('message',{data:event.data}):new Event(t));
   });
  }
  postMessage(data){
   if(data.writeCheck)window.readChecks++;
   if(data.initialize||data.replaceOpening||data.restart){
    window.initialWrites++;this.mode=window.saveFault;window.saveFault=null;
    if(this.mode==='reject-before-write'){
     queueMicrotask(()=>this.dispatchEvent(new MessageEvent('message',{data:{ok:false,code:'QUOTA',message:'測試儲存拒絕'}})));
     return;
    }
    if(this.mode==='stop-before-write'){
     queueMicrotask(()=>{this.real.terminate();this.dispatchEvent(new Event('error'));});
     return;
    }
   }
   this.real.postMessage(data);
  }
  terminate(){this.real.terminate();}
 };
})();
"""
snapshot = """async slot=>{
 const {createIndexedDBStorage}=await import('/src/storage/indexeddb.js');
 const db=createIndexedDBStorage({factory:indexedDB,namespace:'test',testId:'preview-no-events'});
 try{return (await db.read(slot)).token}finally{await db.close()}
}"""

def action(page, key):
    page.locator(f'[data-action="{key}"]').click(timeout=45000)

def prepare(page, slot, name, occupied=False):
    action(page, 'slots')
    if occupied:
        page.locator('.ui4-slot-card').nth(slot-1).locator('details').evaluate('(e)=>e.open=true')
    action(page, f'new:{slot}')
    page.locator('[name="teacher-surname"]').fill('許')
    page.locator('[name="teacher-given-name"]').fill(name)
    action(page, 'teacher')
    action(page, 'subjects')
    action(page, 'subject:數學')
    action(page, 'review')
    expect(page.locator('[data-action="create"]')).to_be_enabled(timeout=45000)

with sync_playwright() as p:
    browser = p.chromium.launch(executable_path=os.environ.get('CHROMIUM_BIN'),
                                args=['--no-sandbox', '--disable-dev-shm-usage'])
    for mobile in (False,True):
        context = browser.new_context(viewport={'width':393 if mobile else 1366,'height':852 if mobile else 768},
                                      is_mobile=mobile,has_touch=mobile,
                                      user_agent='Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148' if mobile else None,
                                      service_workers='block')
        context.add_init_script(shim)
        page=context.new_page()
        errors=[]
        page.on('pageerror',lambda e:errors.append(str(e)))
        page.goto(url,wait_until='domcontentloaded')
        prepare(page,1,'明德')
        page.evaluate("window.saveFault='lose-after-commit'")
        action(page,'create')
        expect(page.locator('[data-phase21d-narration]')).to_be_visible(timeout=60000)
        assert page.evaluate('[initialWrites,readChecks]')==[1,1]
        first=page.evaluate(snapshot,1)
        expected_name='許明德'
        assert first['generation']==1
        # Actual document reload and same-slot native read, without advancing the game.
        page.reload(wait_until='domcontentloaded')
        action(page,'slots')
        expect(page.get_by_text('許明德',exact=True)).to_be_visible(timeout=45000)
        assert page.evaluate(snapshot,1)==first
        action(page,'home')
        if not mobile:
            prepare(page,1,'佳明',True)
            page.evaluate("window.saveFault='reject-before-write'")
            action(page,'create')
            expect(page.get_by_role('heading',name='尚未提交')).to_be_visible(timeout=45000)
            assert page.evaluate(snapshot,1)==first
            assert page.evaluate("lastBackupPrompt.includes('再次確認')")
            action(page,'close')
            page.evaluate("window.saveFault='stop-before-write'")
            action(page,'create')
            expect(page.get_by_role('heading',name='尚未提交')).to_be_visible(timeout=45000)
            assert page.evaluate(snapshot,1)==first
            action(page,'close')
            page.evaluate("window.saveFault='lose-after-commit'")
            action(page,'create')
            expect(page.locator('[data-phase21d-narration]')).to_be_visible(timeout=45000)
            replaced=page.evaluate(snapshot,1)
            assert replaced['generation']==first['generation']+1 and replaced['careerId']!=first['careerId']
            assert page.evaluate("lastBackupPrompt.includes('再次確認')")
            first=replaced
            expected_name='許佳明'
            page.reload(wait_until='domcontentloaded')
            prepare(page,2,'育萱')
            page.evaluate("window.saveFault='hold-after-commit'")
            action(page,'create')
            wait_button=page.get_by_role('button',name='停止等待並查看存檔')
            expect(wait_button).to_be_visible(timeout=60000)
            assert page.evaluate(snapshot,2)['generation']==1
            wait_button.click()
            expect(page.locator('[data-phase21d-narration]')).to_be_visible(timeout=45000)
            assert page.evaluate(snapshot,2)['generation']==1
        # Back up a genuine day-one player slot inside this temporary localhost context.
        # Inject an unreadable payload in that context only; preserve the real slot header.
        text=page.evaluate("""async () => {
          const {createIndexedDBStorage}=await import('/src/storage/indexeddb.js');
          const {encodeSave}=await import('/src/storage/format.js');
          const adapter=createIndexedDBStorage({factory:indexedDB,namespace:'test',testId:'preview-no-events'});
          const backup=encodeSave((await adapter.read(1)).payload);
          await adapter.close();
          await new Promise((resolve,reject)=>{
           const req=indexedDB.open('teacher-hell:test:preview-no-events:v1:slot1',1);
           req.onerror=()=>reject(req.error);
           req.onsuccess=()=>{const db=req.result,tx=db.transaction('pages','readwrite');
            tx.objectStore('pages').delete(0);
            tx.oncomplete=()=>{db.close();resolve()};
            tx.onabort=()=>{db.close();reject(tx.error)};
           };
          });
          return backup;
        }""")
        page.reload(wait_until='domcontentloaded')
        action(page,'slots')
        expect(page.get_by_role('button',name='從備份復原')).to_be_visible(timeout=45000)
        with page.expect_file_chooser() as f:
            action(page,'recover-import:1')
        f.value.set_files({'name':'isolated-v3.json','mimeType':'application/json','buffer':text.encode()})
        expect(page.get_by_role('heading',name='備份已復原')).to_be_visible(timeout=60000)
        assert page.evaluate("(name)=>lastBackupPrompt.includes(name) && lastBackupPrompt.includes('遊戲日期')",expected_name)
        assert page.evaluate(snapshot,1)=={**first,'generation':first['generation']+1}
        if not mobile:
            action(page,'close')
            action(page,'home')
            prepare(page,3,'志遠')
            action(page,'create')
            expect(page.locator('[data-phase21d-narration]')).to_be_visible(timeout=45000)
            assert page.evaluate(snapshot,3)['generation']==1
            assert page.evaluate('[initialWrites,readChecks]')==[1,0]
        assert not errors,errors
        print(json.dumps({'browser':browser.version,'mobile':mobile,'normalStorageRead':True,
                          'lostResponseOneWrite':True,'backupRecoveryOneWrite':True,
                          'confirmedRejectionPreservedOriginal':True if not mobile else None,
                          'workerInterruptionBeforeWrite':True if not mobile else None,
                          'indefiniteSilenceExplicitReadReconciled':True if not mobile else None,
                          'confirmedOverwriteLostResponseOneWrite':True if not mobile else None,
                          'normalOpeningOneWriteNoRecheck':True if not mobile else None,'pageErrors':errors},ensure_ascii=False),flush=True)
        context.close()
    browser.close()
