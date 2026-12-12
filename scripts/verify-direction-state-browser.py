"""H-03 short, isolated Chromium checks. No three-year play or player profiles.
The HTTP-only test overlay inserts a deterministic native-IDB commit barrier;
production files and v3 payloads are not altered. Option test is a component
using the formal renderer/gate, not a claimed T/G admission/game receipt.
Run: CHROMIUM_BIN=/tmp/chromium python scripts/verify-direction-state-browser.py
"""
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from threading import Thread
from pathlib import Path
import json, os
from playwright.sync_api import sync_playwright, expect
ROOT=Path(__file__).resolve().parent.parent
COMPONENT='''<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="/web/game.css"><link rel="stylesheet" href="/web/story-view.css"><link rel="stylesheet" href="/web/phase20-responsive.css"><div id="app"></div><section id="rotate" hidden tabindex="-1"><h2></h2></section><script type="module">
import {renderStoryView} from '/web/story-view.js';
import {installGameDevice} from '/web/game-device.js';
const app=document.querySelector('#app');
const gate=installGameDevice(window,app,document.querySelector('#rotate'));
window.optionState={selected:null,confirmed:0};
const choices=Array.from({length:4},(_,i)=>({id:'option-'+i,text:'隔離選項 '+(i+1)}));
function paint(){app.innerHTML=renderStoryView({page:{text:'方向限制元件測試',presentation:'narration'},pageIndex:0,pageCount:1,choices,
 ...(optionState.selected?{confirmation:{optionId:optionState.selected,text:choices.find(c=>c.id===optionState.selected).text}}:{})});}
app.addEventListener('click',e=>{if(!gate.allowed())return;const b=e.target.closest('[data-story-action]');if(!b)return;
 if(b.dataset.storyAction==='select')optionState.selected=b.dataset.optionId;
 if(b.dataset.storyAction==='confirm')optionState.confirmed++;
 if(b.dataset.storyAction==='cancel')optionState.selected=null;paint();});paint();window.componentReady=true;
</script>'''
BARRIER='''
              if(globalThis.__rotationHold){
                globalThis.__rotationHold=false;
                let holding=true;
                const release=e=>{if(e.data?.__rotationRelease){e.stopImmediatePropagation();holding=false;self.removeEventListener('message',release,true);}};
                self.addEventListener('message',release,true);
                self.postMessage({__rotationBarrier:true});
                const keep=()=>{const read=store.get('generation');read.onsuccess=()=>{if(holding)keep();};};keep();
              }
'''
class Handler(SimpleHTTPRequestHandler):
 def __init__(self,*a,**kw):super().__init__(*a,directory=ROOT,**kw)
 def do_GET(self):
  path=self.path.split('?')[0]
  if path=='/':self.path='/web/index.html';return super().do_GET()
  text=None
  if path=='/rotation-component':text=COMPONENT
  elif path=='/src/storage/indexeddb.js':
   text=(ROOT/path.lstrip('/')).read_text()
   needle='faults.beforeCommit?.({slot,transaction:tx});'
   assert text.count(needle)==1
   text=text.replace(needle,needle+BARRIER)
  elif path=='/web/progress-worker.js':
   text=(ROOT/path.lstrip('/')).read_text()
   needle='self.onmessage=async({data})=>{'
   assert text.count(needle)==1
   text=text.replace(needle,needle+'\n globalThis.__rotationHold=data.__rotationHold===true;')
  if text is None:return super().do_GET()
  self.send_response(200);self.send_header('Content-Type','text/html; charset=utf-8' if path=='/rotation-component' else 'text/javascript; charset=utf-8');self.end_headers();self.wfile.write(text.encode())
 def log_message(self,*a):pass
server=ThreadingHTTPServer(('127.0.0.1',0),Handler);Thread(target=server.serve_forever,daemon=True).start()
URL=f'http://127.0.0.1:{server.server_port}'
SHIM='''(()=>{const Real=window.Worker;window.rotationWrites=0;window.rotationBarriers=0;window.armRotationHold=false;window.heldRotationWorker=null;
window.Worker=class extends EventTarget{constructor(url,options){super();this.real=new Real(url,options);
for(const type of ['message','messageerror','error'])this.real.addEventListener(type,event=>{
 if(type==='message'&&event.data?.__rotationBarrier){window.rotationBarriers++;window.heldRotationWorker=this;return;}
 this.dispatchEvent(type==='message'?new MessageEvent(type,{data:event.data}):new Event(type));});}
postMessage(data){if(data.request||data.initialize||data.summerAdvance){window.rotationWrites++;if(window.armRotationHold){window.armRotationHold=false;data={...data,__rotationHold:true};}}this.real.postMessage(data);}
release(){this.real.postMessage({__rotationRelease:true});}terminate(){this.real.terminate();}};})();'''
SNAP='''async()=>{const {createIndexedDBStorage}=await import('/src/storage/indexeddb.js');const db=createIndexedDBStorage({factory:indexedDB,namespace:'test',testId:'preview-no-events'});try{const r=await db.read(1);return {token:r.token,date:r.payload?.world.position.date};}finally{await db.close();}}'''
def rotate(cdp,portrait):
 cdp.send('Emulation.setDeviceMetricsOverride',{'width':393 if portrait else 852,'height':852 if portrait else 393,'deviceScaleFactor':1,'mobile':True,'screenOrientation':{'type':'portraitPrimary' if portrait else 'landscapePrimary','angle':0 if portrait else 90}})
