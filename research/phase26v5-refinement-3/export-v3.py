"""Export from an isolated real Chromium profile with no gameplay window."""
import argparse,functools,json,threading
from pathlib import Path
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from playwright.sync_api import sync_playwright
p=argparse.ArgumentParser(description=__doc__)
for k in ('dist','chrome','work','out'):p.add_argument('--'+k,type=Path,required=True)
p.add_argument('--port',type=int,default=42626);p.add_argument('--generation',type=int,required=True);a=p.parse_args()
assert (a.work/'runner.lock').is_file() and (a.work/'career.json').is_file(), 'Provide only a bounded-UI fixture copy'
class Handler(SimpleHTTPRequestHandler):
 def log_message(self,*_):pass
 def end_headers(self):self.send_header('Cache-Control','no-store');super().end_headers()
with ThreadingHTTPServer(('127.0.0.1',a.port),functools.partial(Handler,directory=a.dist)) as srv,sync_playwright() as pw:
 threading.Thread(target=srv.serve_forever,daemon=True).start()
 browser=pw.chromium.launch_persistent_context(str(a.work/'profile'),executable_path=str(a.chrome),args=['--no-sandbox','--disk-cache-dir='+str(a.work/'export-network')],service_workers='block')
 page=browser.new_page();page.goto(f'http://127.0.0.1:{a.port}/health-fixture.json')
 with page.expect_download(timeout=300000) as f:
  mark=page.evaluate("""async expected=>{
   const {createIndexedDBStorage}=await import('/src/storage/indexeddb.js');
   const storage=createIndexedDBStorage({factory:indexedDB,namespace:'test',testId:'preview-no-events'});
   const {token}=await storage.inspect(1);await storage.close();
   if(token?.generation!==expected||token?.revision!==expected)throw Error('isolation head mismatch');
   const w=new Worker('/web/progress-worker.js',{type:'module'}),t=performance.now();
   try{const out=await new Promise((yes,no)=>{w.onmessage=e=>yes(e.data);w.onerror=no;w.postMessage({slot:1,export:true});});
    if(!out.ok)throw Error(out.message??out.code);
    const a=document.createElement('a');a.href=URL.createObjectURL(out.blob);a.download='paired.json';a.click();
    return {generation:expected,formalExportMs:performance.now()-t,bytes:out.blob.size};
   }finally{w.terminate();}
  }""",a.generation)
 f.value.save_as(a.out);browser.close()
print(json.dumps(mark))
