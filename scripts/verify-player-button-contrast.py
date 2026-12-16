"""Chromium contrast check for the actual player UI. Uses disposable saves."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from threading import Thread
from pathlib import Path
import json
import os
from playwright.sync_api import sync_playwright


class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *_):
        pass


COLORS = """nodes=>nodes.filter(n=>n.getClientRects().length).flatMap(n=>{
 const parts=s=>s.match(/[\\d.]+/g)?.map(Number)??[];
 const mix=(a,b)=>{const o=a[3]??1;return a.slice(0,3).map((x,i)=>x*o+b[i]*(1-o));};
 const luminance=c=>c.slice(0,3).map(x=>x/255).map(x=>x<=.04045?x/12.92:((x+.055)/1.055)**2.4)
  .reduce((v,x,i)=>v+x*[.2126,.7152,.0722][i],0);
 const opacity=Number(getComputedStyle(n).opacity), colors=getComputedStyle(n), layers=[];
 // Opaque tokens remain exactly measurable independent of ancestor graphics.
 // For existing translucent styles on the paper surface, evaluate both paper
 // gradient ends, plus computed ancestor solid backgrounds.
 for(let el=n;el;el=el.parentElement){
  const c=parts(getComputedStyle(el).backgroundColor);if(c.length<3)continue;
  layers.push(c);if((c[3]??1)===1)break;
 }
 const base=['#faf6ec','#eae2d2'].map(s=>[1,3,5].map(i=>parseInt(s.slice(i,i+2),16)));
 return [n,...n.querySelectorAll('strong,small,.ui4-card__selection,.ui4-difficulty-card__level,.ui4-difficulty-card__tenure')]
  .map(ch=>{
   const f=parts(getComputedStyle(ch).color);
   const ratios=base.map(back=>{
    const bg=layers.reduceRight((b,a)=>mix(a,b),back);
    const ink=mix(f,bg), L=luminance(mix([...ink,opacity],back)), B=luminance(mix([...bg,opacity],back));
    return (Math.max(L,B)+.05)/(Math.min(L,B)+.05);
   });
   return {label:ch===n?(n.dataset.action??n.textContent.trim().slice(0,50)):ch.textContent.trim().slice(0,40),
    background:colors.backgroundColor,ink:getComputedStyle(ch).color,ratio:Math.min(...ratios),disabled:n.disabled};
  });
});"""


def run(browser, url, viewport):
    context = browser.new_context(viewport=viewport, reduced_motion="reduce",
                                  has_touch=viewport["width"]<1000)
    page = context.new_page()
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    baseline = os.environ.get("BUTTON_BASELINE")
    if baseline:
        page.route("**/web/phase20-visual.css",
                   lambda route: route.fulfill(path=baseline, content_type="text/css"))
    result = {}
    def click(action):
        page.locator(f'[data-action="{action}"]').first.click(timeout=20000)
    def audit(name, selector):
        page.locator(selector).first.wait_for(timeout=20000)
        rows = page.locator(selector).evaluate_all(COLORS)
        assert rows, name
        result[name] = dict(count=len(rows),minimum=min(r["ratio"] for r in rows),
                            below=[r for r in rows if r["ratio"]<4.5])
    assert page.goto(url).ok
    click("slots")
    page.locator("summary").first.wait_for()
    for detail in page.locator(".ui4-slot-card details").all():
        detail.evaluate("(el)=>el.open=true")
    audit("three empty slots + import and back", ".ui4-slots-screen button")
    click("new:1")
    audit("difficulty including selected and secondary/back", ".ui4-setup button")
    page.locator('[name="teacher-surname"]').fill("林")
    page.locator('[name="teacher-given-name"]').fill("驗收")
    click("teacher")
    audit("abilities + reroll", ".ui4-setup button")
    click("reroll")
    click("subjects")
    click("subject:英文")
    audit("subjects including selected", ".ui4-setup button")
    click("review")
    audit("final confirmation", ".ui4-setup button")
    target = page.locator('[data-action="create"]')
    if viewport["width"]>=1000:
        target.hover()
        audit("primary hover", '[data-action="create"]')
    target.evaluate("(button)=>{button.disabled=true;}")
    audit("disabled while controls locked", '[data-action="create"]')
    target.evaluate("(button)=>button.disabled=false")
    click("create")
    for _ in range(60):
        if page.locator('[data-action="menu"]').is_visible() and not page.locator('.career-animation-layer,.calendar-reveal,.overlay').count(): break
        page.evaluate("""()=>{for(const selector of ['.career-animation-layer > button','.calendar-reveal',
          '[data-phase21d-narration] [data-story-action="next"]','[data-phase21d-narration] [data-story-action="finish"]']){
          const action=document.querySelector(selector);
          if(action?.getClientRects().length&&!action.disabled){action.click();break;}
        }}""")
        page.wait_for_timeout(100)
    click("notebook")
    audit("notebook", ".phase20-sheet button:not(:disabled)")
    page.locator('.phase20-sheet > header [data-action="close"]').first.click()
    click("menu")
    audit("in-game menu", ".phase20-menu-dialog button:not(:disabled)")
    def accept_slot_confirmation(dialog):
        if dialog.type == "confirm" and dialog.message == "離開目前畫面並選擇存檔？":
            dialog.accept()
        else:
            errors.append(dialog.message)
            dialog.dismiss()
    page.on("dialog",accept_slot_confirmation)
    click("menu-choose-slot")
    page.locator('[data-action="load:1"]').wait_for()
    for detail in page.locator(".ui4-slot-card details").all():
        detail.evaluate("(el)=>el.open=true")
    audit("occupied + empty slots, export and overwrite", ".ui4-slots-screen button")
    audit("danger: delete and overwrite", '.ui4-slot-card:not(.ui4-slot-card--empty) .ui4-slot-card__more-actions button:is([data-action^="delete:"],[data-action^="new:"],[data-action^="import:"])')
    # Use the same styling on the actual screen classes, without fabricating a
    # completed save or invoking any destructive action.
    page.evaluate("""()=>{document.querySelector('#app').innerHTML=
      '<main class="game game--story phase20-completion"><div class="story"><button data-action="completion-details">結局與任期成果</button></div></main>'; }""")
    audit("completion CSS surface only", ".phase20-completion .story button")
    print(json.dumps(dict(browser=browser.version, viewport=viewport, groups=result, errors=errors),
                     ensure_ascii=False), flush=True)
    assert not errors, errors
    context.close()
    return not any(group["below"] for group in result.values())


if __name__ == "__main__":
    server = ThreadingHTTPServer(("127.0.0.1", 0), partial(Quiet, directory=str(Path("dist").resolve())))
    Thread(target=server.serve_forever, daemon=True).start()
    try:
        with sync_playwright() as p:
            browser = p.chromium.launch(executable_path=os.environ.get("CHROMIUM_BIN"),args=["--no-sandbox"])
            resolved = [run(browser, f"http://127.0.0.1:{server.server_port}/", view)
                        for view in ({"width":1280,"height":800},{"width":844,"height":390})]
            assert os.environ.get("BUTTON_BASELINE") or all(resolved)
    finally:
        server.shutdown()
