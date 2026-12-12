"""Read-only desktop/mobile exercise of a local V1 candidate.
Optional save fixtures are made by the real formal runtime, never player saves.
"""
import json
import sys
from pathlib import Path
from urllib.parse import urlsplit
from urllib.request import urlopen
from playwright.sync_api import expect, sync_playwright

if not 3 <= len(sys.argv) <= 5:
    raise SystemExit("usage: v1-browser-smoke.py LOOPBACK_ROOT CHROMIUM [START_SAVE [LAST_PAGE_SAVE]]")
base, chromium, *fixtures = sys.argv[1:]
base = base.rstrip("/")
if urlsplit(base).hostname not in {"127.0.0.1", "localhost", "::1"}:
    raise ValueError("Browser acceptance must target a localhost candidate")
preview, reader = base + "/preview/", base + "/stories/"
p_index = json.load(urlopen(reader + "p-data/index.json"))
assert len(p_index["stories"]) == 606
tg_index = json.load(urlopen(reader + "data/index.json"))
assert len(tg_index["stories"]) == 2400

with sync_playwright() as p:
    browser = p.chromium.launch(executable_path=chromium, args=["--no-sandbox"])
    for width, height in [(1440, 900), (390, 844)]:
        context = browser.new_context(viewport={"width": width, "height": height}, accept_downloads=False)
        page = context.new_page()
        page.set_default_timeout(45000)
        errors = []
        page.on("pageerror", lambda err: errors.append(str(err)))
        page.on("dialog", lambda dialog: (errors.append(dialog.message), dialog.dismiss()) if dialog.type == "alert" else dialog.accept())
        def act(action):
            page.locator(f'[data-action="{action}"]:visible').click()
        def nav(action):
            page.locator(f'[data-story-action="{action}"]').click()
        response = page.goto(base + "/studio/")
        if response.ok and page.locator('[data-studio-tab="avg"]').count():
            page.locator('[data-studio-tab="avg"]').click()
        else:
            page.goto(preview + ("&" if "?" in preview else "?") + "dev=1")
            for action in ["dev-center", "avg-preview", "avg-settings"]:
                act(action)
        act("avg-kind:P")
        page.locator('[data-avg-filter="pClass"]').select_option("P5")
        page.locator("[data-avg-search]").fill("P5-001")
        act("avg-select-story:P5-001")
        act("avg-start")
        expect(page.locator('[data-p-avg][data-scene-asset="ready"]')).to_be_visible()
        orientation = "mobile" if width < 650 else "desktop"
        background = page.locator("[data-p-avg]").evaluate(f'(node) => node.style.getPropertyValue("--scene-preview-{orientation}")')
        assert f"/{orientation}/" in background
        expect(page.locator(".story-actor--art-ready canvas").first).to_be_visible(timeout=18000)
        nav("next")
        nav("previous")
        expect(page.locator('[data-story-action="select"]')).to_have_count(0)
        for _ in range(80):
            if page.locator('[data-story-action="next"]').count() == 0:
                break
            nav("next")
        nav("finish")
        expect(page.locator('[data-story-state="ended"]')).to_be_visible()
        act("p-avg-replay")
        expect(page.locator('[aria-label="頁碼"]')).to_contain_text("1／")
        for category, story_id, expected in [("T", "T1-001", 8), ("G", "G0001", 4)]:
            act("avg-settings")
            act("avg-kind:" + category)
            page.locator("[data-avg-search]").fill(story_id)
            act("avg-select-story:" + story_id)
            act("avg-start")
            for _ in range(80):
                if page.locator('[data-story-action="next"]').count() == 0:
                    break
                nav("next")
            expect(page.locator('[data-story-action="select"]')).to_have_count(4)
            page.locator('[data-story-action="select"]').first.click()
            nav("confirm")
            expect(page.locator("[data-avg-result] option")).to_have_count(expected)
        page.goto(reader + "#P5-102")
        expect(page.locator("#p-story-subtitle")).to_contain_text("P5-102")
        expect(page.locator("#p-story-prose")).to_be_visible()
        page.locator("#p-teacher-delta summary").click()
        expect(page.locator("#p-delta-values")).to_contain_text("+8")
        expect(page.locator("#structured-preview")).to_be_hidden()
        page.locator("#reader-mode-tg").click()
        expect(page.locator("#story-title")).to_be_visible()
        expect(page.locator("#story-count")).to_contain_text("2400")
        expect(page.locator("#options-content .option-block")).to_have_count(4)
        print(f"{width}×{height}: 606 P candidates, 2400 T/G index; real AVG P5 art ({orientation}), page/replay, T/G choice/result, reader P5 upper ID and T/G", flush=True)
        for slot, path in enumerate(fixtures, 1):
            page.goto(preview + ("&" if "?" in preview else "?") + "dev=1")
            act("slots")
            with page.expect_file_chooser() as chooser:
                act(f"import:{slot}")
            chooser.value.set_files(str(Path(path).resolve()))
            expect(page.locator(f'[data-action="load:{slot}"]')).to_be_visible()
            act(f"load:{slot}")
            story = page.locator("[data-p-career]")
            expect(story).to_be_visible()
            expect(page.locator("#app[data-scene-asset=ready]")).to_be_visible()
            expect(page.locator('[data-story-action="select"]')).to_have_count(0)
            def state():
                return page.evaluate("""async slot => {
 const {createIndexedDBStorage}=await import('./src/storage/indexeddb.js');
 const {currentPCareerStory}=await import('./src/runtime/p-career-state.js');
 const storage=createIndexedDBStorage({factory:indexedDB,namespace:'test',testId:'preview-no-events'});
 const {payload:{world},token}=await storage.read(slot);
 await storage.close();
 const record=currentPCareerStory(world);
 const receipts=world.numeric.receipts.filter(e=>e.pTeacherState).map(e=>e.id);
 return {record,token,receipts};
}""", slot)
            start = state()
            assert start["record"]["storyId"] == story.get_attribute("data-p-career")
            if slot == 1:
                nav("next")
                expect(page.locator('[aria-label="頁碼"]')).to_contain_text("2／")
                second = state()
                assert second["record"]["page"] == 1
                assert second["record"]["bindings"] == start["record"]["bindings"]
                assert second["receipts"] == start["receipts"]
                expect(page.locator(".story-actor--art-ready canvas").first).to_be_visible()
                page.reload()
                act("continue")
                expect(page.locator('[aria-label="頁碼"]')).to_contain_text("2／")
                assert state() == second
                nav("previous")
                expect(page.locator('[aria-label="頁碼"]')).to_contain_text("1／")
                assert state()["record"]["bindings"] == start["record"]["bindings"]
            else:
                nav("finish")
                expect(page.locator('[data-action="p-career-replay"]')).to_be_visible()
                after = state()
                assert after["record"]["completed"] and after["record"]["settlement"]
                assert len(after["receipts"]) == len(start["receipts"]) + 1
                act("p-career-replay")
                for _ in range(80):
                    if page.locator('[data-story-action="next"]').count() == 0:
                        break
                    nav("next")
                nav("finish")
                expect(page.locator('[data-story-state="ended"]')).to_be_visible()
                assert state() == after
                act("p-career-close-replay")
                act("notebook")
                act("notebook-tab:events")
                act("notebook-event-kind:p-event")
                expect(page.locator(".notebook-history-items")).to_contain_text(after["record"]["storyId"])
                assert state() == after
            print(f'{width}×{height}: formal career {start["record"]["storyId"]}, save {"page/roster and reload" if slot==1 else "idempotent finish, replay and read-only history"}', flush=True)
        assert not errors, errors
        context.close()
    browser.close()
