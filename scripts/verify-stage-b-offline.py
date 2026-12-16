"""Four approved narration leaves through the actual isolated root Worker."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from tempfile import TemporaryDirectory
from threading import Thread
import json
import os
import shutil
from playwright.sync_api import sync_playwright

pools=['weekday','holiday-morning','holiday-afternoon','holiday-evening']
prepare=r"""async ids=>{
 const sw=navigator.serviceWorker;
 await sw.register('/player-resource-sw.js');
 if(!sw.controller)await new Promise(r=>sw.addEventListener('controllerchange',r,{once:true}));
 const releaseId='a'.repeat(64),cache=await caches.open('teacher-hell-player-files-v1'),paths={};
 const files=['index.html','preview/web/ordinary-progression.js','preview/web/transition-narration.js',
   ...ids.map(x=>'preview/web/assets/narration/transitions/'+x+'.json')];
 for(const name of files){
  const response=await fetch('/'+name);
  if(!response.ok)throw Error(name);
  const bytes=await response.clone().arrayBuffer(),hash=await crypto.subtle.digest('SHA-256',bytes);
  const digest=Array.from(new Uint8Array(hash),x=>x.toString(16).padStart(2,'0')).join('');
  paths[name]=digest;
  await cache.put('/.player-cache/sha256/'+digest,response);
 }
 const record={manifest:{releaseId},paths};
 await cache.put('/.player-cache/release/'+releaseId,Response.json(record));
 await cache.put('/.player-cache/active',Response.json(record));
 return {releaseId,paths};
}"""
pin=r"""async releaseId=>{
 const {port1,port2}=new MessageChannel();
 const response=new Promise(r=>port1.onmessage=e=>r(e.data));
 navigator.serviceWorker.controller.postMessage({type:'pin-player-release',releaseId},[port2]);
 return await response;
}"""
read=r"""async ids=>{
 const {loadTransitionNarration}=await import('/preview/web/transition-narration.js');
 return Promise.all(ids.map(async id=>{
  try{return (await loadTransitionNarration(id)).length;}catch(error){return error.message;}
 }));
}"""

with TemporaryDirectory(prefix='stage-b-offline-') as d:
    root=Path(d)
    (root/'index.html').write_text('<p>offline narration probe</p>')
    (root/'player-resource-sw.js').write_text(Path('web/player-resource-sw.js').read_text().replace(
        "const entryMode = 'preview';", "const entryMode = 'root';"))
    target=root/'preview/web'
    for name in ['ordinary-progression.js','transition-narration.js',*[f'assets/narration/transitions/{p}.json' for p in pools]]:
        path=target/name
        path.parent.mkdir(parents=True,exist_ok=True)
        shutil.copyfile(Path('dist/web')/name,path)
    server=ThreadingHTTPServer(('127.0.0.1',0),partial(SimpleHTTPRequestHandler,directory=d))
    Thread(target=server.serve_forever,daemon=True).start()
    url=f'http://127.0.0.1:{server.server_port}/'
    with sync_playwright() as p:
        browser=p.chromium.launch(executable_path=os.environ.get('CHROMIUM_BIN'),args=['--no-sandbox'])
        context=browser.new_context()
        page=context.new_page()
        page.goto(url)
        seed=page.evaluate(prepare,pools)
        assert page.evaluate(pin,seed['releaseId'])['ok']
        context.set_offline(True)
        offline=context.new_page()
        assert offline.goto(url).from_service_worker
        assert offline.evaluate(pin,seed['releaseId'])['ok']
        result=offline.evaluate(read,pools)
        assert result==[3600,300,300,300],result
        awaitable="""async ([missing,corrupt])=>{
          const cache=await caches.open('teacher-hell-player-files-v1');
          await cache.delete('/.player-cache/sha256/'+missing);
          await cache.put('/.player-cache/sha256/'+corrupt,new Response('{}',{headers:{'content-type':'application/json'}}));
        }"""
        offline.evaluate(awaitable,[seed['paths'][f'preview/web/assets/narration/transitions/{p}.json'] for p in pools[:2]])
        bad=context.new_page()
        assert bad.goto(url).from_service_worker
        bad.evaluate(pin,seed['releaseId'])
        rejected=bad.evaluate(read,pools[:2])
        assert all(isinstance(x,str) for x in rejected),rejected
        print(json.dumps({'browser':browser.version,'verifiedCounts':result,'offline':True,'missingAndCorruptRejected':rejected},ensure_ascii=False))
        browser.close()
    server.shutdown()
