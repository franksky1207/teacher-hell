"""Read-only Playwright exercise of both existing isolated V1 preview entrances.

Invoke against v1-loopback with the formal P6 catalog. Optionally select one
published QA week to generate a per-batch proof; no part opens a career save.
"""
import argparse
import hashlib
import json
import re
from pathlib import Path
from urllib.parse import urlparse
from urllib.request import urlopen

from playwright.sync_api import expect, sync_playwright


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("loopback_root")
    parser.add_argument("chromium")
    parser.add_argument("evidence", type=Path)
    parser.add_argument("--week", type=int, choices=range(1, 5))
    args = parser.parse_args()
    base = args.loopback_root.rstrip("/")
    url = urlparse(base)
    if url.scheme != "http" or url.hostname not in {"127.0.0.1", "localhost", "::1"}:
        raise ValueError("Browser acceptance must target an HTTP loopback candidate")
    episode_page, read_page = base + "/preview/", base + "/stories/"
    data = read_page + "p-data/"

    def fetch(target):
        with urlopen(target, timeout=25) as response:
            return response.read()

    index_bytes = fetch(data + "index.json")
    index_sha = hashlib.sha256(index_bytes).hexdigest()
    p_index = json.loads(index_bytes)
    assert p_index["mode"] == "production"
    counts = {kind: sum(row["category"] == kind for row in p_index["stories"]) for kind in ("P1", "P2", "P3", "P4", "P5", "P6")}
    assert list(counts.values())[:5] == [243, 63, 87, 111, 102]
    assert len(json.loads(fetch(read_page + "data/index.json"))["stories"]) == 2400
    rows = {row["id"]: row for row in p_index["stories"] if row["category"] == "P6"}
    first, end = ((args.week - 1) * 3 + 1, args.week * 3 + 1) if args.week else (1, 13)
    ids = [f"P6-{i:03d}" for i in range(first, end)]
    if not args.week:
        assert sorted(rows) == ids
    stories = {}
    for id in ids:
        row = rows[id]
        assert re.fullmatch(r"story/P6-\d{3}\.[a-f0-9]{64}\.json", row["file"])
        payload = fetch(data + row["file"])
        assert hashlib.sha256(payload).hexdigest() == row["sha256"]
        story = stories[id] = json.loads(payload)
        assert story["id"] == id and story["title"] == row["title"]
        assert "teacherDelta" not in story

    report = {"kind": "p6-isolated-browser", "releaseId": p_index["releaseId"],
              "sourceCommit": p_index["sourceCommit"], "catalogCounts": counts, "results": [], "legacySpotChecks": []}
    with sync_playwright() as p:
        browser = p.chromium.launch(executable_path=args.chromium, args=["--no-sandbox", "--mute-audio"])
        report["chromium"] = browser.version
        for width, height, orientation in [(1280, 800, "desktop"), (390, 844, "mobile")]:
            context = browser.new_context(viewport={"width": width, "height": height}, has_touch=orientation == "mobile")
            context.add_init_script("""window.p6QaWrites=[];
                for (const method of ['put','add','clear','delete']) {
                  const original=IDBObjectStore.prototype[method];
                  IDBObjectStore.prototype[method]=function(...args){
                    window.p6QaWrites.push([method,this.name]);
                    return original.apply(this,args);
                  };
                }""")
            avg, reader = context.new_page(), context.new_page()
            errors = []
            for page in (avg, reader):
                page.set_default_timeout(20000)
                page.on("pageerror", lambda error: errors.append(str(error)))
                page.on("dialog", lambda dialog: (errors.append(dialog.message), dialog.dismiss()))
            def layout(page, selector):
                assert page.locator(selector).evaluate(
                    """node => {
                      const r=node.getBoundingClientRect();
                      return r.width>0 && r.left>=-1 && r.right<=innerWidth+1 &&
                        document.documentElement.scrollWidth<=innerWidth+1;
                    }""")

            def same_response(page, suffix, click, expected_sha):
                with page.expect_response(lambda res: res.url == data + suffix) as response:
                    click()
                downloaded = response.value
                assert downloaded.ok
                assert hashlib.sha256(downloaded.body()).hexdigest() == expected_sha

            avg.goto(episode_page + ("&" if "?" in episode_page else "?") + "dev=1")
            with avg.expect_response(lambda res: res.url.endswith("/web/assets/music/school.ogg")) as audio:
                avg.locator('[data-action="dev-center"]').click()
            assert audio.value.ok
            for action in ["avg-preview", "avg-settings"]:
                avg.locator(f'[data-action="{action}"]').click()
            same_response(avg, "index.json", lambda: avg.locator('[data-action="avg-kind:P"]').click(), index_sha)
            same_response(reader, "index.json", lambda: reader.goto(read_page), index_sha)
            reader.locator("#reader-mode-p").click()

            for i, id in enumerate(ids):
                row, source = rows[id], stories[id]
                week = row["topicId"]
                if i:
                    avg.locator('[data-action="avg-settings"]').click()
                avg.locator('[data-avg-search]').fill("")
                avg.locator('[data-avg-filter="pClass"]').select_option("P6")
                avg.locator('[data-avg-filter="pGroup"]').select_option("after-graduation")
                avg.locator('[data-avg-filter="pTopic"]').select_option(week)
                expect(avg.locator('[data-action^="avg-select-story:P6-"]')).to_have_count(3)
                avg.locator('[data-avg-search]').fill(id if i % 2 == 0 else source["title"])
                expect(avg.locator('[data-action^="avg-select-story:P6-"]')).to_have_count(1)
                same_response(avg, row["file"], lambda: avg.locator(f'[data-action="avg-select-story:{id}"]').click(), row["sha256"])
                avg.locator('[data-action="avg-start"]').click()
                expect(avg.locator(".ui2-preview-caption")).to_contain_text(id + "｜" + source["title"])
                expect(avg.locator("[data-p-teacher-delta]")).to_have_count(0)
                observed = []
                cast, expressions, poses = [], {}, {}
                scene = light = None
                for n, item in enumerate(source["pages"], 1):
                    cast = [role for role in cast if role not in item.get("exit", [])] + item.get("enter", [])
                    expressions.update(item.get("expression", {}))
                    poses.update(item.get("pose", {}))
                    expect(avg.locator('[aria-label="頁碼"]')).to_have_text(f'{n}／{len(source["pages"])}')
                    format = {"monologue": "narration"}.get(item.get("presentation"), item.get("presentation"))
                    format = format or ("dialogue" if item.get("speaker") else "narration")
                    expect(avg.locator(".story-view")).to_have_attribute("data-story-format", format)
                    role = item.get("speaker")
                    speaker = ("老師（獨白）" if item.get("presentation") == "monologue"
                               else "老師" if role == "teacher"
                               else source["participants"][role]["label"] if role else "旁白")
                    if format in {"phone", "chat", "email"}:
                        expect(avg.locator(".story-reader .story-speaker")).to_have_text(speaker)
                        if format == "chat":
                            expect(avg.locator(".story-chat-person").last).to_have_text(speaker)
                    elif speaker == "旁白":
                        expect(avg.locator(".story-speaker--floating")).to_have_count(0)
                    else:
                        expect(avg.locator(".story-speaker--floating")).to_have_text(speaker)
                    location = {"chat": ".story-chat-bubble", "phone": ".story-phone-content", "email": ".story-document-content"}.get(format, ".story-text")
                    assert avg.locator(location).last.text_content() == item["text"]
                    expect(avg.locator("[data-story-action=select]")).to_have_count(0)
                    layout(avg, ".story-reader")
                    expect(avg.locator('[data-p-avg][data-scene-asset="ready"]')).to_be_visible()
                    asset = avg.locator("[data-p-avg]").evaluate(
                        f'node => node.style.getPropertyValue("--scene-preview-{orientation}")')
                    if "background" in item:
                        scene, light = item["background"], None
                    if "light" in item:
                        light = item["light"]
                    variant = asset.split("/")[-1].split(".webp")[0]+".webp"
                    assert f"/{orientation}/" in asset and scene is not None
                    assert variant in {f"{scene}-{light}.webp", f"{scene}-shared.webp"}, (id, n, variant, scene, light)
                    assert len(cast) <= 2
                    expect(avg.locator(".story-actor")).to_have_count(len(cast))
                    for role in cast:
                        actor = source["participants"][role]
                        art = actor["art"]
                        node = avg.locator(".story-actor").filter(has=avg.get_by_text(actor["label"], exact=True))
                        expect(node).to_have_class(re.compile(r"\bstory-actor--art-ready\b"))
                        expect(node).to_have_attribute("data-expression", expressions.get(role, "calm"))
                        if art["kind"] == "student":
                            portrait = node.locator("canvas[data-story-portrait]")
                            expect(portrait).to_have_attribute("data-story-portrait", art["id"])
                            expect(portrait).to_have_attribute("data-story-wear", "casual")
                            expect(portrait).to_have_attribute("data-story-cell", art["cell"])
                        else:
                            adult = node.locator("canvas[data-story-adult]")
                            expect(adult).to_have_attribute("data-story-adult", art["id"])
                            if role in poses:
                                expect(adult).to_have_attribute("data-adult-pose", poses[role])
                    observed.append({"page": n, "format":format, "speaker":speaker, "roles":cast, "background":variant})
                    if n < len(source["pages"]):
                        avg.locator('[data-story-action="next"]').click()
                avg.locator('[data-story-action="finish"]').click()
                expect(avg.locator('[data-story-state="ended"]')).to_be_visible()
                avg.locator('[data-action="p-avg-replay"]').click()
                expect(avg.locator('[aria-label="頁碼"]')).to_have_text(f'1／{len(source["pages"])}')

                if orientation == "mobile" and not reader.locator("#p-search").is_visible():
                    reader.locator("#mobile-list").click()
                reader.locator("#p-search").fill("")
                reader.locator("#p-category").select_option("P6")
                reader.locator("#p-group").select_option("after-graduation")
                reader.locator("#p-topic").select_option(week)
                expect(reader.locator('#p-story-list [data-story-id]')).to_have_count(3)
                reader.locator("#p-search").fill(id if i % 2 == 0 else source["title"])
                expect(reader.locator('#p-story-list [data-story-id]')).to_have_count(1)
                same_response(reader, row["file"], lambda: reader.locator(f'#p-story-list [data-story-id="{id}"]').click(), row["sha256"])
                expect(reader.locator("#p-story-title")).to_have_text(source["title"])
                assert reader.locator("#p-story-prose > p").evaluate_all("nodes=>nodes.map(node=>node.lastChild.textContent)") == [page["text"] for page in source["pages"]]
                expect(reader.locator("#p-teacher-delta")).to_be_hidden()
                layout(reader, "#p-story-content")
                if orientation == "mobile":
                    reader.locator("#mobile-list").click()
                reader.locator("#p-search").fill("")
                if orientation == "mobile":
                    reader.locator("#mobile-list").click()
                assert reader.locator("#p-next").is_enabled() == (not id.endswith(("003","006","009","012")))
                assert reader.locator("#p-previous").is_enabled() == (not id.endswith(("001","004","007","010")))
                for page in (avg, reader):
                    assert page.evaluate("window.p6QaWrites") == []
                assert not errors, errors
                report["results"].append({"id":id,"sha256":row["sha256"],"width":width,"height":height,
                                          "orientation":orientation,"pages":observed,"avgFinishReplay":True,
                                          "readerFullText":True,"readerNeighbors":True,"musicResponse":audio.value.status,"idbWrites":0})
                print(f'PASS {id} {width}x{height}: {len(observed)} AVG pages, finish/replay and full reader (same SHA)', flush=True)
            last = ids[-1]
            with reader.expect_response(lambda res: res.url == data + rows[last]["file"]) as response:
                reader.reload()
            assert hashlib.sha256(response.value.body()).hexdigest() == rows[last]["sha256"]
            expect(reader.locator("#p-story-subtitle")).to_contain_text(last)
            assert reader.evaluate("window.p6QaWrites") == []
            assert not errors, errors
            if not args.week:
                # Exercise both legacy source routes with the actual six-category P index loaded.
                avg.locator('[data-action="avg-settings"]').click()
                avg.locator('[data-avg-search]').fill("")
                avg.locator('[data-avg-filter="pClass"]').select_option("P5")
                avg.locator('[data-avg-search]').fill("P5-102")
                avg.locator('[data-action="avg-select-story:P5-102"]').click()
                avg.locator('[data-action="avg-start"]').click()
                expect(avg.locator(".ui2-preview-caption")).to_contain_text("P5-102")
                expect(avg.locator("[data-p-teacher-delta]")).to_be_visible()
                reader.goto(read_page + "#P5-102")
                expect(reader.locator("#p-story-subtitle")).to_contain_text("P5-102")
                expect(reader.locator("#p-teacher-delta")).to_be_visible()
                for category, legacy_id, outcome_count in [("T", "T1-001", 8), ("G", "G0001", 4)]:
                    avg.locator('[data-action="avg-settings"]').click()
                    avg.locator(f'[data-action="avg-kind:{category}"]').click()
                    avg.locator('[data-avg-search]').fill(legacy_id)
                    avg.locator(f'[data-action="avg-select-story:{legacy_id}"]').click()
                    avg.locator('[data-action="avg-start"]').click()
                    for _ in range(120):
                        next_page = avg.locator('[data-story-action="next"]')
                        if next_page.count() == 0:
                            break
                        next_page.click()
                    expect(avg.locator('[data-story-action="select"]')).to_have_count(4)
                    avg.locator('[data-story-action="select"]').first.click()
                    avg.locator('[data-story-action="confirm"]').click()
                    expect(avg.locator("[data-avg-result] option")).to_have_count(outcome_count)
                    reader.goto(read_page + "?spot=" + legacy_id + "#" + legacy_id)
                    expect(reader.locator("#story-subtitle")).to_contain_text(legacy_id)
                    expect(reader.locator("#options-content .option-block")).to_have_count(4)
                    expect(reader.locator("#story-count")).to_contain_text("2400")
                assert not errors, errors
                assert avg.evaluate("window.p6QaWrites") == [] and reader.evaluate("window.p6QaWrites") == []
                report["legacySpotChecks"].append({"width":width,"height":height,"avgAndReader":["P5-102","T1-001","G0001"]})
            context.close()
        browser.close()
    args.evidence.parent.mkdir(exist_ok=True, parents=True)
    args.evidence.write_text(json.dumps(report, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")


if __name__ == "__main__":
    main()
