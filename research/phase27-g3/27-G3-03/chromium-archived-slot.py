#!/usr/bin/env python3
"""Official UI, entirely fresh localhost profile. Original V3 is opened read-only."""
import argparse
from functools import partial
import gzip
import hashlib
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from importlib.metadata import version
import json
import os
from pathlib import Path
import platform
import sys
import tempfile
import threading
import time

import psutil
from playwright.sync_api import sync_playwright, expect

a = argparse.ArgumentParser(description=__doc__)
for name in ('dist','save','chrome','out'):
    a.add_argument('--'+name,type=Path,required=True)
a.add_argument('--static-fallback',type=Path)
a.add_argument('--mode',choices=('native','legacy','roundtrip','open-only','regression','backup-proof'),default='native')
a=a.parse_args()
SHA='2ba3f0efdce7eb796da5aca6728156b509b45260b499adabda05d5eed5df8e41'
SIZE=223196151
WAIT=145000
def sha(path):
    with path.open('rb') as f: return hashlib.file_digest(f,'sha256').hexdigest()
assert a.save.stat().st_size==SIZE and sha(a.save)==SHA
class Files(SimpleHTTPRequestHandler):
    def log_message(self,*_): pass
    def translate_path(self,path):
        actual=Path(super().translate_path(path))
        if actual.exists() or not a.static_fallback: return str(actual)
        rel=actual.relative_to(a.dist)
        if not (rel.as_posix().startswith(('content/','web/assets/')) or rel.name=='manifest.json'): return str(actual)
        return str(a.static_fallback/rel)
    def end_headers(self):
        self.send_header('Cache-Control','no-store')
        super().end_headers()

report={'input':{'bytes':SIZE,'sha256':SHA,'revision':18701},'mode':a.mode,'os':platform.platform(),
        'playwright':version('playwright'),'cases':[],'stages':[],'crashes':0,'pageErrors':0,
        'memorySamplingMs':300,'pssEverySamples':4}
def save():
    a.out.write_text(json.dumps(report,indent=2)+'\n')
proc=psutil.Process()
active=None
stop=threading.Event()
def monitor():
    cycle=0
    while not stop.wait(.3):
        r=active
        if not r: continue
        cycle+=1
        rss=pss=count=0;complete=True
        for child in proc.children(recursive=True):
            try:
                if not any(x in child.name().lower() for x in ('chrome','chromium')):continue
                count+=1
                rss+=child.memory_info().rss
                if cycle%4==0:
                    pss+=child.memory_full_info().pss
            except (psutil.Error,AttributeError): complete=False
        if not count: continue
        r['rssSamples']=r.get('rssSamples',0)+1
        r['peakRssBytes']=max(r.get('peakRssBytes',0),rss)
        if complete and cycle%4==0:
            r['pssSamples']=r.get('pssSamples',0)+1
            r['peakPssBytes']=max(r.get('peakPssBytes',0),pss)
threading.Thread(target=monitor,daemon=True).start()
def case(name,op):
    global active
    row={'name':name,'status':'started'}
    report['cases'].append(row);save();active=row
    t=time.perf_counter()
    try:
        row['result']=op();row['status']='ok';return row['result']
    except Exception as error:
        row['error']=type(error).__name__;row['status']='failed';raise
    finally:
        row['elapsedMs']=round(1000*(time.perf_counter()-t),1)
        active=None;save();print(name,row['status'],row['elapsedMs'],flush=True)
def digest_gzip(path):
    h=hashlib.sha256();count=0
    with gzip.open(path,'rb') as f:
        for chunk in iter(lambda:f.read(1024*1024),b''):
            count+=len(chunk);h.update(chunk)
    return count,h.hexdigest()

