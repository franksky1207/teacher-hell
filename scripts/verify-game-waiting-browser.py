"""Local Chromium test using official save commands in an isolated context."""
import argparse
from urllib.parse import urlsplit
from playwright.sync_api import expect, sync_playwright

parser=argparse.ArgumentParser(description=__doc__)
parser.add_argument('url')
parser.add_argument('chromium')
args=parser.parse_args()
assert urlsplit(args.url).hostname in {'localhost','127.0.0.1','::1'}

DELAY="""()=>{
 window.holdSave=false; window.savePosts=[];
 const RealWorker=window.Worker;
 window.Worker=class extends RealWorker {
   postMessage(...args){
     if(window.holdSave)window.savePosts.push(()=>super.postMessage(...args));
     else super.postMessage(...args);
   }
 };
 const NativeDate=Date;
 window.Date=class extends NativeDate {
   constructor(...args){super(...(args.length?args:['2026-11-05T12:00:00Z']));}
   static now(){return NativeDate.parse('2026-11-05T12:00:00Z');}
 };
}"""

with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path=args.chromium,args=['--no-sandbox','--disable-dev-shm-usage'])
    p=b.new_page(viewport={'width':1280,'height':720})
    errors=[]
    p.on('pageerror',lambda e:errors.append(str(e)))
    p.add_init_script('('+DELAY+')()')
    p.goto(args.url)
    layer=p.locator('.wait-layer')
    def action(name):
        return p.locator('[data-action="'+name+'"]')
    action('slots').click()
    action('new:1').click()
    p.locator('[name=teacher-surname]').fill('陳')
    p.locator('[name=teacher-given-name]').fill('明德')
    action('teacher').click()
    action('subjects').click()
    action('subject:英文').click()
    action('review').click()
    expect(action('create')).to_be_visible()
    p.evaluate('holdSave=true')
    action('create').click()
    expect(layer).to_be_hidden()
    p.wait_for_function("savePosts.length>0")
    expect(layer).to_be_visible(timeout=5500)
    expect(layer.locator('.wait-title')).to_have_text('正在處理中…')
    assert p.locator('#game-wait-underlay').evaluate('e=>e.inert')
    music=p.locator('[data-music-toggle]')
    assert music.evaluate("""e=>{
      const r=e.getBoundingClientRect();
      return e.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));
    }""")
    before=music.get_attribute('aria-pressed')
    music.click()
    assert music.get_attribute('aria-pressed')!=before
    assert layer.is_visible()
    p.evaluate("()=>{holdSave=false;savePosts.splice(0).forEach(post=>post());}")
    expect(layer).to_be_hidden(timeout=30000)
    expect(p.get_by_role('main', name='開場')).to_be_visible(timeout=30000)
    assert not p.locator('#game-wait-underlay').evaluate('e=>e.inert')
    assert not errors,errors
    print('PASS real formal save wait, timeout/reveal, music interaction, cleanup and successful career entry')
    b.close()
