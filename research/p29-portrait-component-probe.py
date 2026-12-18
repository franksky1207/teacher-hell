from functools import partial
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from threading import Thread
from playwright.sync_api import sync_playwright
import json
from pathlib import Path
import os
ROOT=str(Path(__file__).resolve().parents[1])
class Quiet(SimpleHTTPRequestHandler):
 def log_message(self,*args): pass
server=ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=ROOT));Thread(target=server.serve_forever,daemon=True).start()
url=f'http://127.0.0.1:{server.server_port}/p29-test.html'
css=['game.css','story-view.css','calendar-view.css','phase20-ui.css','phase20-notebook.css','phase20-menu.css','career-guide.css','phase20-responsive.css','phase20-visual.css','rescue-card.css','loading-overlay.css']
html='''<!doctype html><html lang="zh-Hant"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">'''+''.join(f'<link rel="stylesheet" href="./web/{c}">' for c in css)+'''</head><body><div id="game-wait-underlay"><div id="app"></div></div><script type="module">
import {renderStoryView} from './web/story-view.js';
import {mountStoryPortraits} from './web/story-portraits.js';
const app=document.querySelector('#app');
window.run=async ({id,wear,expr,phone,large})=>{
 const root=document.documentElement;
 root.dataset.gameDevice=phone?'phone':'computer';root.dataset.gameInterface=phone?'phone':'desktop';root.dataset.avgTextSize=large?'large':'normal';
 const line=(await (await fetch('./web/assets/characters/students/'+id+'/'+id+'-narrations.json')).json()).narrations[wear][expr];
 const view={page:{text:line,speaker:null,presentation:'narration'},pageIndex:0,pageCount:1,sceneView:{label:'班級印象',speaker:'旁白',cast:[{kind:'student',name:'（測試）',artId:id,wear,expression:expr,position:'center'}]}};
 app.innerHTML='<main class="game game--story game--active-dialogue" data-revision="0"><div class="top">隔離立繪測試</div><nav class="game-nav"></nav><section class="states"></section>'+renderStoryView(view)+'</main>';
 const t=performance.now();await mountStoryPortraits(app);
 const c=app.querySelector('canvas'),reader=app.querySelector('.story-reader'),body=app.querySelector('.story-bottom-frame');
 const rgba=c.getContext('2d').getImageData(0,0,c.width,c.height).data;
 let pixels=0,top=c.height,bottom=-1,left=c.width,right=-1;
 for(let y=0;y<c.height;y+=4)for(let x=0;x<c.width;x+=4)if(rgba[(y*c.width+x)*4+3]>96){pixels++;top=Math.min(top,y);bottom=Math.max(bottom,y);left=Math.min(left,x);right=Math.max(right,x)}
 const rect=e=>{const {x,y,width,height}=e.getBoundingClientRect();return {x,y,width,height}};
 return {realArtReady:!!app.querySelector('.story-actor--art-ready'), canvas:[c.width,c.height], opaqueSamplePixels:pixels,canvasBounds:[left,top,right,bottom],readerRect:rect(reader),readerScrollHeight:reader.scrollHeight,readerClientHeight:reader.clientHeight,frameRect:rect(body),frameScrollHeight:body.scrollHeight,frameClientHeight:body.clientHeight,rootWidth:root.scrollWidth,innerWidth,innerHeight,ms:performance.now()-t,han:(line.match(/\p{Script=Han}/gu)||[]).length};
};
</script></body></html>'''
tests=[dict(id='student-001',wear='uniform-summer',expr='calm',phone=False,large=False,viewport=(1280,720)), dict(id='student-021',wear='sports-winter',expr='embarrassed',phone=True,large=False,viewport=(390,844)),dict(id='student-044',wear='uniform-winter',expr='sad',phone=True,large=True,viewport=(320,568))]
rows=[]
with sync_playwright() as p:
 browser=p.chromium.launch(**({'executable_path':os.environ['P29_CHROMIUM']} if 'P29_CHROMIUM' in os.environ else {}),args=['--no-sandbox'])
 for test in tests:
  page=browser.new_page(viewport=dict(zip(('width','height'),test['viewport'])),is_mobile=test['phone'],device_scale_factor=1,has_touch=test['phone'])
  page.route(url,lambda route:route.fulfill(status=200,body=html,content_type='text/html'))
  errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
  page.goto(url);page.wait_for_function('typeof window.run === "function"')
  result=page.evaluate('(arg)=>window.run(arg)',test)
  rows.append(dict(test=test,result=result,pageErrors=errors))
  page.close()
 browser.close()
server.shutdown()
print(json.dumps(rows,ensure_ascii=False,indent=2))

