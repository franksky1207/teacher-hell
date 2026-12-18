"""Isolated real browser renderer plus optional actual V3 game flow.
P30_BUILD=dist P30_FIXTURE=/path/unread-semester.v3.json CHROMIUM_BIN=/usr/bin/chromium python scripts/verify-p30-browser.py
The component cases use no data-store; the optional fixture is opened through the normal game import and Worker."""
import os, json, threading, time
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from playwright.sync_api import sync_playwright, expect
base=Path(os.environ.get('P30_BUILD','dist')).resolve()
out=Path(os.environ.get('P30_EVIDENCE','/tmp/p30-evidence'));out.mkdir(exist_ok=True)
class Handler(SimpleHTTPRequestHandler):
 def log_message(self,*_):pass
 def do_GET(self):
  if self.path!='/p30-component':return super().do_GET()
  self.send_response(200);self.send_header('Content-Type','text/html; charset=utf-8');self.end_headers()
  css=['game','story-view','calendar-view','phase20-ui','phase20-notebook','phase20-menu','career-guide','phase20-responsive','phase20-visual','rescue-card','loading-overlay','student-appearance']
  self.wfile.write(('<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">'+''.join(f'<link rel="stylesheet" href="/web/{s}.css">' for s in css)+'<div id="app"></div>').encode())
