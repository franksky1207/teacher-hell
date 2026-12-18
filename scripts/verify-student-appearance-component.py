"""Local-only Chromium/WebKit verification for the shared production component.
No standalone game mode or persistent public test page is created.
Usage: P29_CHROMIUM=/path/to/chromium python scripts/verify-student-appearance-component.py
Optional: P29_BROWSER=webkit, P29_REPORT=/tmp/report.json, P29_SCREENSHOTS=/tmp/screens
"""
import json, os
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).resolve().parents[1]
engine=os.environ.get('P29_BROWSER','chromium')
report=Path(os.environ.get('P29_REPORT','/tmp/p29-component-result.json'))
shots=Path(os.environ.get('P29_SCREENSHOTS','/tmp/p29-component-shots'))
shots.mkdir(parents=True,exist_ok=True)
class Quiet(SimpleHTTPRequestHandler):
    def log_message(self,*args): pass
server=ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=ROOT))
Thread(target=server.serve_forever,daemon=True).start()
url=f'http://127.0.0.1:{server.server_port}/'
# Browser interception only; test markup never exists in a deployed tree.
html='''<!doctype html><html lang="zh-Hant"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<link rel="stylesheet" href="./web/story-view.css"><link rel="stylesheet" href="./web/student-appearance.css">
<style>html,body,#host{height:100%;width:100%;margin:0;overflow:hidden}body{font-family:"Noto Sans CJK TC",sans-serif}</style></head>
<body><div id="host"></div><script type="module">
import {createStudentAppearanceView} from './web/student-appearance-view.js';
window.records={ready:[],finish:[],errors:[],display:[]};window.allowed=true;
window.component=createStudentAppearanceView(document.querySelector('#host'),{retainAfterComplete:true,retries:1,timeoutMs:6000,
 playable:()=>window.allowed,onReady:c=>records.ready.push(c.artId+'/'+c.wear+'/'+c.expression),
 onDisplayed:c=>{records.display.push(c.artId+'/'+c.wear+'/'+c.expression)},onComplete:x=>records.finish.push(x.outcome),
 onError:e=>records.errors.push(e.message)});
window.select=(id,wear,expression,campus,options={})=>component.show({artId:id,wear,expression,campus,seat:21,name:'林小瑜'},options);
window.inspect=()=>{
 const canvas=document.querySelector('.student-appearance__portrait'),copy=document.querySelector('.student-appearance__copy');
 const actor=document.querySelector('.student-appearance__person'),stage=document.querySelector('[data-student-appearance]');
 const p=document.querySelector('.student-appearance__text');
 if(!canvas)return null;
 const pixels=canvas.getContext('2d').getImageData(0,0,canvas.width,canvas.height).data;
 let opaque=0;for(let i=3;i<pixels.length;i+=64)if(pixels[i]>96)opaque++;
 return {id:canvas.dataset.storyPortrait,wear:canvas.dataset.storyWear,expression:canvas.dataset.expression,opaque,text:p.textContent,
  artReady:actor.classList.contains('story-actor--art-ready'),title:stage.querySelector('h1,h2,h3')?.textContent??null,
  identity:stage.querySelector('.student-appearance__identity').textContent,background:stage.querySelector('.student-appearance__background').dataset.sceneAsset,
  scrollHeight:copy.scrollHeight,clientHeight:copy.clientHeight,
  documentWidth:document.documentElement.scrollWidth,innerWidth,phase:stage.dataset.phase,state:component.snapshot(),
  canvasRect:canvas.getBoundingClientRect().toJSON(),panelRect:stage.querySelector('.student-appearance__panel').getBoundingClientRect().toJSON()};
};
</script></body></html>'''
rows=[]
def load(page):
    page.route(url,lambda route:route.fulfill(status=200,body=html,content_type='text/html; charset=utf-8'))
    page.goto(url)
    page.wait_for_function('Boolean(window.component)',polling=100)
