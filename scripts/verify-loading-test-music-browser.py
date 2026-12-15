"""Check actual audio and overlay controls using a fresh Chromium profile."""
import argparse
import json
import os
from urllib.parse import urlsplit

from playwright.sync_api import expect, sync_playwright

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument("base", help="Server root (including /teacher-hell for Pages)")
parser.add_argument("chromium")
parser.add_argument("--proxy", action="store_true", help="Use the runner's HTTPS_PROXY")
args = parser.parse_args()
base = args.base.rstrip("/")
site = urlsplit(base)
assert site.hostname in {"localhost", "127.0.0.1", "::1"} or (
    site.scheme == "https"
    and site.hostname == "franksky1207.github.io"
    and site.path == "/teacher-hell"
), "use an isolated loopback server or the exact project Pages base"

MONITOR = """(() => {
 window.musicProbe = {channels:[], events:[]};
 window.Audio = new Proxy(window.Audio, {construct(Target,args,newTarget){
  const a=Reflect.construct(Target,args,newTarget);
  musicProbe.channels.push(a);
  for(const event of ['loadstart','playing','pause','emptied','error','ended'])
   a.addEventListener(event,()=>musicProbe.events.push(event));
  return a;
 }});
})()"""

SNAPSHOT = """() => {
 const a=musicProbe.channels[0];
 return {channels:musicProbe.channels.length, paused:a.paused, time:a.currentTime,
   src:a.currentSrc, volume:a.volume, loop:a.loop,
   loads:musicProbe.events.filter(x=>x==='loadstart').length,
   pauses:musicProbe.events.filter(x=>x==='pause').length,
   plays:musicProbe.events.filter(x=>x==='playing').length,
   duration:a.duration};
}"""

