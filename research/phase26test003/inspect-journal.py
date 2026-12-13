"""Read-only byte attribution from the actual completed isolated journal."""
import argparse,functools,json,threading
from pathlib import Path
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from playwright.sync_api import sync_playwright
p=argparse.ArgumentParser(description=__doc__)
for k in ('dist','chrome','profile','output'):p.add_argument('--'+k,type=Path,required=True)
a=p.parse_args()
class Handler(SimpleHTTPRequestHandler):
 def log_message(self,*_):pass
with ThreadingHTTPServer(('127.0.0.1',42603),functools.partial(Handler,directory=str(a.dist))) as server:
 threading.Thread(target=server.serve_forever,daemon=True).start()
 with sync_playwright() as pw:
  browser=pw.chromium.launch_persistent_context(str(a.profile),executable_path=a.chrome,args=['--no-sandbox','--disable-dev-shm-usage'])
  pg=browser.new_page();pg.goto('http://127.0.0.1:42603/health-fixture.json')
  out=pg.evaluate(r"""async()=>{
    const db=await new Promise((yes,no)=>{
      const r=indexedDB.open('teacher-hell:test:preview-no-events:test003:slot1',1);
      r.onupgradeneeded=()=>r.transaction.abort();r.onsuccess=()=>yes(r.result);r.onerror=()=>no(r.error);
    });
    try{return await new Promise((ok,bad)=>{
      const tx=db.transaction(['state','journal'],'readonly'),head=tx.objectStore('state').get('save'),
      j=tx.objectStore('journal').openCursor(),e=new TextEncoder(),buckets=new Map();
      let rows=0,bytes=0,base=0,keys=0;
      j.onsuccess=()=>{
       const c=j.result;if(!c)return;
       const r=c.value;rows++;bytes+=r.bytes;
       if(r.kind==='base')base+=r.bytes;
       else for(const edit of JSON.parse(r.body)){
        keys++;
        const path=edit[1].slice(0,5).map(k=>typeof k==='number'?'[index]':k).join('/');
        const size=e.encode(JSON.stringify(edit)).length;
        const prior=buckets.get(path)??{path,bytes:0,count:0,max:0};
        prior.bytes+=size;prior.count++;prior.max=Math.max(prior.max,size);buckets.set(path,prior);
       }
       c.continue();
      };
      tx.oncomplete=()=>ok({revision:head.result.token.revision,generation:head.result.token.generation,head:head.result.digest,
        rows,bodyBytes:bytes,baseBytes:base,deltaBytes:bytes-base,keys,largestFields:[...buckets.values()].sort((a,b)=>b.bytes-a.bytes).slice(0,30)});
      tx.onabort=()=>bad(tx.error);
    });}finally{db.close();}
  }""")
  browser.close()
a.output.write_text(json.dumps(out,ensure_ascii=False,indent=2)+'\n')
print(json.dumps(out,ensure_ascii=False))
