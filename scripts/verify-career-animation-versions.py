"""Quickly decode and draw all unaltered workshop variants using shared code.
This is renderer-only coverage, not 104 game events or career transactions.
"""
import json
import os
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from playwright.sync_api import sync_playwright

root = Path(os.environ.get('PHASE25_ENGINEERING_BUILD', 'dist')).resolve()
player='/web/studio-animations/player/'
scripts=''.join('<script src="'+player+n+'.js"></script>' for n in ['program','scene','encounters','cues','moments','player'])
iframe="""<!doctype html><meta charset="utf-8"><link rel="stylesheet" href="%sstyle.css">
<main><header><select id="scene"></select><select id="variant"></select><button id="sound"></button></header>
<section><canvas></canvas><button id="status" hidden></button></section><fieldset>
<button id="wide"></button><button id="tall"></button><input type="range" min="0" step=".01" value="0">
<output></output><button id="play"></button><button id="again"></button><button id="skip"></button>
</fieldset></main>%s"""%(player,scripts)

class Handler(SimpleHTTPRequestHandler):
    def do_GET(self):
        if self.path=='/animation-versions/':
            payload=b'<!doctype html><meta charset=utf-8><base href="/"><iframe data-scene="A01"></iframe>'
            self.send_response(200)
            self.send_header('content-type','text/html')
            self.send_header('content-length',len(payload))
            self.end_headers()
            self.wfile.write(payload)
        else:
            super().do_GET()

    def log_message(self,*_):
        pass

server=ThreadingHTTPServer(('127.0.0.1',0),partial(Handler,directory=root))
Thread(target=server.serve_forever,daemon=True).start()
try:
    with sync_playwright() as p:
        browser=p.chromium.launch(executable_path=os.environ.get('CHROMIUM_BIN'),args=['--no-sandbox','--disable-dev-shm-usage'])
        for width,height,mode in [(1280,800,'desktop'),(390,844,'mobile')]:
            # Natural reduction uses manual frames and avoids 208 playback
            # waits. Continuous clock is verified separately by real media.
            page=browser.new_page(viewport={'width':width,'height':height},
                                 reduced_motion='reduce',service_workers='block')
            errors,response_errors=[],[]
            page.on('pageerror',lambda exc:errors.append(str(exc)))
            page.on('response',lambda r:response_errors.append((r.status,r.url))
                    if r.status>=400 and not r.url.endswith('/favicon.ico') else None)
            page.goto(f'http://127.0.0.1:{server.server_port}/animation-versions/')
            page.locator('iframe').evaluate('(el,html)=>{el.srcdoc=html}',iframe)
            frame=page.locator('iframe').element_handle().content_frame()
            frame.wait_for_function('typeof ready!=="undefined" && ready')
            rows=frame.evaluate("""async mode=>{
             muted=true;mode==='mobile'?$('#tall').click():$('#wide').click();
             const codes=[];
             for(let i=0;i<program.length;i++){
              menu.selectedIndex=i;
              choices.replaceChildren(...program[i].versions.map(v=>new Option(v.name)));
              for(let j=0;j<program[i].versions.length;j++){
               choices.selectedIndex=j;resume=false;time=0;
               await prepare();
               if(!ready||shots.length!==program[i].versions[j].shots.length)
                throw Error(menu.value+'/'+(j+1)+' not ready');
               if((canvas.width<canvas.height)!==(mode==='mobile'))
                throw Error('wrong mode '+mode);
               paint(duration*.52);paint(duration);
               if(!ctx.getImageData(canvas.width/2,canvas.height/2,1,1).data[3])
                throw Error('blank render '+menu.value+'/'+(j+1));
               codes.push(menu.value+'/'+(j+1));
              }
             }
             return codes;
            }""",mode)
            assert len(rows)==104 and len(set(rows))==104 and not errors and not response_errors,(
                len(rows),errors,response_errors)
            print(json.dumps({'chromium':browser.version,'viewport':[width,height],'mode':mode,
                 'renderedVariants':len(rows),'uniqueCodes':len({r.split('/')[0] for r in rows}),
                 'errors':errors,'responseErrors':response_errors}),flush=True)
            page.close()
        browser.close()
finally:
    server.shutdown()
