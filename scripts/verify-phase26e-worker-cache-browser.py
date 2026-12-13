"""Short isolated Chromium test through the unmodified production save Worker."""
from hashlib import sha256
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
import json
import os

from playwright.sync_api import sync_playwright


ROOT = Path(__file__).resolve().parent.parent
WORKER_URL = '/web/progress-worker.js'
WORKER_SHA = sha256((ROOT / WORKER_URL.lstrip('/')).read_bytes()).hexdigest()

# Observe native calls without modifying or replacing their inputs/results. Import
# the exact production Worker; the passive counters are installed before the first request.
OBSERVER = r"""
const counts={pageReads:0,stateGets:0,writes:0};
for(const [name,key,store] of [
  ['getAll','pageReads','pages'], ['get','stateGets','state'],
  ['put','writes'], ['add','writes'], ['clear','writes'], ['delete','writes'],
]){
  const original=IDBObjectStore.prototype[name];
  IDBObjectStore.prototype[name]=function(...args){
    if(!store||this.name===store)counts[key]++;
    return Reflect.apply(original,this,args);
  };
}
import '/web/progress-worker.js';
const productionHandler=self.onmessage;
self.onmessage=event=>{
  if(event.data?.observeNativeIdbCounts===true)self.postMessage({...counts});
  else productionHandler(event);
};
"""


class Handler(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(ROOT), **kwargs)

    def log_message(self, *_):
        pass

    def do_GET(self):
        if self.path == '/cache-probe-worker.js':
            response = OBSERVER.encode()
            self.send_response(200)
            self.send_header('Content-Type', 'text/javascript')
            self.send_header('Content-Length', str(len(response)))
            self.end_headers()
            self.wfile.write(response)
        else:
            super().do_GET()


class TestServer(ThreadingHTTPServer):
    request_queue_size=64
    def handle_error(self,request,address):
        kind=__import__('sys').exc_info()[0]
        if kind not in (BrokenPipeError,ConnectionResetError):super().handle_error(request,address)


