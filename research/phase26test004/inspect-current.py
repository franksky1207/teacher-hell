"""Read-only size attribution of the current TEST-004 image."""
import argparse,functools,json,threading
from pathlib import Path
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from playwright.sync_api import sync_playwright
p=argparse.ArgumentParser(description=__doc__)
for k in ['dist','chrome','profile','output']:p.add_argument('--'+k,type=Path,required=True)
a=p.parse_args()
class Handler(SimpleHTTPRequestHandler):
 def log_message(self,*_):pass
with ThreadingHTTPServer(('127.0.0.1',42604),functools.partial(Handler,directory=str(a.dist))) as server:
 threading.Thread(target=server.serve_forever,daemon=True).start()
 with sync_playwright() as pw:
  chromium=pw.chromium.launch_persistent_context(str(a.profile),executable_path=a.chrome,args=['--no-sandbox','--disable-dev-shm-usage'])
  page=chromium.new_page();page.goto('http://127.0.0.1:42604/health-fixture.json')
  out=page.evaluate(r"""async()=>{
  const dbName='teacher-hell:test:preview-no-events:test004:slot1';
  const names=(await indexedDB.databases()).map(d=>d.name);
  if(!names.includes(dbName))return {missingHead:true,missingDatabase:true,databases:names};
  const db=await new Promise((yes,no)=>{const q=indexedDB.open(dbName,1);
   q.onupgradeneeded=()=>q.transaction.abort();q.onsuccess=()=>yes(q.result);q.onerror=()=>no(q.error);});
  try{return await new Promise((yes,no)=>{
   const tx=db.transaction(['state','records'],'readonly'),h=tx.objectStore('state').get('save'),q=tx.objectStore('records').openCursor(),groups={};let total=0,count=0;
   q.onsuccess=()=>{const c=q.result;if(!c)return;const r=c.value,[type,path]=JSON.parse(r.key);count++;total+=r.bytes;
    const label=type==='row'?path.join('/'):path[0]==='opening'?'opening':'other current fields';
    const v=groups[label]??={count:0,bytes:0,max:0};
    v.count++;v.bytes+=r.bytes;v.max=Math.max(v.max,r.bytes);c.continue();};
   tx.oncomplete=()=>{
    if(!h.result)return yes({missingHead:true,missingDatabase:false,databases:names,records:count,totalCurrentBytes:total});
    yes({records:count,totalCurrentBytes:total,rev:h.result.token.revision,generation:h.result.token.generation,digest:h.result.digest,groups});
   };
   tx.onabort=()=>no(tx.error);
  });}finally{db.close();}
 }""")
  chromium.close()
a.output.write_text(json.dumps(out,ensure_ascii=False,indent=2)+'\n')
print(json.dumps(out,ensure_ascii=False))
