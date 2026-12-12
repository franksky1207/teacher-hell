"""Actual Chromium check of the local studio and canonical background catalogue.

Run npm run build and npm run preview first. Requires Playwright for Python.
This never deploys or opens a real player's save.
"""
import json
import os
from pathlib import Path
from urllib.parse import urlsplit

from playwright.sync_api import expect, sync_playwright


ORIGIN = os.environ.get("PREVIEW_ORIGIN", "http://127.0.0.1:4173").rstrip("/")
PUBLIC = "https://franksky1207.github.io/teacher-hell"
assert urlsplit(ORIGIN).hostname in ("127.0.0.1", "localhost", "::1") or (
    ORIGIN == PUBLIC and os.environ.get("VERIFY_PUBLIC_PAGES") == "1"
)
# This browser always uses fresh contexts, including for the allowed public host.
RESULTS = []
GAME = []


def studio(browser, width, height, mobile=False, verify_all=False):
    context = browser.new_context(viewport={"width": width, "height": height},
                                  is_mobile=mobile, has_touch=mobile)
    page = context.new_page()
    errors, image_errors = [], []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.on("response", lambda r: image_errors.append(r.url)
            if "/assets/backgrounds/" in r.url and not r.ok else None)
    page.goto(f"{ORIGIN}/studio/")
    page.locator(".studio-art .art-preview").wait_for()
    page.select_option("[data-art-preview-category]", "backgrounds")
    image = page.locator("[data-bg-image]")
    image.wait_for()
    catalogue = page.evaluate("""async () => {
      const m = await import(new URL('./web/background-scenes.js',document.baseURI));
      return {entries:m.BACKGROUND_ENTRIES,
        groups:m.BACKGROUND_GROUPS.map(g=>[g.id,g.scenes.map(s=>s.id)])};
    }""")
    entries, groups = catalogue["entries"], catalogue["groups"]
    assert len(groups) == 8
    assert len({e["filename"] for e in entries}) == len(entries)

    def reveal_nav():
        toggle = page.locator("[data-bg-toggle]")
        if toggle.is_visible() and toggle.get_attribute("aria-expanded") == "false":
            toggle.click()

    reveal_nav()
    expect(page.locator("[data-bg-group]")).to_have_count(len(groups))
    for group_id, scene_ids in groups:
        group = page.locator(f'[data-bg-group="{group_id}"]')
        if group.get_attribute("aria-expanded") == "false":
            group.click()
        assert page.locator("[data-bg-scene]").evaluate_all(
            "(items) => items.map(e=>e.dataset.bgScene)") == scene_ids
    school = page.locator('[data-bg-group="school"]')
    if school.get_attribute("aria-expanded") == "false":
        school.click()
    page.locator('[data-bg-scene="school-classroom"]').click()
    variants = page.locator("[data-bg-variant]")
    assert variants.evaluate_all("(items)=>items.map(e=>e.dataset.bgVariant)") == [
        e["variant"] for e in entries if e["scene"] == "school-classroom"
    ]
    if variants.count() > 1:
        variants.nth(1).click()
        expect(image).to_have_attribute("src", f"{ORIGIN}/preview/web/assets/backgrounds/desktop/{entries[1]['filename']}")
        variants.first.click()

    def check_picture(entry, direction):
        expected_url = f"{ORIGIN}/preview/web/assets/backgrounds/{direction}/{entry['filename']}"
        expect(image).to_have_attribute("src", expected_url)
        page.wait_for_function("""url => {
          const img=document.querySelector('[data-bg-image]');
          return !img.hidden && img.src===url && img.complete && img.naturalWidth>0;
        }""", arg=expected_url)
        dims = image.evaluate("el=>[el.naturalWidth,el.naturalHeight]")
        target = 16 / 9 if direction == "desktop" else 9 / 16
        assert abs(dims[0] / dims[1] - target) < .015, (expected_url, dims)
        rect = page.locator("[data-bg-frame]").bounding_box()
        # Ignore at most two pixels of frame borders, not letterboxing.
        assert abs((rect["width"] - 2) / (rect["height"] - 2) - target) < .035, rect
        expect(page.locator("[data-bg-missing]")).to_be_hidden()

    choice = page.locator("[data-bg-cast-choice]")
    for direction in ("desktop", "mobile"):
        page.locator(f'[data-bg-direction="{direction}"]').click()
        check_picture(entries[0], direction)
        for mode, count in (("one", 1), ("two", 2), ("none", 0)):
            choice.select_option(mode)
            expect(page.locator(".background-test-person")).to_have_count(count)
            if count:
                expect(page.get_by_text("對話框遮擋測試（示意）", exact=True)).to_be_visible()
            else:
                expect(page.locator("[data-bg-cast]")).to_be_hidden()
    page.locator("[data-bg-next]").click()
    check_picture(entries[1], "mobile")
    page.locator("[data-bg-prev]").click()
    check_picture(entries[0], "mobile")
    page.locator("[data-bg-expand]").click()
    page.wait_for_function("document.fullscreenElement?.hasAttribute('data-bg-wrap')")
    check_picture(entries[0], "mobile")
    page.locator("[data-bg-expand]").evaluate("() => document.exitFullscreen()")
    page.wait_for_function("!document.fullscreenElement")
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth+1")
    decoded = []
    if verify_all:
        for direction in ("desktop", "mobile"):
            reveal_nav()
            if page.locator('[data-bg-group="school"]').get_attribute("aria-expanded") == "false":
                page.locator('[data-bg-group="school"]').click()
            page.locator('[data-bg-scene="school-classroom"]').click()
            page.locator(f'[data-bg-direction="{direction}"]').click()
            for i, entry in enumerate(entries):
                check_picture(entry, direction)
                decoded.append(f"{direction}/{entry['filename']}")
                if i < len(entries) - 1:
                    page.locator("[data-bg-next]").click()
            expect(page.locator("[data-bg-next]")).to_be_disabled()
        assert len(set(decoded)) == 2 * len(entries)
    assert page.evaluate("indexedDB.databases().then(d=>d.length)") == 0
    assert errors == image_errors == [], (errors, image_errors)
    RESULTS.append({"width": width, "height": height, "mobile": mobile,
                    "groups": len(groups), "scenes": sum(len(x[1]) for x in groups),
                    "versions": len(entries), "decodedAll": decoded})
    context.close()


