"""Exercise the Studio 2D player using the existing standalone Playwright setup.

Run against a prepared Studio build: python scripts/verify-studio-2d-controls.py URL
STUDIO_PATCH_DIR is for isolated QA only: intercept the three candidate program files
against the current sealed Pages tree without publishing. CHROMIUM_BIN is optional.
Controlled browser failures are not iPhone Safari evidence.
"""
import json
import os
import shutil
import sys
from pathlib import Path

from playwright.sync_api import expect, sync_playwright

url = sys.argv[1].rstrip("/") + "/"
patch = os.getenv("STUDIO_PATCH_DIR")
engine = os.getenv("CHROMIUM_BIN") or shutil.which("chromium")
options = {"args": ["--no-sandbox", "--disable-dev-shm-usage", "--autoplay-policy=no-user-gesture-required"]}
if engine:
    options["executable_path"] = engine
if os.getenv("STUDIO_QA_PROXY"):
    options["proxy"] = {"server": os.environ["HTTPS_PROXY"]}

def candidate_route(body, content_type):
    def serve(route):
        route.fulfill(status=200, body=body, content_type=content_type)
    return serve

probe = """(() => {
 if (!window.frameElement?.galleryAnimationOptions) return;
 const original = HTMLMediaElement.prototype.play;
 window.qa = {first: true, attempts: []};
 HTMLMediaElement.prototype.play = function(...args) {
   const trusted = navigator.userActivation?.isActive;
   qa.attempts.push({trusted, from: this.currentTime});
   if (qa.first) {
     qa.first = false;
     return Promise.reject(new DOMException('Controlled first-start denial', 'NotAllowedError'));
   }
   return original.apply(this, args);
 };
})();"""

def check_label_sync(page, frame, expected_index):
    frame.wait_for_function("(index)=>ready&&menu.selectedIndex===index", arg=expected_index, timeout=50000)
    code, title = frame.evaluate("[menu.value,program[menu.selectedIndex].title]")
    expect(page.locator(".film-caption strong")).to_contain_text(title)
    expect(page.locator(".film-list [aria-pressed=true]")).to_have_attribute("data-code", code)
    assert page.url.split("#")[-1] == f"animations/{code}/1", page.url

