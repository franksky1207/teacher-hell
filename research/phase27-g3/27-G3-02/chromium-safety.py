#!/usr/bin/env python3
"""Serve the short V3 regression fixture and test native IndexedDB/Worker safety."""
import argparse,functools,json,threading
from pathlib import Path
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from playwright.sync_api import sync_playwright,expect

p=argparse.ArgumentParser(description=__doc__)
for key in ('site','chrome','out'):
    p.add_argument('--'+key,type=Path,required=True)
a=p.parse_args()
class Handler(SimpleHTTPRequestHandler):
    def log_message(self,*_):pass
with ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Handler,directory=str(a.site))) as server,sync_playwright() as pw:
    threading.Thread(target=server.serve_forever,daemon=True).start()
    origin=f'http://127.0.0.1:{server.server_port}'
    browser=pw.chromium.launch(executable_path=str(a.chrome),args=['--no-sandbox'])
    try:
        page=browser.new_page()
        page.goto(origin+'/diagnostic.html')
        report=page.evaluate("""async()=>{
          const {verifyBackupSafety}=await import('/chromium-safety.mjs');
          const raw=await (await fetch('/fixture.json')).text();
          return {browser:navigator.userAgent,results:await verifyBackupSafety(raw)};
        }""")
        report['viewports']=[]
        variants=[
            ('desktop',{'viewport':{'width':1366,'height':820}}),
            ('phone-portrait',{'user_agent':'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148 Safari/604.1','viewport':{'width':390,'height':844},'is_mobile':True,'has_touch':True}),
            ('tablet-landscape',{'user_agent':'Mozilla/5.0 (iPad; CPU OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Safari/604.1','viewport':{'width':1180,'height':820},'is_mobile':True,'has_touch':True})
        ]
        for label,options in variants:
            ui=browser.new_page(**options)
            try:
                dialogs=[]
                ui.on('dialog',lambda d:(dialogs.append(d.type),d.dismiss()))
                ui.goto(origin+'/')
                ui.locator('[data-action="slots"]').click()
                ui.evaluate("""async()=>{
                  const {createIndexedDBStorage}=await import('/src/storage/indexeddb.js');
                  const {prepareVerifiedImport}=await import('/src/storage/verified-import.js');
                  const s=createIndexedDBStorage({factory:indexedDB,namespace:'test',testId:'preview-no-events'});
                  try{
                    const c=await prepareVerifiedImport(await (await fetch('/fixture.json')).blob());
                    await s.writeVerified(1,c.capsule,null,{expectedGeneration:0});
                  }finally{await s.close();}
                }""")
                ui.reload()
                ui.locator('[data-action="slots"]').click()
                card=ui.locator('.ui4-slot-card').first
                card.locator('summary').click()
                gz=card.locator('[data-action="export-gzip:1"]');raw=card.locator('[data-action="export:1"]')
                expect(gz).to_be_visible();expect(raw).to_be_visible()
                expect(gz).to_be_enabled();expect(raw).to_be_enabled()
                first=card.locator('.ui4-slot-card__more-actions button').first.get_attribute('data-action')
                assert first=='export-gzip:1'
                with ui.expect_file_chooser() as chooser:card.locator('[data-action="import:1"]').click()
                accept=chooser.value.element.get_attribute('accept')
                assert {'.json','.json.gz'}.issubset(set(accept.split(',')))
                with ui.expect_download() as download:gz.click()
                assert download.value.suggested_filename.endswith('.json.gz')
                with ui.expect_file_chooser() as again:card.locator('[data-action="import:1"]').click()
                again.value.set_files(download.value.path())
                for _ in range(40):
                    if dialogs:break
                    ui.wait_for_timeout(100)
                expect(ui.locator('.operation-status')).to_have_count(0)
                assert dialogs==['confirm']
                unchanged=ui.evaluate("""async()=>{
                  const {createIndexedDBStorage}=await import('/src/storage/indexeddb.js');
                  const s=createIndexedDBStorage({factory:indexedDB,namespace:'test',testId:'preview-no-events'});
                  try{return (await s.inspect(1)).generation===1;}finally{await s.close();}
                }""")
                assert unchanged
                report['viewports'].append({'viewport':label,'gzipDefault':True,'jsonOption':True,
                    'gzipDownload':True,'cancelUnchanged':True})
            finally:ui.close()
        a.out.write_text(json.dumps(report,indent=2)+'\n')
    finally:
        browser.close()
