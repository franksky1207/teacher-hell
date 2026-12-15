import functools
import json
import os
import sys
import threading
import time
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from playwright.sync_api import sync_playwright

PROFILE_DIR = '/tmp/v5-05-3yr-profile'
DIST_DIR = Path('/home/antigravity/franksky1207/teacher-hell/dist')
OUT_PATH = Path(sys.argv[1]) if len(sys.argv) > 1 else Path('/tmp/cv5_01a_chrome.json')

class CleanHandler(SimpleHTTPRequestHandler):
    def log_message(self, *a):
        pass

def main():
    assert os.path.isdir(PROFILE_DIR), f'Missing profile {PROFILE_DIR}'
    with ThreadingHTTPServer(('127.0.0.1', 41739), functools.partial(CleanHandler, directory=str(DIST_DIR))) as srv:
        threading.Thread(target=srv.serve_forever, daemon=True).start()
        url = 'http://127.0.0.1:41739/teacher-hell/'
        # Wait: dist/ is served at root, check if / or /teacher-hell/
        with sync_playwright() as pw:
            launch_kwargs = {
                'args': ['--no-sandbox', '--enable-precise-memory-info'],
                'service_workers': 'block',
            }
            if os.path.exists('/usr/bin/chromium'):
                launch_kwargs['executable_path'] = '/usr/bin/chromium'
            c = pw.chromium.launch_persistent_context(PROFILE_DIR, **launch_kwargs)
            p = c.new_page()
            errors = []
            p.on('pageerror', lambda e: errors.append(str(e)))
            p.set_default_timeout(120000)
            p.add_init_script("""
window.__v501aPerf = [];
window.phase26gPerf = (name, start, meta) => {
  window.__v501aPerf.push({ name, dur: +(performance.now() - start).toFixed(2), meta: meta ?? null });
};
""")
            t0 = time.perf_counter()
            p.goto('http://127.0.0.1:41739/')
            p.locator('[data-action="slots"]').wait_for(state='visible')
            t_cold = (time.perf_counter() - t0) * 1000.0

            t1_start = time.perf_counter()
            p.locator('[data-action="slots"]').first.click()
            p.locator('[data-action="load:1"]').wait_for(state='visible')
            t1_ms = (time.perf_counter() - t1_start) * 1000.0

            t3_start = time.perf_counter()
            p.locator('[data-action="load:1"]').first.click()
            p.locator('.phase20-completion [data-action="notebook"]:not([disabled])').wait_for(state='visible', timeout=120000)
            t3_ms = (time.perf_counter() - t3_start) * 1000.0

            heap = p.evaluate('performance.memory?.usedJSHeapSize ?? null')
            perf_events = p.evaluate('window.__v501aPerf')
            chrome_ver = c.browser.version
            c.close()
        srv.shutdown()

    res = {
        'chrome': chrome_ver,
        'errors': errors,
        'cold_start_ms': round(t_cold, 2),
        't1_slots_menu_ms': round(t1_ms, 2),
        't3_readonly_open_ms': round(t3_ms, 2),
        'heap_bytes': heap,
        'main_perf_events': perf_events,
    }
    OUT_PATH.write_text(json.dumps(res, indent=2))
    print(json.dumps(res, indent=2))

if __name__ == '__main__':
    main()
