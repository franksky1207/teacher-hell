"""Isolated Chromium UI + actual Worker/IndexedDB; never contacts Pages."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
import json
import os
from playwright.sync_api import sync_playwright

class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *_):
        pass

init = r"""async () => {
 const {createIntegratedDirectOpening}=await import('/src/runtime/opening.js');
 const {createDirectAbilityDraft}=await import('/src/player/direct-ability-draft.js');
 const {tgDrawRecord}=await import('/src/runtime/tg-career-state.js');
 const w=new Worker('/web/progress-worker.js',{type:'module'});
 let chosen;
 for(let key=0;key<40&&!chosen;key++){
  const world=createIntegratedDirectOpening({seed:1207,difficulty:'normal',subject:'國文',taipeiDate:'2026-12-16',
    careerKey:'b-browser-'+key,teacherName:{surname:'許',givenName:'知禾'},abilityDraft:createDirectAbilityDraft(1207,'normal')});
  if(!tgDrawRecord(world).selected.length)chosen=world;
 }
 if(!chosen)throw Error('no legal zero-day fixture');
 const done=new Promise(resolve=>w.onmessage=e=>resolve(e.data));
 w.postMessage({slot:1,initialize:chosen});
 const reply=await done;w.terminate();if(!reply.ok)throw Error(reply.message);
 localStorage.setItem('teacher-hell:daily-animation-enabled:v1','false');
}"""
inspect = r"""async () => {
 const w=new Worker('/web/progress-worker.js',{type:'module'});
 const reply=new Promise(resolve=>w.onmessage=e=>resolve(e.data));
 w.postMessage({slot:1});const result=await reply;w.terminate();
 if(!result.ok)throw Error(result.message);
 const row=result.record.payload.world,r=row.extensions['teacher-hell/world'];
 return {revision:r.revision,position:row.position,markers:r.commits.filter(c=>c.id.includes('p03-transition')).map(c=>c.id),
  classTalk:r.history.filter(h=>h.type==='campus'&&h.data.activity==='class-talk').length,
  draws:r.history.filter(h=>h.type==='tg-career-draw').map(h=>h.data.zero)};
}"""
inject = r"""() => {
window.normalNotices=[]; window.sent=[];window.boundaryWrites=[];
window.revealDates=[]; window.storyWithDailyStyle=false;
new MutationObserver(()=>{
 const reveal=document.querySelector('.calendar-reveal');
 if(reveal){
  const title=reveal.getAttribute('aria-label');
  if(revealDates.at(-1)!==title)revealDates.push(title);
 }
 if(document.querySelector('.story-view .daily-line, .daily-line .story-view'))window.storyWithDailyStyle=true;
}).observe(document,{subtree:true,childList:true,attributes:true});
const EventTargetNative=EventTarget.prototype.addEventListener;
new MutationObserver(records=>{
 for(const {addedNodes} of records)for(const node of addedNodes)if(node.nodeType===1){
  for(const el of [node,...node.querySelectorAll('[role=status]')])if(/正在處理並保存|正在確認本時段的故事|存檔工具仍在處理/.test(el.textContent))normalNotices.push(el.textContent);
 }
}).observe(document,{subtree:true,childList:true});
const Real=Worker;
window.Worker=class extends Real {
 postMessage(data,...args){
  if(sessionStorage.getItem('boundary-lose-ack')&&data.request?.operations?.length===1&&
     data.request.operations[0].type==='advance-time'){
   sessionStorage.removeItem('boundary-lose-ack');
   window.boundaryWrites.push(data.request.id);
   // Let the real Worker commit before returning an unknown result to the
   // page. The normal recovery must read it, not resubmit it.
   EventTargetNative.call(this,'message',event=>{
    if(!event.data?.ok)return;
    event.stopImmediatePropagation();
    queueMicrotask(()=>this.dispatchEvent(new MessageEvent('message',{data:{ok:false,code:'UNKNOWN',message:'測試：已保存但未收到回覆'}})));
   },{capture:true,once:true});
  }
  if(data.request?.id?.includes('p03-transition')){
   window.sent.push(data.request.id);
   if(sessionStorage.getItem('stage-b-fail')){
    sessionStorage.removeItem('stage-b-fail');
    setTimeout(()=>this.dispatchEvent(new MessageEvent('message',{data:{ok:false,code:'INJECTED',message:'測試：保存未完成'}})),0);
    return;
   }
  }
  return super.postMessage(data,...args);
 }
};
}"""

def main():
    server=ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=str(Path('dist').resolve())))
    Thread(target=server.serve_forever,daemon=True).start()
    url=f'http://127.0.0.1:{server.server_port}/'
    with sync_playwright() as p:
        browser=p.chromium.launch(executable_path=os.environ.get('CHROMIUM_BIN'),args=['--no-sandbox'])
        context=browser.new_context(viewport={'width':1280,'height':800})
        context.add_init_script("("+inject+")()")
        page=context.new_page()
        errors=[]
        page.on('pageerror',lambda e:errors.append(str(e)))
        page.on('dialog',lambda dialog:(print('DIALOG:',dialog.message,flush=True),dialog.dismiss()))
        page.goto(url)
        page.evaluate(init)
        page.evaluate("sessionStorage.setItem('stage-b-fail','1')")
        page.get_by_role('button',name='繼續遊戲').click()
        # Legal opening animation still owns the first stop, if present.
        for i in range(28):
            if page.locator('[data-ordinary-line], [data-action=retry-ordinary]').count(): break
            for selector in ('.calendar-reveal','.career-animation-layer > button','[data-phase21d-narration] [data-story-action=next]',
                             '[data-phase21d-narration] [data-story-action=finish]',
                             '[data-action=rescue-supply-draw]','[data-rescue-kind] [data-action=rescue-supply-ack]',
                             '[data-action=progress]'):
                action=page.locator(selector).first
                if action.is_visible() and action.is_enabled():
                    action.click()
                    break
            page.wait_for_timeout(300)
        line=page.locator('[data-ordinary-line]')
        try:
            page.wait_for_function("document.querySelector('[data-ordinary-line]')?.textContent?.length",timeout=10000)
        except Exception:
            print('DOM:',page.locator('body').inner_text()[-1600:],'ERRORS:',errors,flush=True)
            raise
        first=line.inner_text()
        assert page.get_by_text('依正式校曆處理課程、校務及事件。').count()==0
        assert line.evaluate("(n)=>getComputedStyle(n).textAlign")=='center'
        assert page.evaluate("revealDates.some(s=>s.includes('7 月 20 日')&&s.includes('暑輔・第 1 週'))")
        assert not page.evaluate('storyWithDailyStyle')
        retry=page.locator('[data-action=retry-ordinary]')
        try:
            retry.wait_for(timeout=12000)
        except Exception:
            print('FAILURE INJECTION DOM:',page.locator('body').inner_text()[-1300:],
             page.evaluate("[window.sent,sessionStorage.getItem('stage-b-fail'),document.hasFocus(),document.hidden]"),errors,page.evaluate(inspect),flush=True)
            raise
        failed=page.evaluate(inspect)
        assert len(failed['markers'])==0 and failed['classTalk']==0
        assert page.evaluate('sent.length')==1
        page.wait_for_timeout(2400)
        assert page.evaluate('sent.length')==1, 'retry without player'
        retry.click()
        for _ in range(70):
            if page.evaluate("(first)=>{const t=document.querySelector('[data-ordinary-line]')?.textContent;return t && t!==first}",first): break
            skip=page.locator('.career-animation-layer > button').first
            if skip.is_visible(): skip.click()
            page.wait_for_timeout(200)
        else: raise AssertionError(page.locator('body').inner_text())
        intermediate=page.evaluate(inspect)
        assert len(intermediate['markers'])>=1 and intermediate['classTalk']==0
        assert page.get_by_text('與全班交流',exact=True).count()==0
        # Let the ordinary day complete, then reload without acknowledging.
        card=page.locator('[data-tg-career-zero]')
        for _ in range(360):
            if card.is_visible(): break
            skip=page.locator('.career-animation-layer > button').first
            if skip.is_visible(): skip.click()
            page.wait_for_timeout(250)
        else: raise AssertionError(page.locator('body').inner_text())
        card_text=card.inner_text()
        before=page.evaluate(inspect)
        assert before['draws']==[0] and before['classTalk']==0
        notices=page.evaluate('normalNotices')
        assert notices==[],notices
        page.reload()
        page.get_by_role('button',name='繼續遊戲').click()
        card.wait_for(timeout=18000)
        assert card.inner_text()==card_text
        after_reload=page.evaluate(inspect)
        assert after_reload==before
        page.set_viewport_size({'width':844,'height':390})
        page.evaluate("sessionStorage.setItem('boundary-lose-ack','1')")
        card.get_by_role('button',name='進入下一天').evaluate("(b)=>{b.click();b.click();}")
        card.wait_for(state='hidden')
        reveal=page.locator('.calendar-reveal[data-revealing]')
        reveal.wait_for(timeout=18000)
        assert reveal.get_attribute('aria-label').find('7 月 21 日')>=0
        assert reveal.evaluate("(n)=>n.scrollWidth<=innerWidth && n.scrollHeight<=innerHeight")
        assert page.evaluate("document.documentElement.scrollWidth<=innerWidth")
        assert page.evaluate('boundaryWrites.length')==1
        reveal.click()
        after=page.evaluate(inspect)
        assert after['position']['date']=='2026-07-21'
        assert after['position']['slotId']=='early'
        assert after['revision']>=before['revision']+1
        assert not errors,errors
        print(json.dumps({'chromium':browser.version,'perSlotNarration':True,'failureNoRetry':True,
         'failure':failed,'afterOne':intermediate,'beforeConfirm':before,'afterConfirm':after,
         'reloadConfirmedSameCard':True,'lostAckRecoveredOneBoundary':True,'landscapeReveal':True,'firstDayReveal':True,'ordinarySaveNotices':notices},ensure_ascii=False))
        browser.close()
    server.shutdown()

if __name__=='__main__':
    main()
