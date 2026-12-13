"""Import only a hash-pinned portable fixture into a brand-new isolated profile."""
import argparse,functools,hashlib,json,threading
from pathlib import Path
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from playwright.sync_api import sync_playwright
p=argparse.ArgumentParser()
for k in ('dist','chrome','fixture','profile'):p.add_argument('--'+k,required=True,type=Path)
p.add_argument('--sha',required=True);p.add_argument('--port',required=True,type=int);a=p.parse_args()
raw=a.fixture.read_bytes()
assert not a.profile.exists() and hashlib.sha256(raw).hexdigest()==a.sha
class Handler(SimpleHTTPRequestHandler):
 def log_message(self,*_):pass
 def do_GET(self):
  if self.path!='/fixture.json':return super().do_GET()
  self.send_response(200);self.send_header('Content-Type','application/json');self.send_header('Content-Length',str(len(raw)));self.end_headers();self.wfile.write(raw)
with ThreadingHTTPServer(('127.0.0.1',a.port),functools.partial(Handler,directory=str(a.dist))) as srv,sync_playwright() as pw:
 threading.Thread(target=srv.serve_forever,daemon=True).start()
 ctx=pw.chromium.launch_persistent_context(str(a.profile),executable_path=str(a.chrome),args=['--no-sandbox','--disable-dev-shm-usage','--disk-cache-size=16777216'],service_workers='block')
 pg=ctx.new_page();pg.goto(f'http://127.0.0.1:{a.port}/health-fixture.json')
 result=pg.evaluate("""async()=>{const [{createIndexedDBStorage},{createStoredSession}]=await Promise.all([import('/src/storage/indexeddb.js'),import('/src/storage/session.js')]);
 const d=createIndexedDBStorage({factory:indexedDB,namespace:'test',testId:'preview-no-events'}),s=await createStoredSession(d,1);
 const text=await(await fetch('/fixture.json')).text(),review=await s.reviewImport(text);
 if(review.token!==null)throw Error('Expected fresh isolated slot');
 const r=await s.import(text,{expectedToken:review.token});
 if(!r.committed||await s.export()!==text)throw Error('Strict V3 migration not exact');
 await d.close();return {revision:r.token.revision,generation:r.token.generation,exact:true};
 }""")
 ctx.close();print(json.dumps(dict(result,sha256=a.sha,bytes=len(raw))))