def check(browser, width, height):
    touch = width <= 1024
    context = browser.new_context(
        viewport={"width":width,"height":height}, is_mobile=width==390, has_touch=touch,
    )
    page = context.new_page()
    errors, failed_assets, sound_status = [], [], []
    page.on("pageerror", lambda error: errors.append(str(error)))
    def response(r):
        if r.status >= 400 and ("/loading-test/" in r.url or "/web/" in r.url):
            failed_assets.append([r.status,r.url])
        if r.url.endswith("/school.ogg"):
            sound_status.append(r.status)
    page.on("response",response)
    page.add_init_script(MONITOR)
    r=page.goto(base+"/loading-test/",wait_until="domcontentloaded",timeout=40000)
    assert r and r.status==200
    expect(page.locator("#demo-status")).to_have_text("就緒",timeout=25000)
    assert page.locator("#demo-background").evaluate("e=>e.naturalWidth>0")
    assert page.locator("[data-uniform]").evaluate_all("""els=>els.length===2 &&
      els.every(e=>e.getContext('2d').getImageData(0,0,e.width,e.height).data.some((a,i)=>i%4===3&&a>0))""")
    dock, toggle, expand, panel, volume, layer, start, end = (
        page.locator(s) for s in (
            ".music-dock","[data-music-toggle]","[data-music-expand]","[data-music-panel]",
            "[data-music-volume]",".wait-layer","#start","#end"
        )
    )
    def press(locator):
        (locator.tap if touch else locator.click)()
    expect(dock).to_have_count(1)
    expect(dock.locator("button")).to_have_count(2)
    expect(toggle).to_be_visible()
    expect(panel).to_be_hidden()
    assert page.evaluate("musicProbe.channels.length")==0, "audio before user interaction"
    press(expand)
    expect(panel).to_be_visible()
    page.wait_for_function("musicProbe.channels[0]?.currentTime>.75 && musicProbe.channels[0].volume>.60",timeout=22000)
    original=page.evaluate(SNAPSHOT)
    assert original["src"].endswith("/web/assets/music/school.ogg")
    assert original["loop"] and not original["paused"] and original["channels"]==1
    press(start)
    expect(layer).to_be_visible(timeout=5000)
    expect(page.locator(".wait-title")).to_have_text("正在處理中…")
    expect(page.locator(".wait-actor")).to_have_count(3,timeout=18000)
    assert page.locator("#demo-underlay").evaluate("e=>e.inert")
    assert dock.evaluate("""e=>{
      const layer=document.querySelector('.wait-layer'), origin=e.getBoundingClientRect();
      const hit=(a)=>{const r=a.getBoundingClientRect();return a.contains(document.elementFromPoint(r.left+r.width/2,r.top+r.height/2))};
      return !layer.contains(e) && !e.closest('[inert]') &&
       origin.right <= innerWidth && origin.top >= 0 &&
       [...e.querySelectorAll('button,input')].every(hit);
    }""")
    # Every control is operable while the overlay is active, including touch/keyboard.
    old=page.evaluate(SNAPSHOT)
    box=volume.bounding_box()
    x,y=box['x']+box['width']*.31,box['y']+box['height']/2
    if touch: page.touchscreen.tap(x,y)
    else: page.mouse.click(x,y)
    page.wait_for_function("musicProbe.channels[0].volume<.55")
    volume.focus()
    volume.press("ArrowRight")
    expected=int(volume.input_value())/100
    page.wait_for_function("v=>Math.abs(musicProbe.channels[0].volume-v)<.005",arg=expected)
    fresh=page.evaluate(SNAPSHOT)
    assert fresh["time"] >= old["time"]
    assert fresh["loads"]==original["loads"] and fresh["pauses"]==original["pauses"]
    assert fresh["plays"]==original["plays"]
    assert fresh["time"]>original["time"]+2.5 and not fresh["paused"]
    assert fresh["channels"]==1 and fresh["src"]==original["src"]
    press(expand)
    expect(panel).to_be_hidden()
    press(expand)
    expect(panel).to_be_visible()
    expect(page.locator(".wait-line")).not_to_have_text("老師，等一下啦，真的有在處理。",timeout=7000)
    # End stays clickable even with the panel open; music does not get a new play/load.
    before_end=page.evaluate(SNAPSHOT)
    press(end)
    expect(layer).to_be_hidden()
    after_end=page.evaluate(SNAPSHOT)
    assert after_end["time"]>before_end["time"] and not after_end["paused"]
    assert all(after_end[k]==original[k] for k in ["channels","src","plays","pauses","loads"])
    # Verify the native looping behavior by seeking near the end and allowing playback to cross it.
    page.wait_for_function("Number.isFinite(musicProbe.channels[0].duration)")
    page.evaluate("musicProbe.channels[0].currentTime=musicProbe.channels[0].duration-.35")
    page.wait_for_function("!musicProbe.channels[0].seeking && musicProbe.channels[0].currentTime>.02 && musicProbe.channels[0].currentTime<1.8")
    assert page.evaluate(SNAPSHOT)["loads"]==original["loads"]
    press(start)
    expect(layer).to_be_visible(timeout=5000)
    press(toggle)
    page.wait_for_function("musicProbe.channels[0].paused")
    off=page.evaluate(SNAPSHOT)
    press(toggle)
    page.wait_for_function("!musicProbe.channels[0].paused && musicProbe.channels[0].currentTime>0.1")
    assert page.evaluate(SNAPSHOT)["time"]>=off["time"]
    press(toggle)
    press(end)
    expect(layer).to_be_hidden()
    press(start)
    expect(layer).to_be_visible(timeout=5000)
    assert page.evaluate(SNAPSHOT)["paused"], "waiting re-enabled music"
    press(end)
    expect(layer).to_be_hidden()
    assert page.evaluate(SNAPSHOT)["channels"]==1
    assert page.evaluate("JSON.parse(localStorage.getItem('teacher-hell:music:v1'))")=={
        'enabled':False,'volume':expected}
    saved_sound=sound_status[:]
    assert saved_sound and all(status in (200,206,304) for status in saved_sound),saved_sound
    # Confirm the official preference is restored without starting audio on reload.
    page.reload(wait_until="domcontentloaded")
    expect(page.locator("#demo-status")).to_have_text("就緒",timeout=25000)
    expect(toggle).to_have_attribute("aria-pressed","false")
    assert page.evaluate("musicProbe.channels.length")==0
    press(expand)
    assert int(volume.input_value())==round(expected*100)
    press(toggle)
    page.wait_for_function("musicProbe.channels[0]?.currentTime>.15")
    page.evaluate("dispatchEvent(new PageTransitionEvent('pagehide',{persisted:false}))")
    assert page.evaluate("musicProbe.channels[0].paused && musicProbe.channels[0].getAttribute('src')===''")
    expect(dock).to_have_count(0)
    assert not errors and not failed_assets, (errors,failed_assets)
    print("PASS",json.dumps({"size":[width,height],"oggHTTP":sorted(set(saved_sound)),
         "startedAt":round(original["time"],2),"afterWait":round(after_end["time"],2),
         "volume":expected,"singleChannel":True,"nativeLoop":True,"cleanup":True}),flush=True)
    context.close()

with sync_playwright() as p:
    options={"proxy":{"server":os.environ["HTTPS_PROXY"]}} if args.proxy else {}
    b=p.chromium.launch(executable_path=args.chromium,args=[
        "--no-sandbox", "--disable-dev-shm-usage", "--autoplay-policy=user-gesture-required"
    ],**options)
    for w,h in [(1280,720),(1024,768),(390,844)]:
        check(b,w,h)
    b.close()
