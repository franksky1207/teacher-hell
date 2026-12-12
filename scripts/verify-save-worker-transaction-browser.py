"""Native Worker termination at controlled storage boundaries, using only engineering-local IndexedDB."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from threading import Thread
import json, os
from playwright.sync_api import sync_playwright

class QuietHandler(SimpleHTTPRequestHandler):
    def log_message(self, *_):
        pass

server=ThreadingHTTPServer(('127.0.0.1',0),partial(QuietHandler,directory='dist'))
Thread(target=server.serve_forever,daemon=True).start()
with sync_playwright() as p:
    browser=p.chromium.launch(executable_path=os.environ.get('CHROMIUM_BIN'),args=['--no-sandbox','--disable-dev-shm-usage'])
    context=browser.new_context(service_workers='block')
    page=context.new_page()
    page.goto(f'http://127.0.0.1:{server.server_port}/manifest.json')
    result=page.evaluate("""async () => {
      const idbURL=new URL('/src/storage/indexeddb.js',location.href).href;
      const {createIndexedDBStorage}=await import(idbURL);
      const {createStoredSession}=await import('/src/storage/session.js');
      const {createIntegratedDirectOpening}=await import('/src/runtime/opening.js');
      const {createDirectAbilityDraft}=await import('/src/player/direct-ability-draft.js');
      const adapter=createIndexedDBStorage({factory:indexedDB,namespace:'test',testId:'save-worker-timing-qa'});
      const session=await createStoredSession(adapter,1);
      const seed=944,difficulty='normal';
      await session.initialize(createIntegratedDirectOpening({seed,difficulty,subject:'數學',careerKey:'worker-timing-qa',taipeiDate:'2026-12-12',abilityDraft:createDirectAbilityDraft(seed,difficulty)}));
      const phases={};
      for(const stage of ['received-before-write','native-transaction-in-flight']){
        const before=await adapter.read(1);
        const source=`
          import {createIndexedDBStorage} from ${JSON.stringify(idbURL)};
          self.onmessage=async({data})=>{
            const driver=createIndexedDBStorage({factory:indexedDB,namespace:'test',testId:'save-worker-timing-qa',
              faults:{beforeCommit({transaction}){
                self.postMessage('native-transaction-in-flight');
                // Deterministic test-only barrier, without using a clock to guess commit.
                const store=transaction.objectStore('state');
                const keep=()=>{const r=store.get('generation');r.onsuccess=keep;};keep();
              }}});
            try{
              const before=await driver.read(1);
              if(data==='received-before-write'){self.postMessage(data);return;}
              await driver.write(1,before.payload,before.token);
              self.postMessage('unexpected-completion');
            }catch(error){self.postMessage({error:error.message});}
          };
        `;
        const href=URL.createObjectURL(new Blob([source],{type:'text/javascript'}));
        const worker=new Worker(href,{type:'module'});
        try{
          const observed=await new Promise((resolve,reject)=>{
            const timer=setTimeout(()=>reject(Error('No Worker test barrier reached')),15000);
            worker.onmessage=e=>{clearTimeout(timer);resolve(e.data);};
            worker.onerror=e=>{clearTimeout(timer);reject(Error(e.message));};
            worker.postMessage(stage);
          });
          if(observed!==stage)throw Error(JSON.stringify(observed));
          worker.terminate();
          const after=await Promise.race([adapter.read(1),new Promise((_,reject)=>setTimeout(()=>reject(Error('Native read did not resume')),15000))]);
          if(JSON.stringify(after)!==JSON.stringify(before))throw Error('Interrupted Worker changed the protected slot');
          phases[stage]='unchanged committed token and v3 payload, native read resumes';
        }finally{worker.terminate();URL.revokeObjectURL(href);}
      }
      await adapter.close();
      return phases;
    }""")
    print(json.dumps({'browser':browser.version,**result},ensure_ascii=False))
    context.close()
    browser.close()
