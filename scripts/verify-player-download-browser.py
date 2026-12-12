"""Local Chromium acceptance for the real Pages-layout player resource gate."""
import json
import os
import time
import tempfile
from pathlib import Path
from urllib.parse import urlsplit, unquote

from playwright.sync_api import sync_playwright, expect

URL = os.environ['PLAYER_URL']
assert urlsplit(URL).hostname in ('localhost', '127.0.0.1', '::1')
evidence = {}
with sync_playwright() as p, tempfile.TemporaryDirectory(prefix='player-profile-', dir=os.environ.get('PLAYER_PROFILE_ROOT')) as profile:
    context = p.chromium.launch_persistent_context(profile, executable_path=os.environ.get('CHROMIUM_BIN'),
        viewport={'width': 1366, 'height': 768}, args=['--no-sandbox', '--disable-dev-shm-usage'])
    version = context.browser.version if context.browser else ''

    page = context.new_page()
    errors, network = [], []
    context.on('response', lambda r: network.append((r.status, unquote(urlsplit(r.url).path), r.from_service_worker)))
    page.on('pageerror', lambda err: errors.append(str(err)))
    page.goto(URL, wait_until='domcontentloaded')
    expect(page.locator('.player-download')).to_be_visible(timeout=45000)
    assert not page.locator('html').get_attribute('data-release-id')
    expect(page.locator('[data-description]')).to_contain_text('本次需補')
    before = time.monotonic()
    page.get_by_role('button', name='確認下載').click()
    expect(page.locator('[data-progress]')).to_be_visible(timeout=60000)
    page.wait_for_function("document.querySelector('[data-progress]').value > 0", timeout=60000)
    page.get_by_role('button', name='暫停').click()
    expect(page.locator('[data-status]')).to_contain_text('已暫停', timeout=60000)
    partial = page.evaluate("""async () => {
       const store = await caches.open('teacher-hell-player-files-v1');
       return (await store.keys()).filter(k => k.url.includes('/sha256/')).length;
    }""")
    assert partial > 0
    page.close()
    page = context.new_page()
    page.on('pageerror', lambda err: errors.append(str(err)))
    page.goto(URL, wait_until='domcontentloaded')
    page.get_by_role('button', name='繼續下載').click(timeout=60000)
    page.wait_for_function("document.documentElement.dataset.releaseId || document.querySelector('[data-start]')?.hidden === false", timeout=160000)
    assert page.locator('html').get_attribute('data-release-id'), page.locator('[data-status]').text_content()
    expect(page.get_by_role('button', name='導師生涯指南', exact=True)).to_be_visible(timeout=70000)
    info = page.evaluate("""async () => {
       const store = await caches.open('teacher-hell-player-files-v1');
       const root = new URL('../', document.baseURI);
       const active = await (await store.match(new URL('.player-cache/active',root))).json();
       const paths = Object.keys(active.paths);
       const byPath = new Map(active.manifest.files.map(f => [f.path, f]));
       return {releaseId: active.manifest.releaseId, count:paths.length,
               bytes:paths.reduce((sum,path) => sum+byPath.get(path).size, 0),
               desktop: paths.filter(p=>p.includes('/backgrounds/desktop/')).length,
               mobile: paths.filter(p=>p.includes('/backgrounds/mobile/')).length};
    }""")
    assert info['desktop'] == 108 and info['mobile'] == 0
    assert not errors, errors
    assert not [entry for entry in network if entry[0] >= 400 and not entry[1].endswith('/favicon.ico')], network[-25:]
    assert any(sw and '/preview/web/game.' in req for status,req,sw in network if status == 200)
    assert not [req for status,req,sw in network if '/backgrounds/mobile/' in req]
    evidence.update(info, pausedFiles=partial, durationSeconds=round(time.monotonic()-before, 2),
                    browser=version, runtimeFromCache=True, errors=errors)
    page.reload(wait_until='domcontentloaded')
    expect(page.get_by_role('button', name='導師生涯指南', exact=True)).to_be_visible(timeout=45000)
    assert not page.locator('.player-download').count()
    evidence['sameVersionReload'] = True
    page.get_by_role('button', name='選擇存檔', exact=True).click()
    expect(page.locator('.ui4-slot-card--empty')).to_have_count(3, timeout=45000)
    assert not errors, errors
    evidence['workerReadThreeSlots'] = True
    context.close()
Path(os.environ.get('PLAYER_EVIDENCE', '/tmp/player-download-evidence.json')).write_text(json.dumps(evidence, indent=2))
print(json.dumps(evidence, indent=2))
