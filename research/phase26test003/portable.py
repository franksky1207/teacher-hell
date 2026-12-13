"""Re-import the real unchanged private TEST-002 portable V3 into a fresh slot."""
import argparse,functools,hashlib,json,threading
from pathlib import Path
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from playwright.sync_api import sync_playwright
p=argparse.ArgumentParser(description=__doc__)
for k in ['dist','chrome','fixture','output']:p.add_argument('--'+k,required=True,type=Path)
a=p.parse_args()
sha=hashlib.file_digest(a.fixture.open('rb'),'sha256').hexdigest()
assert sha=='3c4a4c0c73758b833ec90055aeec7579597f810f02bc479c096dfd9d8215ce62'
class Handler(SimpleHTTPRequestHandler):
 def log_message(self,*_):pass
 def do_GET(self):
  if self.path!='/approved-fixture.json':return super().do_GET()
  b=a.fixture.read_bytes()
  self.send_response(200);self.send_header('Content-Type','application/json');self.send_header('Content-Length',str(len(b)));self.end_headers();self.wfile.write(b)
with ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Handler,directory=str(a.dist))) as srv:
 threading.Thread(target=srv.serve_forever,daemon=True).start()
 with sync_playwright() as pw:
  browser=pw.chromium.launch(executable_path=a.chrome,args=['--no-sandbox','--disable-dev-shm-usage'])
  pg=browser.new_page();pg.goto(f'http://127.0.0.1:{srv.server_port}/health-fixture.json')
  data=pg.evaluate(r"""async(expected)=>{
    const [{createIndexedDBStorage},{createStoredSession}]=await Promise.all([import('/src/storage/indexeddb.js'),import('/src/storage/session.js')]);
    const old=await (await fetch('/approved-fixture.json')).text();
    const make=()=>createIndexedDBStorage({factory:indexedDB,namespace:'test',testId:'actual-test002-portable'});
    let db=make(),s=await createStoredSession(db,2);
    const review=await s.reviewImport(old);
    const earned=await s.import(old,{expectedToken:review.token});
    if(!earned.committed)throw Error('Native portable import did not commit');
    await db.close();db=make();s=await createStoredSession(db,2);
    const restored=await s.export(),bytes=new TextEncoder().encode(restored);
    const actual=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),x=>x.toString(16).padStart(2,'0')).join('');
    if(expected!==actual||old!==restored)throw Error('Portable format or bytes changed');
    await db.close();return {result:'exact',slot:2,token:earned.token,sha256:actual,bytes:bytes.length};
  }""",sha)
  browser.close()
a.output.write_text(json.dumps(data,ensure_ascii=False,indent=2)+'\n');print(data)
