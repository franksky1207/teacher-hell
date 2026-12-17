"""Verify notebook layout and navigation on a materialized local Pages seal.

    python scripts/verify-notebook-people-browser.py /path/site/teacher-hell /path/chromium --reopen --story
    python scripts/verify-notebook-people-browser.py /path/site/teacher-hell /path/chromium --handset

Pass --source with a built dist directory for a faster unsealed check.
The HTTP server binds to loopback and each run owns a temporary Chromium
profile; neither the deployed site nor any real profile is accessed.
"""
import argparse,json,re,tempfile,time
from pathlib import Path
from functools import partial
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from threading import Thread
from playwright.sync_api import sync_playwright,expect,TimeoutError as BrowserTimeout

class Quiet(SimpleHTTPRequestHandler):
 def log_message(self,*_): pass

INIT = """
 if(window===top){
  window.writes=[]; window.rosterPaints=0;
  const post=Worker.prototype.postMessage;
  Worker.prototype.postMessage=function(d,...rest){
   if(d?.request)writes.push({id:d.request.id,type:d.request.operations[0]?.type,revision:d.request.expectedRevision});
   return post.call(this,d,...rest);
  };
  const draw=CanvasRenderingContext2D.prototype.drawImage;
  CanvasRenderingContext2D.prototype.drawImage=function(...args){
   if(this.canvas.matches('[data-phase20-lazy-portrait]'))rosterPaints++;
   return draw.apply(this,args);
  };
  localStorage.setItem('teacher-hell:music:v1','{"enabled":false,"volume":0.65}');
  localStorage.setItem('teacher-hell:daily-animation-enabled:v1','false');
 }
"""

def out(name, **data):
 print(json.dumps({'case':name,**data},ensure_ascii=False),flush=True)

