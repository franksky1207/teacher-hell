"""Abort one already-observed formal request in the isolated target profile."""
import argparse,functools,json,threading
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from pathlib import Path
from playwright.sync_api import sync_playwright
p=argparse.ArgumentParser(description=__doc__)
for x in ('dist','chrome','work','source-receipts','out'):p.add_argument('--'+x,type=Path,required=True)
p.add_argument('--port',type=int,default=42626);p.add_argument('--generation',type=int,default=10225);a=p.parse_args()
assert a.work.name in ('candidate','broad','candidate-early') and a.work.parent.name.startswith('v4-academic.')
rows=[json.loads(l) for l in a.source_receipts.read_text().splitlines()]
op=next(r for r in rows if r.get('request',{} ) and r['request']['expectedRevision']==a.generation)
class FreshHandler(SimpleHTTPRequestHandler):
 def log_message(self,*_):pass
 def end_headers(self):
  self.send_header('Cache-Control','no-store');super().end_headers()
with ThreadingHTTPServer(('127.0.0.1',a.port),functools.partial(FreshHandler,directory=a.dist)) as server:
 threading.Thread(target=server.serve_forever,daemon=True).start()
 with sync_playwright() as pw:
  ctx=pw.chromium.launch_persistent_context(str(a.work/'profile'),executable_path=str(a.chrome),args=['--no-sandbox','--disk-cache-dir='+str(a.work/'abort-network-cache')],service_workers='block')
  pg=ctx.new_page();cdp=ctx.new_cdp_session(pg);cdp.send('Network.enable');cdp.send('Network.setCacheDisabled',{'cacheDisabled':True});pg.goto(f'http://127.0.0.1:{a.port}/health-fixture.json')
  receipt=pg.evaluate("""async ({q,generation})=>{
   const {createIndexedDBStorage}=await import('/src/storage/indexeddb.js');
   const {createStoredSession}=await import('/src/storage/session.js');
   let injected=false;const id={factory:indexedDB,namespace:'test',testId:'preview-no-events',registerWorld:()=>{}};
   const storage=createIndexedDBStorage({...id,faults:{beforeCommit({transaction}){injected=true;transaction.abort();}}});
   const s=await createStoredSession(storage,1,{transactionSource:true,resident:true});
   const diskBefore=await storage.inspect(1,{readView:true}),start=s.token();
   if(start.revision!==generation||start.generation!==generation||start.attemptId!==q.attemptId)throw Error('Wrong isolated revision');
   let err;try{await s.execute(q,{expectedToken:start});}catch(e){err=e.code??e.name;}
   const diskAfter=await storage.inspect(1,{readView:true}),end=s.token();
   if(!injected||!err||JSON.stringify(diskBefore)!==JSON.stringify(diskAfter)||
      JSON.stringify(start)!==JSON.stringify(end)||s.canResume())throw Error('Aborted draft leaked');
   await storage.close();
   const fresh=createIndexedDBStorage(id),newSession=await createStoredSession(fresh,1,{transactionSource:true,resident:true});
   if(JSON.stringify(newSession.token())!==JSON.stringify(start))throw Error('Wrong committed source on reopen');
   await fresh.close();
   return {injected,nativeError:err,generation:start.generation,revision:start.revision,unchangedAuthority:true,retainedSessionInvalidated:true,strictReopenPassed:true};
  }""",{'q':op['request'],'generation':a.generation})
  ctx.close()
a.out.write_text(json.dumps(receipt,indent=2)+'\n');print(json.dumps(receipt))