server=ThreadingHTTPServer(('127.0.0.1',0),partial(Handler,directory=str(base)))
threading.Thread(target=server.serve_forever,daemon=True).start()
url=f'http://127.0.0.1:{server.server_port}'
SETUP="""async ({semester,animate,count})=>{
 const {renderPanelSettlement,animatePanelValues}=await import('/web/panel-settlement-view.js');
 const {renderNotebookReviews}=await import('/web/notebook-reviews.js');
 const {ABILITY_NAMES,STATE_NAMES}=await import('/src/player/panel.js');
 const names=[...ABILITY_NAMES,...STATE_NAMES],values=[[50.001,50.011],[99,100],[1,0],[40,55],[75,75],[60,59.99],[35,36],[99.9,100],[80,75],[0,0]];
 const rows=names.slice(0,count).map((name,i)=>({name,before:values[i][0],after:values[i][1]}));
 let html=renderPanelSettlement({changes:rows.filter(r=>r.before!==r.after)},{formal:true});
 if(semester){const abilities=Object.fromEntries(names.slice(0,6).map((n,i)=>[n,{start:values[i][0],end:values[i][1]}]));html=renderNotebookReviews({semesters:[{id:'review',periodId:'2026:autumn',date:'2027-01-22',status:'unread',abilities,events:Array.from({length:16},(_,i)=>({summary:'重要事件 '+i+'・原本的正式內容完整保留'})),summary:'本期紀錄已保存'}],years:[],pendingId:'review'},'review',true)}
 document.querySelector('#app').innerHTML='<div class="overlay"><section class="dialog"><header><h2>正式數值結算</h2><button>×</button></header>'+html+'</section></div>';
 const root=document.querySelector('[data-panel-values]');
 animatePanelValues(root,{fresh:animate});
 return {initial:root.querySelector('[data-panel-end]').textContent,moving:root.hasAttribute('data-panel-moving')};
}"""
with sync_playwright() as pw:
 for engine in os.environ.get('P30_ENGINES','chromium').split(','):
  try:
   browser=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM_BIN','/usr/bin/chromium'),args=['--no-sandbox','--disable-dev-shm-usage']) if engine=='chromium' else pw.webkit.launch()
  except Exception as e: raise RuntimeError(f'{engine} unavailable') from e
  for w,h in ([] if os.environ.get('P30_GAME_ONLY') else [(1280,720),(390,844),(320,568)]):
   page=browser.new_page(viewport={'width':w,'height':h});errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
   page.goto(url+'/p30-component')
   for semester in [False,True]:
    result=page.evaluate(SETUP,dict(semester=semester,animate=True,count=10));assert result=={'initial':'50.00','moving':True},result
    page.wait_for_timeout(180)
    assert page.locator('[data-panel-moving]').count()==1
    page.wait_for_timeout(1100)
    expect(page.locator('[data-panel-moving]')).to_have_count(0)
    expect(page.locator('[data-panel-end]').first).to_have_text('50.01')
    expect(page.locator('[data-panel-delta]').first).to_have_text('+0.01')
    result=page.evaluate("""()=>{let sc=document.querySelector('.panel-value-scroll'),b=document.querySelector('.panel-value-footer button'),r=b.getBoundingClientRect(),bar=document.querySelector('.panel-value-track'),ch=bar.querySelector('.panel-value-change');return {footer:r.bottom<=innerHeight&&r.top>=0,overflow:document.documentElement.scrollWidth>innerWidth||sc.scrollWidth>sc.clientWidth+1,scroll:sc.scrollHeight>sc.clientHeight,ratio:parseFloat(ch.style.width),rows:document.querySelectorAll('[data-panel-value]').length}}""")
    assert result['footer'] and not result['overflow'] and abs(result['ratio']-.01)<1e-8,result
    assert result['rows']==(6 if semester else 8),result
    if semester:assert result['scroll']
    page.screenshot(path=str(out/f'{engine}-{w}-{semester}.png'))
    print(engine,w,h,'semester' if semester else 'settlement',result,flush=True)
   # A real viewport resize keeps the already mounted clock; the original
   # button remains operable before completion, and removing its DOM stops the clock.
   page.evaluate(SETUP,dict(semester=False,animate=True,count=1))
   assert page.locator('.panel-value-footer button').is_enabled()
   page.evaluate("window.initialPanel=document.querySelector('[data-panel-values]')")
   page.set_viewport_size({'width':h,'height':w})
   assert page.evaluate("window.initialPanel===document.querySelector('[data-panel-values]')")
   page.wait_for_timeout(1200)
   expect(page.locator('[data-panel-moving]')).to_have_count(0)
   expect(page.locator('[data-panel-end]')).to_have_text('50.01')
   page.set_viewport_size({'width':w,'height':h})
   if engine=='chromium':
    page.evaluate(SETUP,dict(semester=False,animate=True,count=1))
    cdp=page.context.new_cdp_session(page);cdp.send('Page.setWebLifecycleState',{'state':'frozen'})
    time.sleep(1.2);cdp.send('Page.setWebLifecycleState',{'state':'active'})
    expect(page.locator('[data-panel-moving]')).to_have_count(0)
    expect(page.locator('[data-panel-end]')).to_have_text('50.01')
    cdp.detach()
   page.evaluate(SETUP,dict(semester=False,animate=True,count=1))
   page.evaluate('''()=>{window.clicked=0;document.querySelector('.panel-value-footer button').addEventListener('click',()=>{window.clicked++;document.querySelector('#app').replaceChildren()});}''')
   page.locator('.panel-value-footer button').click()
   assert page.evaluate('window.clicked')==1 and page.locator('[data-panel-values]').count()==0
   print(engine,w,h,'rotation/background/early confirmation',flush=True)
   page.emulate_media(reduced_motion='reduce')
   result=page.evaluate(SETUP,dict(semester=False,animate=True,count=1));assert result=={'initial':'50.01','moving':False},result
   assert not errors,errors
   page.close()
  if engine=='chromium' and os.environ.get('P30_FIXTURE'):
   c=browser.new_context(viewport={'width':1280,'height':800})
   c.add_init_script("""window.NativeWorker=Worker;window.requests=[];window.motion=[];window.rejectRead=false;localStorage.setItem('teacher-hell:daily-animation-enabled:v1','false');localStorage.setItem('teacher-hell:student-appearance-auto:v1','false');
    Worker.prototype.postMessage=(original=>function(data,...args){if(data.request){requests.push(data.request.operations.map(x=>x.type));if(window.rejectRead&&data.request.operations[0].type==='panel-settlement-read'){window.rejectRead=false;queueMicrotask(()=>this.dispatchEvent(new MessageEvent('message',{data:{ok:false,code:'TEST_REJECTED',message:'P30 isolated save rejection'}})));return;}}return original.call(this,data,...args)})(Worker.prototype.postMessage);
    new MutationObserver(()=>{const n=document.querySelector('[data-panel-moving]');if(n&&!motion.includes(n))motion.push(n)}).observe(document,{subtree:true,childList:true,attributes:true,attributeFilter:['data-panel-moving']});""")
   p=c.new_page();errors=[];p.on('pageerror',lambda e:errors.append(str(e)));p.on('dialog',lambda d:d.accept() if d.type=='confirm' else d.dismiss())
   p.goto(url+'/')
   def act(k):return p.locator(f'[data-action="{k}"]').first
   act('slots').click(timeout=60000)
   card=p.locator('.ui4-slot-card').first;imp=act('import:1')
   if not imp.is_visible():card.locator('summary').evaluate('n=>n.click()')
   with p.expect_file_chooser() as chooser:imp.click()
   chooser.value.set_files(os.environ['P30_FIXTURE']);print('V3 import started',flush=True)
   expect(p.get_by_text('存檔匯入成功',exact=True)).to_be_visible(timeout=150000)
   p.locator('.phase20-save-import-dialog [data-action="close"]').first.evaluate('n=>n.click()')
   act('load:1').click(timeout=60000);print('V3 saved, opening slot',flush=True)
   expect(p.locator('[data-formal-review]')).to_be_visible(timeout=150000)
   # Existing required milestone animation may cover the pending review. Its original continuation remains.
   p.wait_for_timeout(600)
   if p.locator('.career-animation-layer').is_visible():
    frame=p.frame_locator('.career-animation-layer iframe')
    for i in range(80):
     if not p.locator('.career-animation-layer').is_visible():break
     if frame.locator('#continue').is_visible():frame.locator('#continue').click();break
     if frame.locator('#play').is_visible():frame.locator('#play').click()
     if frame.locator('#career-watch-silent').is_visible():frame.locator('#career-watch-silent').click()
     if p.locator('[data-career-animation-recovery] button').filter(has_text='返回遊戲').is_visible():
      p.locator('[data-career-animation-recovery] button').filter(has_text='返回遊戲').click();break
     p.wait_for_timeout(500)
    expect(p.locator('.career-animation-layer')).to_have_count(0,timeout=30000)
   assert p.locator('[data-formal-review] [data-panel-value]').count()==6
   assert p.evaluate('motion.length')==0
   p.screenshot(path=str(out/'actual-cold-review.png'))
   p.locator('[data-action^="review-ack:"]').click(timeout=30000)
   expect(p.locator('.panel-settlement--formal')).to_be_visible(timeout=150000)
   assert p.evaluate('requests.filter(x=>x.includes("read-semester-review")).length')==1
   assert p.evaluate('motion.length')==1
   p.wait_for_timeout(1300)
   assert p.locator('[data-panel-moving]').count()==0
   p.screenshot(path=str(out/'actual-new-settlement.png'))
   p.evaluate('window.rejectRead=true');act('panel-settlement-close').click(timeout=30000)
   p.wait_for_function('!window.rejectRead',timeout=30000)
   expect(p.locator('.panel-value-footer button')).to_be_enabled(timeout=150000)
   expect(p.locator('.panel-settlement--formal')).to_be_visible()
   assert p.evaluate('motion.length')==1
   print('V3 rejected confirmation retained dialog without replay',flush=True)
   p.reload(wait_until='domcontentloaded');act('slots').click(timeout=60000);act('load:1').click(timeout=60000)
   expect(p.locator('.panel-settlement--formal')).to_be_visible(timeout=150000)
   assert p.evaluate('motion.length')==0
   p.evaluate("""()=>{const el=document.querySelector('.panel-value-footer [data-action="panel-settlement-close"]');el.click();el.click()}""")
   expect(p.locator('.panel-settlement--formal')).to_have_count(0,timeout=150000)
   assert p.evaluate('requests.filter(x=>x.includes("panel-settlement-read")).length')==1
   assert not errors,errors
   print('ACTUAL V3: cold semester final, review confirmed once, fresh school settlement animated, reload static, double click one read',flush=True)
   c.close()
  browser.close()