def choice(page,id,wear,exp,campus,opts=None):
    result=page.evaluate('(a)=>window.select(...a)',[id,wear,exp,campus,opts or {}])
    assert result is True,result
    inspection=page.evaluate('inspect()')
    data=json.loads((ROOT/'web/assets/characters/students'/id/(id+'-narrations.json')).read_text())
    assert inspection['text']==data['narrations'][wear][exp],inspection
    assert inspection['id']==id and inspection['expression']==exp and inspection['wear']==wear
    assert inspection['artReady'] and inspection['opaque']>0,inspection
    assert not inspection['title'] and inspection['identity']=='21號 林小瑜'
    assert inspection['documentWidth']==inspection['innerWidth'],inspection
    assert inspection['canvasRect']['width']>10 and inspection['canvasRect']['height']>10
    assert inspection['panelRect']['height']>25 and inspection['clientHeight']>30,inspection
    if page.viewport_size['height']>=480:
        canvas=inspection['canvasRect']; assert abs(canvas['x']+canvas['width']/2-page.viewport_size['width']/2)<2,inspection
    return inspection
try:
    with sync_playwright() as p:
        kwargs={}
        if engine=='chromium':
            kwargs['args']=['--no-sandbox','--disable-dev-shm-usage','--single-process']
            if os.environ.get('P29_CHROMIUM'): kwargs['executable_path']=os.environ['P29_CHROMIUM']
        browser=getattr(p,engine).launch(headless=True,**kwargs)
        page=browser.new_page(viewport={'width':1280,'height':720})
        requests=[];page.on('request',lambda r:requests.append(r.url));page_errors=[];page.on('pageerror',lambda e:page_errors.append(str(e)))
        load(page)
        assert not requests or not any('-narrations.json' in u for u in requests)
        for index,(id,wear,exp,campus,vp,large) in enumerate([
            ('student-001','uniform-summer','calm',True,{'width':1280,'height':720},False),
            ('student-001','uniform-summer','angry',True,{'width':1280,'height':720},False),
            ('student-021','sports-winter','embarrassed',False,{'width':390,'height':844},False),
            ('student-044','uniform-winter','sad',False,{'width':320,'height':568},True),
            ('student-003','sports-summer','happy',True,{'width':390,'height':844},False),
            ('student-032','uniform-summer','surprised',False,{'width':844,'height':390},True),
        ]):
            page.set_viewport_size(vp)
            page.evaluate('(x)=>document.documentElement.dataset.avgTextSize=x','large' if large else 'normal')
            inspection=choice(page,id,wear,exp,campus,{'auto':False,'paused':True})
            page.screenshot(path=str(shots/f'{engine}-{index+1}.png'))
            rows.append({'type':'representative-render','viewport':vp,'inspection':inspection})
        first_png=[u for u in requests if 'student-001-full-sheet-uniform-summer.png' in u]
        first_text=[u for u in requests if 'student-001-narrations.json' in u]
        assert len(first_png)==1,first_png
        assert len(first_text)==1,first_text
        rows.append({'type':'same-sheet-cache','pngRequests':len(first_png),'textRequests':len(first_text)})
        page.set_viewport_size({'width':1280,'height':720})
        page.evaluate("document.documentElement.dataset.avgTextSize='normal'")
        choice(page,'student-021','uniform-summer','happy',False,{'auto':True})
        page.wait_for_timeout(900)
        page.evaluate('component.pause()')
        before=page.evaluate('component.snapshot().elapsedMs');assert before>0,before
        page.wait_for_timeout(350)
        after=page.evaluate('component.snapshot().elapsedMs');assert before==after,(before,after)
        page.evaluate('component.resume();window.allowed=false')
        page.wait_for_timeout(350)
        assert page.evaluate('component.snapshot().elapsedMs')==before
        page.evaluate('window.allowed=true')
        page.wait_for_timeout(200)
        assert page.evaluate('component.snapshot().elapsedMs')>before
        page.evaluate('component.skip();component.skip()')
        page.wait_for_function('records.finish.length===1',polling=100)
        page.wait_for_timeout(500)
        assert page.evaluate('records.finish')==['skipped']
        rows.append({'type':'pause-focus-single-flight-skip','elapsedMs':before,'finish':page.evaluate('records.finish')})
        # Manual mode never increments the reading clock; finish is explicit.
        choice(page,'student-021','uniform-summer','sad',False,{'auto':False})
        page.wait_for_timeout(550)
        assert page.evaluate('component.snapshot().elapsedMs')==0
        page.evaluate('component.finish()')
        page.wait_for_function('records.finish.length===2',polling=100)
        assert page.evaluate('records.finish')[-1]=='completed'
        rows.append({'type':'manual-finish','outcome':page.evaluate('records.finish')[-1]})
        # Verify ordinary automatic completion with the actual Han-rate and
        # both fades, without artificially advancing the browser clock.
        choice(page,'student-001','uniform-summer','happy',False,{'auto':True})
        start=page.evaluate('performance.now()')
        duration=page.evaluate(r"document.querySelector('.student-appearance__text').textContent.match(/\p{Script=Han}/gu).length*1000/6.5")
        page.wait_for_function('records.finish.length===3',timeout=15000,polling=100)
        elapsed=page.evaluate('performance.now()')-start
        assert duration+600<=elapsed<=duration+3000,(duration,elapsed)
        rows.append({'type':'full-auto-completion','durationMs':duration,'actualMs':elapsed})
        # Competing loads: latest selector must win, no old callbacks or text/art mismatch.
        page.evaluate('''()=>{window.first=select('student-029','sports-winter','calm',false,{auto:false,paused:true});
          window.second=select('student-040','uniform-winter','sad',false,{auto:false,paused:true})}''')
        page.wait_for_function("inspect()?.id==='student-040'&&inspect().artReady",polling=100)
        final=page.evaluate('inspect()');assert final['id']=='student-040' and final['expression']=='sad'
        page.wait_for_timeout(1500)
        assert page.evaluate('inspect()')['id']=='student-040'
        rows.append({'type':'latest-selection-wins','inspection':final})
        # Simulate a native compositor which withholds all rAF callbacks
        # while foreground focus and visibility remain real. This exercises
        # the shared clock's single-flight bounded watchdog.
        page.evaluate('()=>{window.nativeRAF=window.requestAnimationFrame;window.requestAnimationFrame=()=>987654321;}')
        assert page.evaluate('document.hasFocus()&&!document.hidden')
        choice(page,'student-001','uniform-summer','calm',False,{'auto':True})
        page.wait_for_function("component.snapshot().phase==='reading'&&component.snapshot().elapsedMs>0",timeout=5000,polling=100)
        watchdog_elapsed=page.evaluate('component.snapshot().elapsedMs')
        page.evaluate('component.pause()')
        page.wait_for_timeout(350)
        assert page.evaluate('component.snapshot().elapsedMs')==watchdog_elapsed
        page.evaluate('component.resume();component.skip();component.skip()')
        page.wait_for_function('records.finish.length===4',timeout=5000,polling=100)
        assert page.evaluate('records.finish')[-1]=='skipped'
        page.evaluate('()=>{window.requestAnimationFrame=window.nativeRAF;}')
        rows.append({'type':'foreground-compositor-watchdog','elapsedMs':watchdog_elapsed,'finish':page.evaluate('records.finish')[-1]})
        # Real intercepted response failure must close after the bounded retry, not display a substitute.
        page.route('**/student-043-narrations.json',lambda r:r.abort())
        failures=page.evaluate("select('student-043','uniform-summer','calm',false,{auto:true})")
        assert failures is False
        assert page.evaluate("document.querySelector('[data-student-appearance]').hidden")
        rows.append({'type':'bounded-resource-failure','errors':page.evaluate('records.errors')})
        browser.close()
        assert not page_errors,page_errors
        report.write_text(json.dumps({'engine':engine,'passed':True,'results':rows,'pageErrors':page_errors},ensure_ascii=False,indent=2))
finally:
    server.shutdown()
print(report)
