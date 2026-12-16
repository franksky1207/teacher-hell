"""Chromium player-entry gate for 25-B. Three normal fresh day-one careers,
never date advancement, test flags in the game, forged saves, or real profiles.
Run with PHASE25_ENGINEERING_BUILD=<fresh npm run build dist> CHROMIUM_BIN=...
Set PHASE25_BROWSER=webkit and WEBKIT_BIN to run the WPE desktop case.
"""
import json
import os
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread

from playwright.sync_api import expect, sync_playwright

build = Path(os.environ["PHASE25_ENGINEERING_BUILD"]).resolve()
assert (build / "manifest.json").is_file()
assert (build / "web/career-animation-player.js").is_file()

class Handler(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=build, **kwargs)

    def log_message(self, *_):
        pass

server = ThreadingHTTPServer(("127.0.0.1", 0), Handler)
Thread(target=server.serve_forever, daemon=True).start()
url = f"http://127.0.0.1:{server.server_port}/"
snapshot = """async () => {
  const {createIndexedDBStorage} = await import('/src/storage/indexeddb.js');
  const db = createIndexedDBStorage({factory:indexedDB,namespace:'test',testId:'preview-no-events'});
  try {
    const {token,payload} = await db.read(1);
    const world=payload?.world, bytes=new TextEncoder().encode(JSON.stringify(payload));
    const sha=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),b=>b.toString(16).padStart(2,'0')).join('');
    return {token,sha,date:world?.position.date,slot:world?.position.slotId};
  } finally {await db.close();}
}"""

def action(page, name):
    page.locator("button[data-action=" + json.dumps(name, ensure_ascii=False) + "]").click(timeout=55000)

def animation(page, name):
    locator = '.career-animation-layer iframe[data-scene="' + name + '"]'
    expect(page.locator(locator)).to_be_visible(timeout=55000)
    frame = page.frame_locator(locator)
    expect(frame.locator("canvas")).to_be_visible(timeout=55000)
    expect(frame.locator("#status")).to_be_hidden(timeout=55000)
    return frame