def missing_picture(browser):
    context = browser.new_context()
    page = context.new_page()
    pattern = "**/web/assets/backgrounds/mobile/school-classroom-day.webp"
    page.route(pattern, lambda route: route.abort())
    page.goto(f"{ORIGIN}/studio/")
    page.locator(".studio-art .art-preview").wait_for()
    page.select_option("[data-art-preview-category]", "backgrounds")
    expect(page.locator("[data-bg-image]")).to_be_visible()
    page.locator('[data-bg-direction="mobile"]').click()
    expect(page.locator("[data-bg-missing]")).to_contain_text("直式背景尚未製作或載入失敗")
    expect(page.locator("[data-bg-image]")).to_be_hidden()
    assert page.locator("[data-bg-image]").get_attribute("src") is None
    page.unroute(pattern)
    page.locator('[data-bg-direction="mobile"]').click()
    expect(page.locator("[data-bg-image]")).to_be_visible()
    expect(page.locator("[data-bg-missing]")).to_be_hidden()
    assert page.evaluate("indexedDB.databases().then(d=>d.length)") == 0
    context.close()


def game_backgrounds(browser):
    for direction, options in (
        ("desktop", {"viewport": {"width": 1280, "height": 800}}),
        ("mobile", {"viewport": {"width": 390, "height": 844}, "is_mobile": True,
                    "has_touch": True,
                    "user_agent": "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Mobile Safari/604.1"})
    ):
        context = browser.new_context(**options)
        page = context.new_page()
        errors, requests, broken = [], [], []
        page.on("pageerror", lambda error: errors.append(str(error)))
        page.on("request", lambda r: requests.append(r.url))
        page.on("response", lambda r: broken.append(r.url)
                if "/assets/backgrounds/" in r.url and not r.ok else None)
        page.goto(f"{ORIGIN}/preview/")
        page.locator('[data-action="slots"]').click()
        expect(page.locator(".ui4-slots-screen")).to_be_visible()
        # A fresh isolated browser profile, never a real player's slot.
        page.locator('[data-action="new:1"]').click()
        page.locator('input[name="teacher-surname"]').fill("林")
        page.locator('input[name="teacher-given-name"]').fill("之恆")
        for action in ("teacher", "subjects", "subject:數學", "review", "create"):
            page.locator(f'[data-action="{action}"]').click()
        expect(page.locator("[data-phase21d-narration]")).to_be_visible(timeout=25000)
        page.wait_for_function("document.querySelector('#app')?.dataset.sceneAsset === 'ready'")
        prefix = f"{ORIGIN}/preview/web/assets/backgrounds/{direction}/"
        backgrounds = [url for url in requests if "/assets/backgrounds/" in url]
        assert backgrounds and all(url.startswith(prefix) for url in backgrounds), backgrounds
        assert not any("/preview-p/" in url for url in requests)
        assert errors == broken == [], (errors, broken)
        GAME.append({"orientation": direction, "sceneReady": True,
                     "assets": sorted({url.removeprefix(ORIGIN) for url in backgrounds})})
        context.close()


with sync_playwright() as pw:
    chromium = pw.chromium.launch(executable_path=os.environ.get("CHROMIUM_BIN"), headless=True,
                                  args=["--no-sandbox", "--disable-dev-shm-usage"])
    for w, h, is_mobile in ((1280, 540, False), (1024, 768, False), (390, 844, True), (320, 568, True)):
        studio(chromium, w, h, is_mobile, verify_all=w == 1280)
        print(f"PASS studio {w}×{h}", flush=True)
    missing_picture(chromium)
    game_backgrounds(chromium)
    result = {"chromium": chromium.version, "viewports": RESULTS,
              "missingPictureAndRecovery": True, "studioSaveDatabasesCreated": 0,
              "game": GAME}
    if path := os.environ.get("BACKGROUND_BROWSER_EVIDENCE"):
        Path(path).write_text(json.dumps(result, ensure_ascii=False, indent=2) + "\n")
    print("PASS intentional missing image notice, recovery, and canonical game backgrounds", flush=True)