def main():
    server = TestServer(('127.0.0.1', 0), Handler)
    Thread(target=server.serve_forever, daemon=True).start()
    origin = f'http://127.0.0.1:{server.server_port}'
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(
            executable_path=os.environ.get('CHROMIUM_BIN'),
            args=['--no-sandbox', '--disable-dev-shm-usage'],
        )
        ctx = browser.new_context(service_workers='block')
        tab_a, tab_b = ctx.new_page(), ctx.new_page()
        errors = []
        for page in [tab_a, tab_b]:
            page.on('pageerror', lambda error: errors.append(str(error)))
            page.goto(f'{origin}/package.json')
        tab_b.evaluate(r"""async()=>{
          const {createSave,encodeSave}=await import('/src/storage/format.js');
          const {createIndexedDBStorage}=await import('/src/storage/indexeddb.js');
          const {createIntegratedDirectOpening}=await import('/src/runtime/opening.js');
          const {createDirectAbilityDraft}=await import('/src/player/direct-ability-draft.js');
          const seed=881,difficulty='normal';
          const opening=createIntegratedDirectOpening({
            seed,difficulty,subject:'數學',careerKey:'phase26e-worker-cache',taipeiDate:'2026-12-12',
            abilityDraft:createDirectAbilityDraft(seed,difficulty)
          });
          const encoded=encodeSave(createSave(opening,opening));
          const storage=createIndexedDBStorage({factory:indexedDB,namespace:'test',testId:'preview-no-events'});
          const a=await storage.write(1,encoded,null),b=await storage.write(2,encoded,null);
          window.fixture={encoded,storage,encodeSave,tokens:[a.token,b.token]};
        }""")
        checks = []

        def check(result, label):
            assert result, label
            checks.append(label)

        tab_a.evaluate(r"""()=>{
          const worker=new Worker('/cache-probe-worker.js',{type:'module'});
          window.ask=message=>new Promise((resolve,reject)=>{
            const t=setTimeout(()=>{cleanup();reject(Error('save worker timeout'));},15000);
            function cleanup(){clearTimeout(t);worker.removeEventListener('message',received);worker.removeEventListener('error',failed);}
            function received(event){cleanup();setTimeout(()=>resolve(event.data),35);}
            function failed(event){cleanup();reject(Error(event.message));}
            worker.addEventListener('message',received);
            worker.addEventListener('error',failed);
            worker.postMessage(message);
          });
        }""")

        def ask(**message):
            return tab_a.evaluate('message=>ask(message)', message)

        def counters():
            return ask(observeNativeIdbCounts=True)

        def replace(slot, token):
            return tab_b.evaluate(r"""async({slot,token})=>{
              const {storage,encoded}=fixture;
              return (await storage.write(slot,encoded,token)).token;
            }""", {'slot': slot, 'token': token})

        def same_view(reply):
            return {k: v for k, v in reply.items() if k in ('ok','projection')}

        raw = tab_a.evaluate(r"""async()=>Array.from(new Uint8Array(
          await crypto.subtle.digest('SHA-256',await (await fetch('/web/progress-worker.js')).arrayBuffer())
        ),x=>x.toString(16).padStart(2,'0')).join('')""")
        check(raw == WORKER_SHA, 'exact production Worker bytes served')
        expected = tab_b.evaluate('fixture.tokens')
        check(expected[0] == expected[1], 'same v3 installed into slot 1 and 2 with identical tokens')
        first = ask(slot=1, cacheRead=True)
        token1 = first['record']['token']
        check(first['ok'] and token1 == expected[0], 'slot 1 cacheRead reads formal token')
        check(counters()['pageReads'] == 1, 'cold read fetched authoritative pages once')
        fence_only = ask(slot=2, checkViewToken=True, maintainReading=True, token=token1, authority=first['record']['authority'])
        check(fence_only['ok'] and counters()['pageReads'] == 1, 'foreground pulse for a missing owner never restores another world')
        teacher1 = ask(slot=1, view='teacher', token=token1)
        check(teacher1['ok'] and teacher1['projection'], 'formal teacher view succeeds')
        renew = ask(slot=1, checkViewToken=True, maintainReading=True, token=token1, authority=first['record']['authority'])
        check(renew['ok'] and renew['reading']['entries'] == 1, 'foreground pulse renews the existing compact read lease only')
        checked = ask(slot=1, checkViewToken=True, token=token1)
        check(checked['ok'] and checked['viewTokenCurrent'], 'unchanged live token accepts memoized projection')
        check(same_view(ask(slot=1, view='teacher', token=token1)) == same_view(teacher1), 'same-token repeated projection equals first')
        check(counters()['pageReads'] == 1, 'unchanged repeat uses resident pages, not a second full read')
        check(counters()['stateGets'] >= 8, 'unchanged reads still inspect live metadata')
        slot2 = ask(slot=2, cacheRead=True)
        check(slot2['ok'] and slot2['record']['token'] == token1, 'slot 2 returns its own formal v3 despite equal token')
        check(counters()['pageReads'] == 2, 'equal token cannot reuse resident data across slots')
        check(same_view(ask(slot=2, view='teacher', token=token1)) == same_view(teacher1), 'same v3 in slot 2 yields same projection')
        changed2 = replace(2, token1)
        check(changed2['generation'] == token1['generation'] + 1, 'independent second tab advances generation')
        check(ask(slot=2, view='teacher', token=token1)['code'] == 'STALE', 'view rejects old token with resident slot 2')
        check(counters()['pageReads'] == 2, 'stale token is denied by metadata without reading replacement world')
        stale_pulse = ask(slot=2, checkViewToken=True, maintainReading=True, token=token1, authority=first['record']['authority'])
        check(stale_pulse['code'] == 'STALE' and counters()['pageReads'] == 2, 'foreground pulse rejects changed generation without preloading')
        check(same_view(ask(slot=2, view='teacher', token=changed2)) == same_view(teacher1), 'new generation permits unchanged logical v3')
        check(ask(slot=1, checkViewToken=True, token=token1,authority=first['record']['authority'])['viewTokenCurrent'], 'slot 2 write leaves slot 1 token current')
        check(same_view(ask(slot=1, view='teacher', token=token1)) == same_view(teacher1), 'switch back reads slot 1')
        check(counters()['pageReads'] == 4, 'switch back fetches authoritative slot 1 pages')
        changed1 = replace(1, token1)
        out = ask(slot=1, checkViewToken=True, token=token1)
        check(not out['ok'] and out['code'] == 'STALE', 'checkViewToken rejects memoized projection after another tab writes')
        check(counters()['pageReads'] == 4, 'stale metadata check does not load saved pages')
        check(same_view(ask(slot=1, view='teacher', token=changed1)) == same_view(teacher1), 'fresh token reads post-invalidation view')
        check(counters()['pageReads'] == 5, 'invalidated resident must be rebuilt from storage')
        # Use a purposely counterless header in this isolated fixture only.
        # Old v3 data remains eligible via strict read; it cannot use the shortcut.
        def legacy_counter(remove):
            return tab_b.evaluate(r'''async remove=>{
              const db=await new Promise((resolve,reject)=>{
                const r=indexedDB.open('teacher-hell:test:preview-no-events:v1:slot1',1);
                r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);
              });
              await new Promise((resolve,reject)=>{
                const tx=db.transaction('state','readwrite'),states=tx.objectStore('state');
                if(remove)states.delete('generation');
                else{const r=states.get('save');r.onsuccess=()=>states.put(r.result.token.generation,'generation');}
                tx.oncomplete=resolve;tx.onabort=()=>reject(tx.error);
              });db.close();
            }''', remove)
        legacy_counter(True)
        check(ask(slot=1, checkViewToken=True, token=changed1)['viewTokenCurrent'], 'counterless legacy record uses verified memo fence fallback')
        check(counters()['pageReads'] == 6, 'counterless fallback strictly reads the actual payload')
        legacy_counter(False)
        check(counters()['writes'] == 0, 'Worker did not change any pages or metadata')
        untouched = tab_b.evaluate(r"""async()=>{
          const {storage,encoded,encodeSave}=fixture;
          const one=await storage.read(1),two=await storage.read(2),three=await storage.inspect(3);
          await storage.close();
          return [one.token,two.token,three.token,encodeSave(one.payload)===encoded&&encodeSave(two.payload)===encoded];
        }""")
        check(untouched == [changed1, changed2, None, True], 'full v3 exact and only deliberate writes survived; slot 3 empty')
        check(not errors, 'zero uncaught browser page errors')
        print(json.dumps({
            'browser': browser.version, 'worker_sha256': WORKER_SHA,
            'checks': checks, 'passed': len(checks), 'failed': 0,
            'native_worker_idb_counts': counters(),
            'scope': 'isolated seed 881 formal opening; no full career; no player database',
        }, ensure_ascii=False))
        ctx.close()
        browser.close()
    server.shutdown()


if __name__ == '__main__':
    main()