with sync_playwright() as pw:
    browser = pw.chromium.launch(**options)
    for width, height in [(1280, 720), (1024, 768), (390, 844)]:
        mobile = width < 500
        if os.getenv("STUDIO_QA_ONLY") == "mobile" and not mobile:
            continue
        context = browser.new_context(viewport={"width": width, "height": height}, is_mobile=mobile, has_touch=mobile)
        if patch:
            for name, mime in [("gallery.js", "application/javascript"), ("player.js", "application/javascript"), ("style.css", "text/css")]:
                content = (Path(patch) / name).read_text()
                context.route("**/studio/animations-*/" + (name if name == "gallery.js" else "player/" + name),
                              candidate_route(content, mime))
        page = context.new_page()
        errors = []
        page.on("pageerror", lambda err: errors.append(str(err)))
        page.set_default_timeout(45000)
        if mobile:
            page.add_init_script(probe)
        assert page.goto(url, wait_until="domcontentloaded").ok
        tab = page.locator("#studio-tab-animations")
        tab.click()
        player = page.locator(".film-player iframe")
        frame = player.element_handle().content_frame()
        sound = frame.locator("#sound")
        frame.wait_for_function("ready", timeout=55000)
        expect(frame.locator("#scene-prev")).to_be_disabled()
        expect(frame.locator("#scene-next")).to_be_enabled()
        check_label_sync(page, frame, 0)
        assert frame.evaluate("""() => document.body.scrollWidth <= innerWidth &&
          document.querySelector('.gallery-step').getBoundingClientRect().bottom <=
          document.querySelector('section').getBoundingClientRect().top + 1""")
        result = {"viewport": [width, height], "chromium": browser.version}
        if mobile:
            expect(sound).to_have_attribute("data-audio-state", "blocked")
            frame.wait_for_function("time>.5")
            before = frame.evaluate("time")
            sound.click()
            expect(sound).to_have_attribute("data-audio-state", "playing", timeout=14000)
            assert frame.evaluate("!audio.paused&&audio.currentTime>0&&qa.attempts.at(-1).trusted")
            assert frame.evaluate("time") >= before - .08
            result["controlledNotAllowedRecoveredViaTrustedClick"] = True
            result["noTimelineReset"] = True
        else:
            expect(sound).to_have_attribute("data-audio-state", "playing", timeout=14000)
            assert frame.evaluate("!audio.paused&&audio.currentTime>0")
            result["nativeAudioTimeAdvanced"] = True

        frame.locator("#scene-next").click()
        check_label_sync(page, frame, 1)
        frame.locator("#scene-prev").click()
        check_label_sync(page, frame, 0)
        if width in (1280, 390):
            total = frame.evaluate("menu.options.length")
            frame.locator("#scene").select_option(index=total - 1)
            check_label_sync(page, frame, total - 1)
            expect(frame.locator("#scene-next")).to_be_disabled()
            expect(frame.locator("#scene-prev")).to_be_enabled()
            frame.locator("#scene-prev").click()
            check_label_sync(page, frame, total - 2)
            result["endEdgeNoWrap"] = True
        if width == 1280:
            variant_scene = frame.evaluate("program.findIndex((v,i)=>i>0&&i<program.length-2&&v.versions.length>1)")
            frame.locator("#scene").select_option(index=variant_scene)
            check_label_sync(page, frame, variant_scene)
            frame.locator("#variant").select_option(index=1)
            frame.wait_for_function("ready&&choices.selectedIndex===1", timeout=50000)
            search = page.locator('[aria-label="搜尋動畫"]')
            search.fill(frame.evaluate("menu.value"))
            frame.locator("#scene-next").click()
            check_label_sync(page, frame, variant_scene + 1)
            assert frame.evaluate("choices.selectedIndex") == 0
            assert search.input_value() == ""
            # Several events during one render still step by the live dropdown, not the old painted scene.
            frame.evaluate("()=>{for(let i=0;i<3;i++)document.querySelector('#scene-prev').click()}")
            check_label_sync(page, frame, max(0, variant_scene-2))
            result["variantResetSearchAndRapidSteps"] = True
        if mobile:
            # Leave and reenter unmuted; a fresh iframe exercises first-start recovery again.
            page.locator("#studio-tab-art").click()
            expect(player).to_have_count(0)
            tab.click()
            frame = player.element_handle().content_frame()
            sound = frame.locator("#sound")
            frame.wait_for_function("ready", timeout=55000)
            expect(sound).to_have_attribute("data-audio-state", "blocked")
            sound.click()
            expect(sound).to_have_attribute("data-audio-state", "playing", timeout=14000)
            sound.click()
            expect(sound).to_have_attribute("data-audio-state", "muted")
            page.locator("#studio-tab-art").click()
            expect(player).to_have_count(0)
            tab.click()
            frame = player.element_handle().content_frame()
            frame.wait_for_function("ready&&time>.2", timeout=55000)
            expect(frame.locator("#sound")).to_have_attribute("data-audio-state", "muted")
            assert frame.evaluate("audio.paused&&qa.attempts.length===0")
            result["unmutedReentryAndMutedPreferenceVerified"] = True
            frame.locator("#skip").click()
            frame.locator("#sound").click()
            expect(frame.locator("#sound")).to_have_attribute("data-audio-state", "armed")
            assert frame.evaluate("time===clipEnd&&!frame&&audio.paused&&qa.attempts.length===0")
            result["enablingSoundAfterEndDoesNotReplay"] = True
        assert not errors, errors
        print(json.dumps(result, ensure_ascii=False), flush=True)
        context.close()
    # Exercise real failed OGG requests, distinct from the controlled NotAllowedError.
    context = browser.new_context(viewport={"width": 1280, "height": 720})
    if patch:
        for name, mime in [("gallery.js", "application/javascript"), ("player.js", "application/javascript"), ("style.css", "text/css")]:
            content = (Path(patch) / name).read_text()
            context.route("**/studio/animations-*/" + (name if name == "gallery.js" else "player/" + name),
                          candidate_route(content, mime))
    failed_requests = []
    def offline_ogg(route):
        failed_requests.append(route.request.url)
        route.fulfill(status=503, body="Controlled audio network failure")
    context.route("**/assets/music/school.ogg", offline_ogg)
    page = context.new_page()
    assert page.goto(url, wait_until="domcontentloaded").ok
    page.locator("#studio-tab-animations").click(timeout=50000)
    frame = page.locator(".film-player iframe").element_handle().content_frame()
    expect(frame.locator("#sound")).to_have_attribute("data-audio-state", "failed", timeout=45000)
    frame.wait_for_function("ready&&time>.4&&audio.paused", timeout=45000)
    assert failed_requests
    context.unroute("**/assets/music/school.ogg")
    frame.locator("#sound").click()
    expect(frame.locator("#sound")).to_have_attribute("data-audio-state", "playing", timeout=15000)
    assert frame.evaluate("time>.4&&!audio.paused")
    print(json.dumps({"controlledHTTP503Recovered": True}, ensure_ascii=False), flush=True)
    context.close()
    browser.close()