try:
    with sync_playwright() as p:
        engine=os.environ.get("PHASE25_BROWSER","chromium")
        assert engine in ("chromium","webkit")
        cases=[("easy",1366,768,None), ("normal",393,852,"iPhone"), ("hard",1024,768,"iPad")]
        if engine=="webkit":
            browser=p.webkit.launch(executable_path=os.environ.get("WEBKIT_BIN"))
            cases=cases[:1]
        else:
            browser=p.chromium.launch(executable_path=os.environ.get("CHROMIUM_BIN"),
                                      args=["--no-sandbox","--disable-dev-shm-usage"])
        for difficulty,width,height,device in cases:
            opts={"viewport":{"width":width,"height":height},"service_workers":"block"}
            if device:
                opts.update(is_mobile=True,has_touch=True,user_agent=
                            f"Mozilla/5.0 ({device}; CPU OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Mobile Safari/604.1")
            context=browser.new_context(**opts)
            page=context.new_page()
            errors,missing=[],[]
            page.on("pageerror", lambda e: errors.append(str(e)))
            page.on("response",lambda r: missing.append(r.url) if r.status>=400 and not r.url.endswith("/favicon.ico") else None)
            page.goto(url,wait_until="domcontentloaded")
            for key in ["slots","new:1","difficulty:"+difficulty]:
                action(page,key)
            page.locator('[name="teacher-surname"]').fill("林")
            page.locator('[name="teacher-given-name"]').fill("之恆")
            for key in ["teacher","subjects","subject:數學","review","create"]:
                action(page,key)
            first=animation(page,"C06")
            first.locator('#play').evaluate("""async e => {
              const w=e.ownerDocument.defaultView;
              await new Promise((resolve,reject)=>{
                const start=performance.now();
                const check=()=>{
                  if(w.eval('clock?.kind==="audio" && !audio.paused && time>clipStart+.15'))resolve();
                  else if(performance.now()-start>7000)reject(Error('C06 first playhead did not progress on audio'));
                  else requestAnimationFrame(check);
                };
                check();
              });
            }""")
            expect(first.locator("#continue")).to_be_visible(timeout=35000)
            first.locator("#continue").click()
            expect(page.locator(".story-page-number")).to_have_text("1／5",timeout=55000)
            for i in range(2,6):
                page.locator('[data-story-action="next"]').click()
                expect(page.locator(".story-page-number")).to_have_text(f"{i}／5",timeout=55000)
            page.locator('[data-story-action="finish"]').click()
            frame=animation(page,"A01")
            frame.locator('#play').evaluate("""async e => {
              const w=e.ownerDocument.defaultView;
              await new Promise((resolve,reject)=>{
                const start=performance.now();
                const check=()=>{
                  if(w.eval('clock?.kind==="audio" && !audio.paused && time>clipStart+.15'))resolve();
                  else if(performance.now()-start>7000)reject(Error('A01 first playhead did not progress on audio'));
                  else requestAnimationFrame(check);
                };
                check();
              });
            }""")
            expect(frame.locator("#again")).to_be_hidden()
            expect(frame.locator("input[type=range], output, #skip")).to_have_count(0)
            before=page.evaluate(snapshot)
            assert before['date']=='2026-07-20' and before['token'],before
            c=frame.locator("canvas").evaluate("e=>[e.width,e.height]")
            assert (c[0] < c[1]) == (device=="iPhone"),c
            extra={}
            if difficulty=="easy":
                expect(frame.locator("#continue")).to_be_visible(timeout=35000)
                assert page.evaluate(snapshot)==before
                frame.locator("#again").click()
                expect(frame.locator("#continue")).to_be_hidden()
                assert page.evaluate(snapshot)==before
                page.reload(wait_until="domcontentloaded")
                action(page,"slots")
                action(page,"load:1")
                frame=animation(page,"A01")
                assert page.evaluate(snapshot)==before
                expect(frame.locator("#continue")).to_be_visible(timeout=35000)
                frame.locator("#continue").click()
                extra.update(lastFrame=True,replay=True,pendingReload=True,resumedTokenUnchanged=True)
            elif device=="iPhone":
                cdp=context.new_cdp_session(page)
                cdp.send("Emulation.setDeviceMetricsOverride",{
                    "width":height,"height":width,"deviceScaleFactor":1,"mobile":True,
                    "screenOrientation":{"type":"landscapePrimary","angle":90}})
                expect(page.locator(".phase20-rotate-notice")).to_be_visible()
                frame.locator('#continue').evaluate('e=>e.click()')
                assert page.evaluate(snapshot)==before
                cdp.send("Emulation.setDeviceMetricsOverride",{
                    "width":width,"height":height,"deviceScaleFactor":1,"mobile":True,
                    "screenOrientation":{"type":"portraitPrimary","angle":0}})
                expect(page.locator('.career-animation-layer')).to_be_visible()
                expect(frame.locator("#continue")).to_be_visible(timeout=35000)
                frame.locator("#continue").click()
                extra.update(rotationCannotBypass=True)
            else:
                expect(frame.locator("#continue")).to_be_visible(timeout=35000)
                frame.locator("#continue").click()
            expect(page.locator(".career-animation-layer")).to_have_count(0,timeout=55000)
            expect(page.locator('button[data-action="notebook"]')).to_be_visible(timeout=55000)
            after=page.evaluate(snapshot)
            assert after["date"]==before["date"] and after["slot"]==before["slot"],(before,after)
            assert not errors and not missing,(errors,missing)
            print(json.dumps({"engine":engine,"browser":browser.version,"difficulty":difficulty,"viewport":[width,height],
                              "canvas":c,"date":after["date"],"slot":after["slot"],"openingAndA01AudioClockWithoutManualPlay":True,
                              "noDateOrSlotAdvance":True,**extra},ensure_ascii=False),flush=True)
            context.close()
        browser.close()
finally:
    server.shutdown()
