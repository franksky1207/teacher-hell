"""Ordinary-size V3, local-only formal import UI. Nothing writes a user profile."""
import hashlib,json,os,sys,tempfile,threading,time
from pathlib import Path
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from functools import partial
from playwright.sync_api import sync_playwright,expect
site,chrome,out=map(Path,sys.argv[1:])
fixture=(site/'fixture.json').read_bytes()
expected=hashlib.sha256(fixture).hexdigest()
class Handler(SimpleHTTPRequestHandler):
 def log_message(self,*_):pass
with ThreadingHTTPServer(('127.0.0.1',0),partial(Handler,directory=str(site))) as server,sync_playwright() as pw,tempfile.TemporaryDirectory(dir=site.parent) as profile:
 threading.Thread(target=server.serve_forever,daemon=True).start()
 origin=f'http://127.0.0.1:{server.server_port}'
 results={'inputBytes':len(fixture),'sha256':expected,'cases':{}}
 write=lambda:out.write_text(json.dumps(results,ensure_ascii=False,indent=2)+'\n')
 def launch():
  return pw.chromium.launch_persistent_context(profile,executable_path=str(chrome),args=['--no-sandbox'],viewport={'width':1366,'height':820})
 ctx=launch();page=ctx.pages[0];errs=[]
 dialogs=[];decisions=[]
 def dialog(d):
  dialogs.append([d.type,d.message])
  if d.type=='confirm' and decisions and decisions.pop(0):d.accept()
  else:d.dismiss()
 page.on('dialog',dialog)
 page.on('pageerror',lambda e:errs.append(str(e)))
 page.add_init_script("""(() => {
  const orig=Worker.prototype.postMessage;
  Worker.prototype.postMessage=function(packet,...args){
   if(window.__testDropReviewedImport && packet?.reviewedImport){
    this.terminate();queueMicrotask(()=>this.dispatchEvent(new Event('error')));return;
   }
   return orig.call(this,packet,...args);
  };
 })();""")
 try:
  page.goto(origin+'/')
  page.locator('[data-action="slots"]').click()
  expect(page.locator('.ui4-slot-card')).to_have_count(3)
  def inspection():
   return page.evaluate("""async () => {
    const {createIndexedDBStorage}=await import('/src/storage/indexeddb.js');
    const api=createIndexedDBStorage({factory:indexedDB,namespace:'test',testId:'preview-no-events'});
    try {return await Promise.all([1,2,3].map(async n=>{const x=await api.inspect(n);return {token:x.token,generation:x.generation};}));} finally {await api.close();}
   }""")
  def do_import(n,file,answers):
   card=page.locator('.ui4-slot-card').nth(n-1)
   details=card.locator('details')
   if details.get_attribute('open') is None:details.locator('summary').click()
   decisions.extend(answers)
   with page.expect_file_chooser() as chooser:card.locator(f'[data-action="import:{n}"]').click()
   chooser.value.set_files(file)
  def no_notice():
   expect(page.locator('.operation-status')).to_have_count(0,timeout=30000)
   expect(page.get_by_role('dialog',name='存檔匯入成功')).to_have_count(0)
  (site/'invalid.json').write_text('{broken')
  original=inspection();assert all(x['token'] is None for x in original)
  do_import(2,site/'fixture.json',[True])
  notice=page.get_by_role('dialog',name='存檔匯入成功')
  expect(notice.get_by_role('status')).to_contain_text('存檔 2 已成功匯入並保存',timeout=30000)
  expect(page.locator('[data-action="load:2"]')).to_be_visible()
  saved=inspection();assert saved[1]['generation']==1 and saved[1]['token'] and saved[0]==original[0] and saved[2]==original[2]
  notice.get_by_role('button',name='關閉').click()
  results['cases']['ack-success-after-slot-refresh']={'ok':True,'slots':saved}
  do_import(2,site/'fixture.json',[True,False]);no_notice()
  assert inspection()==saved
  results['cases']['second-overwrite-confirmation-cancel']={'ok':True}
  do_import(1,site/'fixture.json',[False]);no_notice()
  assert inspection()==saved
  results['cases']['import-confirmation-cancel']={'ok':True}
  do_import(1,site/'invalid.json',[]);no_notice()
  assert inspection()==saved and dialogs[-1][0]=='alert' and '匯入失敗' in dialogs[-1][1]
  results['cases']['invalid-json-no-notice']={'ok':True}
  page.evaluate('window.__testDropReviewedImport=true')
  count_before=len(dialogs)
  do_import(3,site/'fixture.json',[True])
  for _ in range(200):
   if len(dialogs)>=count_before+2:break
   page.wait_for_timeout(100)
  no_notice()
  assert inspection()==saved and dialogs[-1][0]=='alert' and '未收到匯入結果確認' in dialogs[-1][1]
  results['cases']['worker-transport-precommit-fault-no-notice']={'ok':True}
  assert not errs,errs
  results['browser']=ctx.browser.version if ctx.browser else page.evaluate('navigator.userAgent')
  ctx.close();ctx=launch();page=ctx.pages[0];page.goto(origin+'/')
  page.locator('[data-action="slots"]').click()
  expect(page.locator('[data-action="load:2"]')).to_be_visible()
  assert inspection()==saved
  card=page.locator('.ui4-slot-card').nth(1); card.locator('summary').click()
  for kind in ('json','gzip'):
   selector='export' if kind=='json' else 'export-gzip'
   with page.expect_download(timeout=30000) as pending:card.locator(f'[data-action="{selector}:2"]').click()
   raw=pending.value.path().read_bytes()
   if kind=='gzip':
    import gzip
    raw=gzip.decompress(raw)
   assert hashlib.sha256(raw).hexdigest()==expected
   results['cases'][f'{kind}-export-same-v3-after-restart']={'ok':True}
  page.locator('[data-action="load:2"]').click()
  expect(page.locator('main.game')).to_be_visible(timeout=30000)
  expect(page.locator('[data-action="panel"]')).to_be_visible()
  expect(page.locator('[data-action="notebook"]')).to_be_visible()
  page.locator('[data-action="notebook"]').click()
  expect(page.locator('.phase20-notebook')).to_be_visible(timeout=30000)
  results['cases']['playable-slot-teacher-notebook-open']={'ok':True}
  write()
  for seconds,name,tab in [(30,'30s-academics','academics'),(120,'120s-people','people')]:
   start=time.monotonic();page.wait_for_timeout(seconds*1000)
   waited=time.monotonic()-start;t0=time.monotonic()
   page.locator(f'[data-action="notebook-tab:{tab}"]').click()
   expect(page.locator(f'.phase20-notebook[data-notebook-topic="{tab}"]')).to_be_visible(timeout=40000)
   results['cases'][name]={'ok':True,'waitSeconds':round(waited,3),'clickToVisibleSeconds':round(time.monotonic()-t0,3)}
   write()
  results['sourceUnchanged']=hashlib.sha256((site/'fixture.json').read_bytes()).hexdigest()==expected
  results['status']='passed';write()
 except Exception as exc:
  results['status']='failed-or-fixture-limited';results['error']=str(exc);results['dialogs']=dialogs;write();raise
 finally:ctx.close()