def main():
 opts=argparse.ArgumentParser()
 opts.add_argument('site')
 opts.add_argument('chromium')
 opts.add_argument('--baseline',action='store_true')
 opts.add_argument('--source',action='store_true')
 opts.add_argument('--story',action='store_true')
 opts.add_argument('--handset',action='store_true',help='390×844 iPhone UA and real CDP touch input, still Chromium')
 opts.add_argument('--p24',action='store_true',help='verify separated roster controls and in-place display changes')
 opts.add_argument('--reopen',action='store_true',help='verify roster anchor is retained across whole dialog reopen')
 a=opts.parse_args()
 root=Path(a.site).resolve()
 seal={} if a.source else json.loads((root/'three-page-release.json').read_text())
 server=ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=str(root.parent)))
 Thread(target=server.serve_forever,daemon=True).start()
 url=f'http://127.0.0.1:{server.server_port}/{root.name}/'
 with tempfile.TemporaryDirectory(prefix='notebook-browser-',dir='/tmp') as tmp, sync_playwright() as pw:
  args={'viewport':{'width':1280,'height':720}}
  if a.handset:
   args=dict(pw.devices['iPhone 13']);args.pop('default_browser_type',None)
  ctx=pw.chromium.launch_persistent_context(tmp,executable_path=a.chromium,args=['--no-sandbox','--disable-dev-shm-usage'],**args)
  ctx.add_init_script(INIT)
  pg=ctx.new_page(); errs=[]; dialogs=[]
  pg.on('pageerror',lambda e:errs.append(str(e)))
  pg.on('dialog',lambda d:(dialogs.append(d.message),d.dismiss()))
  action=lambda key:pg.locator(f'[data-action="{key}"]').first
  def activate(locator,timeout=20000):
   (locator.tap if a.handset else locator.click)(timeout=timeout)
  def click(key): activate(action(key))
  def shown(sel):return pg.locator(sel).first.is_visible()
  def enabled_now(locator):
   try:return locator.is_enabled(timeout=250)
   except BrowserTimeout:return False
  def finish_animation():
   layer=pg.locator('.career-animation-layer')
   if not layer.is_visible():return False
   frame=layer.frame_locator('iframe')
   # Current renderer hosts the finish/play controls inside the frame.
   for control in ('#continue','#career-watch-silent','#play'):
    item=frame.locator(control)
    if item.is_visible() and enabled_now(item):activate(item);return True
   return True
  def click_progress(target):
   try:activate(target,timeout=1800)
   except BrowserTimeout:
    blockers=pg.locator('.career-animation-layer,.game-waiting-stage .wait-layer,.calendar-reveal,[data-story-title-reveal]')
    if not any(b.is_visible() for b in blockers.all()):raise
  def handle_progress(include_manual=False):
   if finish_animation():return
   for sel in ('.calendar-reveal','[data-story-title-reveal]',
     '[data-phase21d-narration] [data-story-action="next"]','[data-phase21d-narration] [data-story-action="finish"]',
     '[data-action="panel-settlement-close"]','[data-action="rescue-supply-draw"]','[data-rescue-kind] [data-action="rescue-supply-ack"]'):
    n=pg.locator(sel).first
    if n.is_visible() and enabled_now(n):click_progress(n);return
   if include_manual:
    for sel in ('[data-tg-career] [data-story-action=confirm]','[data-tg-career] [data-story-action=select]','[data-tg-career] [data-story-action=next]','[data-tg-career] [data-story-action=finish]','[data-action=tg-career-start]','[data-action=progress]'):
     n=pg.locator(sel).first
     if n.is_visible() and enabled_now(n):click_progress(n);return
  try:
   assert pg.goto(url,wait_until='domcontentloaded').status==200
   if not a.source:
    pg.locator('.player-download [data-start]').click(timeout=60000)
    pg.wait_for_function('(id)=>document.documentElement.dataset.releaseId===id&&!!document.querySelector("[data-action=slots]")',arg=seal['releaseId'],timeout=300000)
    assert pg.evaluate('navigator.serviceWorker.controller?.scriptURL')==url+'player-resource-sw.js'
    out('sealed boot',release=seal['releaseId'],browser=ctx.browser.version,device=pg.evaluate('document.documentElement.dataset.gameDevice'))
   if a.handset:assert pg.evaluate('document.documentElement.dataset.gameDevice')=='phone'
   click('slots');expect(pg.locator('.ui4-slot-card--empty')).to_have_count(3)
   # Pin only the new-case entropy. All saving/planning from that public
   # opening screen on uses the exact release Worker and legal transactions.
   pg.evaluate("""()=>{const get=crypto.getRandomValues.bind(crypto),uuid=crypto.randomUUID.bind(crypto);
    window.restoreEntropy=()=>{crypto.getRandomValues=get;crypto.randomUUID=uuid;};
    crypto.getRandomValues=a=>a instanceof Uint32Array&&a.length===1?(a[0]=4,a):get(a);
    crypto.randomUUID=()=>'nb-accept-4';}""")
   click('new:1');pg.evaluate('restoreEntropy()')
   click('difficulty:normal')
   pg.locator('[name=teacher-surname]').fill('林');pg.locator('[name=teacher-given-name]').fill('名冊')
   for key in ('teacher','subjects','subject:國文','review','create'):click(key)
   for i in range(120):
    if shown('[data-action="notebook"]') and shown('[data-action="progress"]') and action('progress').inner_text()=='開始今日校務' and not shown('.overlay'):break
    handle_progress();pg.wait_for_timeout(200)
   else:raise AssertionError('could not reach first classroom manual stop')
   click('notebook')
   for _ in range(120):
    if not finish_animation():break
    pg.wait_for_timeout(200)
   expect(action('notebook-tab:people')).to_be_visible(timeout=25000)
   expect(pg.locator('.career-animation-layer')).to_have_count(0,timeout=25000)
   write_start=pg.evaluate('writes.length')
   click('notebook-tab:people')
   roster=pg.locator('.notebook-person-list');details=pg.locator('.notebook-person-details')
   row=lambda seat:roster.locator('[data-action^="notebook-person:"]').nth(seat-1)
   expect(roster.locator('li.roster-identity-card')).to_have_count(40)
   pg.evaluate("""()=>{window.listSnapshot=document.querySelector('.notebook-person-list');window.canvasSnapshot=[...listSnapshot.querySelectorAll('canvas')];}""")
   if a.p24:
    def check_groups():
     groups=pg.locator('.notebook-roster-settings [role=group]')
     expect(groups).to_have_count(2)
     expect(groups.nth(0).get_by_role('button')).to_have_text(['學生','照顧者'])
     expect(groups.nth(1).get_by_role('button')).to_have_text(['立繪','文字'])
     assert groups.evaluate_all('(nodes)=>nodes.every(n=>n.scrollWidth<=n.clientWidth+1)')
    check_groups()
    activate(row(28))
    if not roster.is_visible():activate(action('notebook-roster-toggle'))
    pg.evaluate("window.p24Detail=document.querySelector('.notebook-person-details')")
    activate(action('notebook-roster-mode:list'))
    expect(action('notebook-roster-mode:list')).to_have_attribute('aria-pressed','true')
    expect(row(28)).to_have_attribute('aria-pressed','true')
    expect(roster.locator('canvas')).to_have_count(0)
    assert pg.evaluate("p24Detail===document.querySelector('.notebook-person-details')")
    label=row(28).locator('.seat-name-inline').inner_text()
    search=pg.locator('[data-notebook-search=people]')
    search.fill(label);search.blur()
    expect(roster.locator('li.roster-identity-card')).to_have_count(1)
    search.fill('');search.blur()
    expect(roster.locator('li.roster-identity-card')).to_have_count(40)
    activate(action('notebook-roster-mode:cards'))
    expect(action('notebook-roster-mode:cards')).to_have_attribute('aria-pressed','true')
    expect(roster.locator('canvas')).to_have_count(40)
    activate(action('notebook-person-category:caregiver'))
    expect(action('notebook-person-category:caregiver')).to_have_attribute('aria-pressed','true')
    assert roster.locator('li.roster-identity-card').count()>0
    expect(roster.locator('canvas')).to_have_count(0)
    activate(action('notebook-person-category:student'))
    expect(roster.locator('li.roster-identity-card')).to_have_count(40)
    pg.evaluate("listSnapshot=document.querySelector('.notebook-person-list');canvasSnapshot=[...listSnapshot.querySelectorAll('canvas')]")
    if not a.handset:
     for seat in (1,20,28,29,30,31,40):
      activate(row(seat))
      expect(row(seat)).to_have_attribute('aria-pressed','true')
      expect(details.locator('h3').first).to_contain_text(f'{seat}號')
     assert pg.evaluate('listSnapshot===document.querySelector(".notebook-person-list")')
    out('P24 category and mode',readOnly=pg.evaluate('writes.length')==write_start)
   def remember_roster_identity():
    pg.evaluate("()=>{window.listSnapshot=document.querySelector('.notebook-person-list');window.canvasSnapshot=[...listSnapshot.querySelectorAll('canvas')];}")
   def check_roster_identity():
    assert pg.evaluate("""listSnapshot===document.querySelector('.notebook-person-list')&&canvasSnapshot.every((c,i)=>c===listSnapshot.querySelectorAll('canvas')[i]&&c.isConnected)""")
   def scroll_snapshot():
    return pg.evaluate("""()=>['.notebook-person-list','.notebook-person-details','.phase20-notebook__content'].map(s=>{const e=document.querySelector(s),r=e.getBoundingClientRect();return {x:Math.round(r.x),y:Math.round(r.y),h:e.clientHeight,scroll:e.scrollHeight,top:e.scrollTop,overflow:getComputedStyle(e).overflowY,label:e.getAttribute('aria-label')||e.getAttribute('aria-labelledby')};})""")
   if a.baseline:
    out('baseline',small=scroll_snapshot());pg.set_viewport_size({'width':1920,'height':1080})
    out('baseline',large=scroll_snapshot());return
   for width,height in ([] if a.handset else [(1280,720),(1920,1080)]):
    pg.set_viewport_size({'width':width,'height':height})
    row(23).click();expect(row(23)).to_have_attribute('aria-pressed','true')
    after=scroll_snapshot()
    assert after[0]['label'] and after[1]['label'] and after[0]['scroll']>after[0]['h'],after
    assert after[0]['overflow'] in ('auto','scroll') and after[1]['overflow'] in ('auto','scroll'),after
    pg.evaluate("""()=>{document.querySelector('.notebook-person-details summary')?.click();
     const e=document.querySelector('.notebook-person-details');e.scrollTop=e.scrollHeight;}""")
    scrolled=scroll_snapshot()
    assert scrolled[1]['top']>0 and scrolled[0]['top']==after[0]['top'],(after,scrolled)
    roster.evaluate('(n)=>n.scrollTop=n.scrollHeight')
    bottom=roster.evaluate('(n)=>n.scrollTop');assert bottom>0
    pg.wait_for_timeout(400)
    paints=pg.evaluate('rosterPaints')
    remember_roster_identity()
    b=row(40);b.focus();b.press('Enter');expect(b).to_have_attribute('aria-pressed','true')
    check_roster_identity()
    assert roster.evaluate('(n)=>n.scrollTop')==bottom
    expect(b).to_be_focused()
    nav=pg.locator('[data-person-navigation]').filter(visible=True).first
    prev=nav.locator('[data-person-step="prev"]');next_=nav.locator('[data-person-step="next"]')
    expect(next_).to_be_disabled()
    prev.focus();prev.press('Enter');expect(row(39)).to_have_attribute('aria-pressed','true')
    check_roster_identity()
    expect(prev).to_be_focused()
    assert pg.evaluate('document.documentElement.scrollWidth<=innerWidth')
    paints_delta=pg.evaluate('rosterPaints')-paints
    # A still-pending visible tile is acceptable; repainting the 40 cards
    # during a same-roster change is not.
    assert paints_delta<=6,paints_delta
    after=scroll_snapshot()
    assert after[1]['x']>after[0]['x'],after
    out('desktop independent panes',size=[width,height],panes=after,rosterCanvases=pg.evaluate('canvasSnapshot.length'),newRosterPaints=paints_delta)
   if a.reopen and not a.handset:
    before=roster.evaluate('(n)=>n.scrollTop')
    assert before>0
    pg.locator('.phase20-notebook-desk [data-action="close"]').click()
    expect(pg.locator('.phase20-notebook-desk')).to_have_count(0)
    click('notebook')
    expect(roster).to_be_visible()
    expect(row(39)).to_have_attribute('aria-pressed','true')
    after=roster.evaluate('(n)=>n.scrollTop')
    assert abs(before-after)<=1,(before,after)
    out('roster survives dialog reopen',before=before,after=after)
   for width,height in ([(390,844)] if a.handset else ([(390,844),(844,390),(320,740)] if a.p24 else [(390,844),(844,390)])):
    pg.set_viewport_size({'width':width,'height':height})
    toggle=action('notebook-roster-toggle')
    expect(toggle).to_be_visible()
    if toggle.get_attribute('aria-expanded')=='true':activate(toggle)
    expect(toggle).to_have_attribute('aria-expanded','false')
    expect(roster).to_be_hidden()
    nav=pg.locator('[data-person-navigation]').filter(visible=True).first
    expect(nav).to_be_visible()
    activate(toggle);expect(toggle).to_have_attribute('aria-expanded','true')
    expect(roster).to_be_visible()
    if a.p24:check_groups()
    activate(row(20))
    expect(toggle).to_have_attribute('aria-expanded','false')
    expect(details.locator('h3').first).to_be_visible()
    assert details.locator('h3').first.inner_text().startswith('20')
    next_=nav.locator('[data-person-step="next"]')
    activate(next_)
    expect(details.locator('h3').first).to_contain_text('21')
    assert pg.evaluate('document.documentElement.scrollWidth<=innerWidth')
    pg.locator('.phase20-notebook__content').evaluate('(n)=>n.scrollTop=700')
    sticky=nav.evaluate('''(n)=>{const r=n.getBoundingClientRect();const p=n.closest('.phase20-notebook__content').getBoundingClientRect();return {top:r.top,parentTop:p.top,bottom:r.bottom,viewport:innerHeight};}''')
    assert sticky['top']>=sticky['parentTop']-1 and sticky['bottom']<=sticky['viewport'],sticky
    out('compact chooser',size=[width,height],heading=details.locator('h3').first.inner_text(),sticky=sticky,toggleFocus=pg.evaluate('document.activeElement?.dataset.action||null'))
   assert pg.evaluate('writes.length')==write_start,pg.evaluate('writes')
   if a.story:
    assert not a.handset,'story route uses desktop viewport'
    pg.set_viewport_size({'width':1280,'height':720})
    expect(roster).to_be_visible()
    participant='world:school:cohort:1:student:15'
    other='world:school:cohort:1:student:21'
    # Before the formal event is revealed no notebook card should mention it.
    roster.locator(f'[data-action="notebook-person:{participant}"]').click()
    expect(details.locator('[aria-label="最近已揭露事件"]')).not_to_contain_text('冷氣再冷一點')
    assert pg.evaluate('writes.length')==write_start
    pg.locator('.phase20-notebook-desk [data-action=close]').click()
    for i in range(350):
     if shown('[data-tg-career="T1-006"] .story-view'):break
     handle_progress(True);pg.wait_for_timeout(180)
    else:raise AssertionError('legal T1-006 was not reached')
    out('T1-006 heading',text=pg.locator('[data-tg-career="T1-006"]').inner_text()[:90])
    for i in range(180):
     if (pg.evaluate("writes.some(w=>w.type==='tg-career-finish'&&w.id.includes('T1-006'))")
         and not shown('[data-tg-career="T1-006"] .story-view') and enabled_now(action('notebook'))
         and not shown('.overlay,.calendar-reveal,[data-story-title-reveal],.game-waiting-stage .wait-layer')):break
     handle_progress(True);pg.wait_for_timeout(170)
    else:raise AssertionError('legal T1-006 did not finish')
    after_story=pg.evaluate('writes.length')
    click('notebook')
    for _ in range(120):
     if not finish_animation():break
     pg.wait_for_timeout(200)
    click('notebook-tab:people')
    roster.locator(f'[data-action="notebook-person:{participant}"]').click()
    specific=details.locator('[data-action^="notebook-person-event:"]').filter(has_text='冷氣再冷一點').first
    expect(specific).to_be_visible(timeout=12000)
    specific.click()
    expect(pg.locator('.phase20-notebook[data-notebook-topic="events"]')).to_be_visible()
    expect(pg.locator('[data-journal-filter="person"]')).to_have_value(participant)
    cards=pg.locator('.phase20-log__card')
    incident=cards.filter(has=pg.get_by_role('heading',name=re.compile(r'^冷氣再冷一點')))
    expect(incident).to_have_count(1)
    expect(incident).to_be_visible()
    participants=incident.locator('[data-action^="notebook-known-person:"]').evaluate_all('(nodes)=>nodes.map(n=>n.dataset.action.split(":").slice(1).join(":")).sort()')
    assert participants==sorted([participant,other]),participants
    linked=incident.locator(f'[data-action="notebook-known-person:{other}"]').first
    expect(linked).to_be_visible(timeout=12000)
    linked.click()
    expect(pg.locator('.phase20-notebook[data-notebook-topic="people"]')).to_be_visible()
    expect(roster.locator(f'[data-action="notebook-person:{other}"]')).to_have_attribute('aria-pressed','true')
    assert pg.evaluate('writes.length')==after_story
    out('T1-006 two-way links',first=participant,second=other,beforeRevealHidden=True,onlyNotebookReads=True)
   assert not errs and not dialogs,(errs,dialogs)
   out('no notebook writes',writes=write_start,errors=errs)
  except:
   out('debug',text=pg.locator('body').inner_text()[-1700:],errors=errs,dialogs=dialogs,writes=pg.evaluate('writes.slice(-8)'));raise
  finally:
   ctx.close();server.shutdown()

if __name__=='__main__':main()