def action(page,key):page.locator('[data-action='+json.dumps(key,ensure_ascii=False)+']').click(timeout=45000)
def skip_optional_opening_animation(page):
 # Keep the actual opening AVG and its v3 writes under test. If 25-B's
 # visual-only C06 precedes it, use the normal player Skip control, not JS.
 page.wait_for_function("""() => {
   const visible = element => element?.getClientRects().length && getComputedStyle(element).visibility !== 'hidden';
   const animation = document.querySelector('.career-animation-layer iframe[data-scene="C06"]');
   const narration = document.querySelector('[data-phase21d-narration]');
   return visible(animation) || (visible(narration) && !narration.closest('[inert]'));
 }""",timeout=60000)
 opening=page.locator('.career-animation-layer').filter(has=page.locator('iframe[data-scene="C06"]'))
 if opening.is_visible():
  opening.get_by_role('button',name='略過動畫',exact=True).click(timeout=45000)
  expect(opening).to_have_count(0)
  return True
 return False
def blocked_input(page,selector):
 page.locator(selector).evaluate("e=>{e.dispatchEvent(new MouseEvent('click',{bubbles:true,cancelable:true}));e.dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',bubbles:true,cancelable:true}));}")
with sync_playwright() as p:
 browser=p.chromium.launch(executable_path=os.environ.get('CHROMIUM_BIN'),args=['--no-sandbox','--disable-dev-shm-usage'])
 context=browser.new_context(viewport={'width':393,'height':852},is_mobile=True,has_touch=True,service_workers='block',user_agent='Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Mobile Safari/604.1')
 context.add_init_script(SHIM);page=context.new_page();errors=[];page.on('pageerror',lambda e:errors.append(str(e)));cdp=context.new_cdp_session(page);rotate(cdp,True)
 page.goto(URL,wait_until='domcontentloaded');action(page,'slots');action(page,'new:1');page.locator('[name="teacher-surname"]').fill('林');page.locator('[name="teacher-given-name"]').fill('明德');action(page,'teacher');action(page,'subjects');action(page,'subject:數學');action(page,'review');action(page,'create')
 opening_animation_skipped=skip_optional_opening_animation(page)
 expect(page.locator('[data-phase21d-narration]')).to_be_visible(timeout=60000)
 expect(page.locator('.story-page-number')).to_have_text('1／5')
 before=page.evaluate(SNAP);writes=page.evaluate('rotationWrites')
 rotate(cdp,False);expect(page.locator('.phase20-rotate-notice')).to_be_visible();blocked_input(page,'[data-story-action="next"]');page.wait_for_timeout(100)
 assert page.evaluate(SNAP)==before and page.evaluate('rotationWrites')==writes
 rotate(cdp,True);expect(page.locator('.story-page-number')).to_have_text('1／5');expect(page.locator('[data-phase21d-narration]')).to_be_visible()
 # Hold the next real narration-page mutation after native IDB requests queue.
 page.evaluate('armRotationHold=true');page.locator('[data-story-action="next"]').click();page.wait_for_function('rotationBarriers===1',timeout=45000)
 rotate(cdp,False);expect(page.locator('.phase20-rotate-notice')).to_be_visible();blocked_input(page,'[data-story-action="next"]')
 assert page.evaluate('rotationWrites')==writes+1
 page.evaluate('heldRotationWorker.release()');page.wait_for_function("document.querySelector('.story-page-number')?.textContent==='2／5'",timeout=45000)
 after=page.evaluate(SNAP)
 assert after['token']['generation']==before['token']['generation']+1 and after['token']['revision']==before['token']['revision']+1
 assert after['date']==before['date'] and page.evaluate('rotationWrites')==writes+1
 rotate(cdp,True);expect(page.locator('.story-page-number')).to_have_text('2／5')
 # Notebook controls are unavailable during mandatory opening; page and receipt
 # remain saved after a document reload, without driving date or RNG.
 page.reload(wait_until='domcontentloaded');action(page,'slots');action(page,'load:1');expect(page.locator('.story-page-number')).to_have_text('2／5',timeout=45000);assert page.evaluate(SNAP)==after
 player={'setupC06Skipped':opening_animation_skipped,'avgPagePreserved':True,'blockedMouseKeyboardNoWrite':True,'nativeIDBBarrier':True,'oneGenerationAndRevision':True,'restoredPage':2,'sameDate':after['date'],'reloadPreserved':True}
 # Separate component-only option state: no player session or fake receipt.
 component=context.new_page();component.on('pageerror',lambda e:errors.append(str(e)));ccdp=context.new_cdp_session(component);rotate(ccdp,True);component.goto(URL+'/rotation-component');component.wait_for_function('componentReady===true');component.locator('[data-option-id="option-2"]').click();expect(component.locator('[aria-label="待確認選項"]')).to_contain_text('隔離選項 3')
 rotate(ccdp,False);expect(component.locator('#rotate')).to_be_visible();blocked_input(component,'[data-story-action="confirm"]');assert component.evaluate('optionState')=={'selected':'option-2','confirmed':0}
 rotate(ccdp,True);expect(component.locator('[aria-label="待確認選項"]')).to_contain_text('隔離選項 3');assert component.evaluate('optionState')=={'selected':'option-2','confirmed':0}
 component.locator('[data-story-action="confirm"]').click();assert component.evaluate('optionState.confirmed')==1
 assert not errors,errors
 print(json.dumps({'browser':browser.version,'phone':True,'localPlayer':player,'optionComponent':{'selectionPreserved':True,'noConfirmWhileBlocked':True,'confirmAfterResumeOnce':True},'pageErrors':errors,'limits':['option path is renderer/gate component, not full T/G transaction','no completed career or three-year test','no real-device test']},ensure_ascii=False),flush=True)
 context.close();browser.close();server.shutdown()