with tempfile.TemporaryDirectory(prefix='g302-ui-',dir=os.environ.get('TMPDIR')) as folder,ThreadingHTTPServer(('127.0.0.1',0),partial(Files,directory=str(a.dist))) as http,sync_playwright() as pw:
    threading.Thread(target=http.serve_forever,daemon=True).start()
    origin=f'http://127.0.0.1:{http.server_port}'
    area=Path(folder);profile=area/'profile'
    report['downloadBacking']='Single file retained via hard link, not a second 223 MB tmpfs copy'
    confirmations=[]; cancel=[]; alerts=[]
    def open_browser():
        c=pw.chromium.launch_persistent_context(str(profile),viewport={'width':1366,'height':820},
           executable_path=str(a.chrome),accept_downloads=True,args=['--no-sandbox'],
           ignore_default_args=['--disable-dev-shm-usage'],service_workers='block',downloads_path=str(area),reduced_motion='reduce')
        def route(r):
            url=r.request.url
            if not url.startswith(origin+'/'):return r.abort()
            if url.split('?')[0].endswith('/web/progress-worker.js'):
                probe="globalThis.phase26gPerf=(kind,start,details={})=>{if(kind.startsWith('current-')||kind==='input-read'||kind.startsWith('export-')||kind.startsWith('backup-')||kind.startsWith('archive-')||kind.startsWith('worker-'))console.debug('G302 '+JSON.stringify({kind,ms:performance.now()-start,...details}));};\n"
                return r.fulfill(status=200,content_type='text/javascript',body=probe+(a.dist/'web/progress-worker.js').read_text())
            return r.continue_()
        c.route('**/*',route)
        page=c.new_page();page.set_default_timeout(WAIT)
        def console(message):
            if message.text.startswith('G302 '):
                row=json.loads(message.text[5:])
                if active:row['case']=active['name']
                report['stages'].append(row);save()
        def crash(_):
            report['crashes']+=1;save()
        def error(_):
            report['pageErrors']+=1;save()
        def dialog(d):
            if d.type=='confirm':
                confirmations.append(d.type)
                if cancel:cancel.pop();d.dismiss()
                else:d.accept()
            else:alerts.append(d.message.split('：')[0]);d.dismiss()
        page.add_init_script('''{
          const C=window.Worker;window.Worker=new Proxy(C,{construct(target,args,receiver){
            const w=Reflect.construct(target,args,receiver),send=w.postMessage.bind(w);
            w.postMessage=(req,...rest)=>{(window.archiveTestRequests??=[]).push(Object.keys(req));return send(req,...rest);};
            return w;
          }});
        }''')
        page.on('console',console);page.on('crash',crash);page.on('pageerror',error);page.on('dialog',dialog)
        report['browser']=page.evaluate('navigator.userAgent')
        page.goto(origin+'/',wait_until='domcontentloaded')
        page.locator('[data-action="slots"]').click()
        expect(page.locator('.ui4-slot-card')).to_have_count(3,timeout=WAIT)
        return c,page
    def details(page,slot):
        card=page.locator('.ui4-slot-card').nth(slot-1)
        handle=card.locator('summary')
        if not handle.evaluate('(el)=>el.parentElement.open'):handle.click()
        return card
    def import_ui(page,slot,file,*,reject=False,cancelled=False):
        card=details(page,slot); n=len(alerts);conf=len(confirmations)
        with page.expect_file_chooser(timeout=WAIT) as event:card.locator(f'[data-action="import:{slot}"]').click()
        event.value.set_files(file)
        if reject:
            deadline=time.monotonic()+20
            while len(alerts)==n and time.monotonic()<deadline:page.wait_for_timeout(100)
            assert len(alerts)==n+1 and len(confirmations)==conf
        elif cancelled:
            deadline=time.monotonic()+WAIT/1000
            while len(confirmations)==conf and time.monotonic()<deadline:page.wait_for_timeout(100)
            expect(page.locator('.operation-status')).to_have_count(0,timeout=WAIT)
            assert len(confirmations)==conf+1 and not cancel
        else:expect(card).to_contain_text('唯讀查閱',timeout=WAIT)
        return {'alerts':len(alerts)-n,'confirmations':len(confirmations)-conf}
    def export_ui(page,slot,form):
        card=details(page,slot)
        selector=f'[data-action="export{"-gzip" if form=="gzip" else ""}:{slot}"]'
        with page.expect_download(timeout=WAIT) as event:card.locator(selector).click()
        download=event.value;name=download.suggested_filename
        suffix='.json.gz' if form=='gzip' else '.json'
        assert name.endswith(suffix)
        path=area/(form+str(slot)+suffix)
        # The diagnostic temp filesystem is RAM-backed. A Playwright save_as
        # would keep its own temporary copy in addition to our reimport copy.
        os.link(download.path(),path)
        download.delete()
        count,digest=digest_gzip(path) if form=='gzip' else (path.stat().st_size,sha(path))
        assert count==SIZE and digest==SHA
        return {'bytes':path.stat().st_size,'unwrappedBytes':count,'sha256':digest,'format':form}
    def meta(page,slot):
        # Read-only token/count sampling; never materialize the pages in UI.
        return page.evaluate('''async slot=>{
         const {createIndexedDBStorage}=await import('/src/storage/indexeddb.js');
         const storage=createIndexedDBStorage({factory:indexedDB,namespace:'test',testId:'preview-no-events'});
         try{
          const x=await storage.inspect(slot,{readView:true});
          return {generation:x.generation,revision:x.token?.revision??null,layout:x.authority?.[0]??null,
           fragments:x.authority?.[0]===5?x.authority[4]:null};
         }finally{await storage.close();}
        }''',slot)
    c,p=open_browser()
    try:
        if a.mode=='legacy':
            def seed_legacy():
                p.evaluate("()=>{const f=document.createElement('input');f.id='fixture';f.type='file';document.body.append(f);}")
                p.locator('#fixture').set_input_files(a.save)
                return p.evaluate('''async()=>{
                 const {createIndexedDBStorage}=await import('/src/storage/indexeddb.js');
                 const {prepareVerifiedImport}=await import('/src/storage/verified-import.js');
                 const storage=createIndexedDBStorage({factory:indexedDB,namespace:'test',testId:'preview-no-events',legacyPages:true});
                 try{
                   const v=await prepareVerifiedImport(document.getElementById('fixture').files[0]);
                   const r=await storage.writeVerified(1,v.capsule,null,{expectedGeneration:0});
                   return {revision:r.token.revision,generation:r.token.generation};
                 }finally{await storage.close();}
                }''')
            case('legacy test fixture persisted',seed_legacy)
        else:
            dst=2 if a.mode=='backup-proof' else 1
            case('original JSON imports into empty native slot '+str(dst),lambda:import_ui(p,dst,a.save))
        first=meta(p,2 if a.mode=='backup-proof' else 1);assert first['revision']==18701 and first['layout']==('legacy-pages' if a.mode=='legacy' else 5)
        report['sourceNativeSlot']=first;save()
        if a.mode=='backup-proof':
            c.close();c,p=open_browser()
            case('disk-backed JSON input re-exports exact after restart',lambda:export_ui(p,2,'json'))
            def reject_corrupt():
                p.evaluate('''async()=>{const db=await new Promise((ok,no)=>{
                 const q=indexedDB.open('teacher-hell:test:preview-no-events:v1:slot2',1);
                 q.onupgradeneeded=()=>q.transaction.abort();q.onsuccess=()=>ok(q.result);q.onerror=()=>no(q.error);});
                 try{await new Promise((ok,no)=>{const tx=db.transaction('pages','readwrite'),pages=tx.objectStore('pages'),q=pages.openCursor();
                  q.onsuccess=()=>{const row=q.result;row.update({...row.value,hash:'0'.repeat(64)});};
                  tx.oncomplete=ok;tx.onabort=()=>no(tx.error);});}finally{db.close();}
                }''')
                n=len(alerts);p.locator('[data-action="load:2"]').click()
                deadline=time.monotonic()+30
                while len(alerts)==n and time.monotonic()<deadline:p.wait_for_timeout(100)
                assert len(alerts)==n+1
                expect(p.locator('.phase20-completion')).to_have_count(0)
                assert meta(p,2)==first
                return {'corruptCopyRefused':True,'sourceUnchanged':True}
            case('corrupt copy cannot enter archive with unchanged head',reject_corrupt)
        elif a.mode in ('open-only','regression'):
            c.close();c,p=open_browser()
            def open_archive():
                p.locator('[data-action="load:1"]').click()
                view=p.locator('main.phase20-completion')
                expect(view).to_contain_text('三年完成・唯讀',timeout=WAIT)
                expect(view).to_contain_text('2029-06-29')
                expect(view.locator('[data-action="ending-open"]')).to_have_count(1)
                expect(view.locator('[data-action="progress"],[data-action^="summer-advance:"],[data-action="ending-seal"],[data-action*="retry"]')).to_have_count(0)
                return {'revision':18701,'readonly':True}
            case('cold UI opens sealed archive',open_archive)
            if a.mode=='regression':
                before=meta(p,1)
                def readonly_controls():
                    rejected=p.evaluate('''()=>{const before=(window.archiveTestRequests??[]).length;
                      for(const action of ['progress','phase20-retry','summer-advance:seal','ending-seal','review-ack:spoof']){
                        const b=document.createElement('button');b.dataset.action=action;
                        document.querySelector('main.game').append(b);b.click();b.remove();
                      }
                      return (window.archiveTestRequests??[]).length===before;
                    }''')
                    assert rejected and meta(p,1)==before
                    return {'noWriteMessages':True,'tokenUnchanged':True}
                case('read-only controls send no write or retry',readonly_controls)
                def wait_view(selector):
                    target=p.locator(selector).first
                    deadline=time.monotonic()+WAIT/1000
                    while not target.is_visible() and time.monotonic()<deadline:
                        skip=p.get_by_role('button',name='略過動畫',exact=True)
                        if skip.count() and skip.first.is_visible():skip.first.click()
                        else:p.wait_for_timeout(125)
                    expect(target).to_be_visible(timeout=1000)
                def notebook_ending():
                    expect(p.locator('.summer-admissions')).to_contain_text('完整生涯已封存')
                    summary=p.locator('.story > p').all_text_contents()
                    p.locator('[data-action="notebook"]').click()
                    wait_view('.phase20-notebook')
                    p.locator('[data-action="notebook-tab:career"]').click()
                    wait_view('.phase20-notebook[data-notebook-topic="career"]')
                    p.locator('[data-action="notebook-career-mode:rating"]').click()
                    wait_view('.phase20-rating')
                    rating=p.locator('.phase20-rating > p').nth(1).inner_text()
                    p.get_by_role('button',name='關閉',exact=True).click()
                    p.locator('[data-action="ending-open"]').click()
                    wait_view('[data-phase22-ending]')
                    destinations=None
                    for _ in range(44):
                        if p.get_by_role('region',name='學生最終去向').count():
                            destinations=p.get_by_role('region',name='學生最終去向').locator('p').first.inner_text()
                            break
                        n=p.locator('[data-story-action="next"]')
                        if not n.count():break
                        n.click();p.wait_for_timeout(220)
                    assert destinations and '升學' in destinations
                    p.locator('[data-action="ending-close"]').click()
                    assert meta(p,1)==before
                    return {'summary':summary,'rating':rating,'destinationsTotals':destinations,'tokenUnchanged':True}
                case('archived rating and ending destination playback',notebook_ending)
                c.close();c,p=open_browser()
                case('restarted UI opens sealed archive',open_archive)
                assert meta(p,1)==before
                c.close();c,p=open_browser()
                case('native JSON backup download',lambda:export_ui(p,1,'json'))
                case('native gzip backup download',lambda:export_ui(p,1,'gzip'))
                case('gzip backup import to slot 2',lambda:import_ui(p,2,area/'gzip1.json.gz'))
                c.close();c,p=open_browser()
                case('JSON backup import to slot 3',lambda:import_ui(p,3,area/'json1.json'))
                assert meta(p,1)==meta(p,2)==meta(p,3)==before
                c.close();c,p=open_browser()
                case('slot 2 restored JSON exact',lambda:export_ui(p,2,'json'))
                case('slot 3 restored gzip exact',lambda:export_ui(p,3,'gzip'))
                def reject_corrupt():
                    p.evaluate('''async()=>{const db=await new Promise((ok,no)=>{
                     const q=indexedDB.open('teacher-hell:test:preview-no-events:v1:slot3',1);
                     q.onupgradeneeded=()=>q.transaction.abort();q.onsuccess=()=>ok(q.result);q.onerror=()=>no(q.error);});
                     try{await new Promise((ok,no)=>{const tx=db.transaction('pages','readwrite'),pages=tx.objectStore('pages'),q=pages.openCursor();
                      q.onsuccess=()=>{const row=q.result;row.update({...row.value,hash:'0'.repeat(64)});};
                      tx.oncomplete=ok;tx.onabort=()=>no(tx.error);});}finally{db.close();}
                    }''')
                    n=len(alerts);p.locator('[data-action="load:3"]').click()
                    deadline=time.monotonic()+30
                    while len(alerts)==n and time.monotonic()<deadline:p.wait_for_timeout(100)
                    assert len(alerts)==n+1
                    expect(p.locator('.phase20-completion')).to_have_count(0)
                    assert meta(p,1)==before
                    return {'corruptCopyRefused':True,'sourceUnchanged':True}
                case('corrupt copy cannot enter archive with unchanged head',reject_corrupt)
        else:
            if a.mode=='legacy':c.close();c,p=open_browser()
            if a.mode!='roundtrip':case('JSON UI download from slot 1',lambda:export_ui(p,1,'json'))
            case('gzip UI download from slot 1',lambda:export_ui(p,1,'gzip'))
            assert meta(p,1)==first
            if a.mode!='legacy':
                case('gzip UI import into empty slot 2',lambda:import_ui(p,2,area/'gzip1.json.gz'))
                if a.mode=='roundtrip':c.close();c,p=open_browser()
                case('JSON UI import into empty slot 3',lambda:import_ui(p,3,a.save if a.mode=='roundtrip' else area/'json1.json'))
                report['afterImports']=[meta(p,slot) for slot in (1,2,3)]
                assert report['afterImports']==[first]*3
                c.close();c,p=open_browser()
                case('slot 2 cold strict read and re-export',lambda:export_ui(p,2,'gzip'))
                case('slot 3 cold strict read and re-export',lambda:export_ui(p,3,'json'))
                damaged=area/'invalid.json.gz';damaged.write_bytes(b'\x1f\x8b\x08')
                case('bad gzip does not overwrite slot 1',lambda:import_ui(p,1,damaged,reject=True))
                if a.mode!='roundtrip':
                    cancel.append(True)
                    case('cancel after review does not overwrite slot 1',lambda:import_ui(p,1,area/'gzip1.json.gz',cancelled=True))
                assert meta(p,1)==first
                if a.mode=='roundtrip':c.close();c,p=open_browser()
                def readonly():
                    p.locator('[data-action="load:2"]').click()
                    expect(p.locator('.phase20-completion')).to_contain_text('三年完成・唯讀',timeout=WAIT)
                    expect(p.locator('[data-action="progress"],[data-action^="summer-advance:"],[data-action="ending-seal"]')).to_have_count(0)
                    return {'revision':18701,'readonly':True}
                case('completed slot normal UI read-only',readonly)
        report['complete']=True
    finally:
        report['sourceAfterSha256']=sha(a.save);assert report['sourceAfterSha256']==SHA
        save();stop.set();c.close()
