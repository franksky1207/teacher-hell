"""Real Chromium/Worker opening, P20 skip and cold resume.
  python scripts/verify-p20-title-browser.py PATH_TO_DIST CHROMIUM
"""
import argparse,json,tempfile
from pathlib import Path
from functools import partial
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from threading import Thread
from playwright.sync_api import sync_playwright,expect

class Quiet(SimpleHTTPRequestHandler):
 def log_message(self,*_): pass

INIT = """
 if(window===top){
  window.progressOps=[];
  window.titleWitness=[];
  const post=Worker.prototype.postMessage;
  Worker.prototype.postMessage=function(d,...rest){
   if(d?.request)progressOps.push({id:d.request.id,type:d.request.operations[0]?.type,revision:d.request.expectedRevision});
   return post.call(this,d,...rest);
  };
  new MutationObserver(()=>{const shown=document.querySelector('[data-story-title-reveal]');
    if(shown&&!window.titleWitness.includes(shown))window.titleWitness.push(shown);}).observe(document,{subtree:true,childList:true});
  localStorage.setItem('teacher-hell:music:v1','{"enabled":false,"volume":0.65}');
  localStorage.setItem('teacher-hell:daily-animation-enabled:v1','false');
 }
"""

def main():
 ap=argparse.ArgumentParser();ap.add_argument('dist');ap.add_argument('chromium');ap.add_argument('fixture_dir');args=ap.parse_args()
 path=Path(args.dist).resolve(); fdir=Path(args.fixture_dir).resolve()
 server=ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=path))
 Thread(target=server.serve_forever,daemon=True).start()
 url=f'http://127.0.0.1:{server.server_port}/'
 with tempfile.TemporaryDirectory() as profile,sync_playwright() as pw:
  c=pw.chromium.launch_persistent_context(profile,executable_path=args.chromium,
    viewport={'width':1280,'height':720},args=['--no-sandbox','--disable-dev-shm-usage'])
  c.add_init_script(INIT); p=c.pages[0];errors=[];dialogs=[]
  p.on('pageerror',lambda e:errors.append(str(e)));p.on('dialog',lambda e:e.accept() if e.type=='confirm' else (dialogs.append(e.message),e.dismiss()))
  for slot,kind,expected in [(1,'t','T1-015'),(2,'g','G0854')]:
   p.goto(url,wait_until='domcontentloaded')
   def action(k):return p.locator(f'[data-action="{k}"]').first
   def click(k):action(k).click(timeout=45000)
   click('slots')
   card=p.locator('.ui4-slot-card').nth(slot-1)
   imp=card.locator(f'[data-action="import:{slot}"]')
   if not imp.is_visible():card.locator('summary').first.click(timeout=10000)
   with p.expect_file_chooser() as chooser:imp.click(timeout=15000)
   chooser.value.set_files(str(fdir/f'{kind}-before-start-251.v3.json'))
   expect(p.get_by_text('存檔匯入成功',exact=True)).to_be_visible(timeout=120000)
   click('close');click(f'load:{slot}')
   expect(action('tg-career-start')).to_be_visible(timeout=45000)
   assert p.evaluate('titleWitness.length')==0
   rev=p.locator('main.game').get_attribute('data-revision')
   click('tg-career-start')
   layer=p.locator('[data-story-title-reveal]')
   expect(layer).to_be_visible(timeout=25000)
   expect(p.locator('main.game')).to_have_attribute('aria-hidden','true')
   story_id=p.locator('[data-tg-career]').get_attribute('data-tg-career')
   title=layer.locator('h1').text_content()
   assert story_id==expected and title and p.evaluate('progressOps.at(-1).type')=='tg-career-start',(story_id,title)
   before=p.evaluate('progressOps.length')
   # Pause visual time after presenting the title, even without another write.
   if kind=='g':
    p.evaluate("Object.defineProperty(document,'hasFocus',{configurable:true,value:()=>false})")
    p.wait_for_timeout(4200)
    assert layer.is_visible() and p.evaluate('progressOps.length')==before
    p.evaluate("delete document.hasFocus")
   layer.get_by_role('button',name='略過標題').press('Enter')
   expect(layer).to_have_count(0);expect(p.locator('[data-tg-career] .story-view')).to_be_visible()
   assert p.evaluate('progressOps.length')==before and p.evaluate('titleWitness.length')==1
   assert int(p.locator('main.game').get_attribute('data-revision'))==int(rev)+1
   assert not p.locator('[data-tg-career] .p-career-view__status').count()
   p.reload(wait_until='domcontentloaded');click('slots');click(f'load:{slot}')
   expect(p.locator(f'[data-tg-career="{story_id}"] .story-view')).to_be_visible(timeout=40000)
   assert p.evaluate('titleWitness.length===0 && progressOps.length===0')
   print(json.dumps({'story':story_id,'title':title,'chromium':c.browser.version,'realWorker':True,'preStartNoTitle':True,'hiddenDuringTitle':True,'skipDoesNotWrite':True,'coldRestoreNoTitle':True,'blurHold':kind=='g'},ensure_ascii=False),flush=True)
   for i in range(100):
    if p.locator('[data-tg-career][data-tg-branch^=R] .story-view').is_visible():break
    for s in ('[data-story-action=confirm]','[data-story-action=select]','[data-story-action=next]'):
     el=p.locator('[data-tg-career] '+s+':enabled').first
     if el.is_visible():
      try:el.click(timeout=2000)
      except Exception:pass
      break
    p.wait_for_timeout(140)
   else:raise AssertionError('confirmed result not reached')
   assert p.evaluate('titleWitness.length===0') and not dialogs and not errors,(dialogs,errors)
   print(json.dumps({'story':story_id,'title':title,'chromium':c.browser.version,'realWorker':True,
      'readBeforeStartNoTitle':True,'hiddenDuringTitle':True,'skipDoesNotWrite':True,'coldRestoreNoTitle':True,
      'resultBranchNoTitle':True,'blurHold':kind=='g'},ensure_ascii=False),flush=True)
  c.close()
if __name__=='__main__':main()

