import functools
import json
import os
import statistics
import sys
import tempfile
import threading
import time
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from playwright.sync_api import sync_playwright

sys.path.insert(0, str(Path(__file__).parent))
import short

EXPECTED_HASH = 'b264a0d7b5e334a699f05e6e19deb913331154c0ddcadb67d6894e781b2ae5ef'

class CleanHandler(SimpleHTTPRequestHandler):
    def log_message(self, *a):
        pass
    def do_GET(self):
        if self.path == '/codex.html':
            self.send_response(200)
            self.end_headers()
            return
        return super().do_GET()

LONGTASK_SCRIPT = """
window.__v5LongTasks = [];
if (typeof PerformanceObserver !== 'undefined') {
  try {
    new PerformanceObserver(list => {
      for (const e of list.getEntries()) {
        window.__v5LongTasks.push({ startTime: e.startTime, duration: e.duration });
      }
    }).observe({ entryTypes: ['longtask'] });
  } catch {}
}
"""

def run_once(pw, label, dist_dir, limit=76):
    with tempfile.TemporaryDirectory(prefix=f'cv5c-{label}-') as d, \
         ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(CleanHandler, directory=str(dist_dir))) as srv:
        threading.Thread(target=srv.serve_forever, daemon=True).start()
        url = f'http://127.0.0.1:{srv.server_port}'
        launch_kwargs = {
            'args': ['--no-sandbox', '--enable-precise-memory-info'],
            'service_workers': 'block',
        }
        if os.path.exists('/usr/bin/chromium'):
            launch_kwargs['executable_path'] = '/usr/bin/chromium'
        c = pw.chromium.launch_persistent_context(d, **launch_kwargs)
        p = c.new_page()
        errors = []
        p.on('pageerror', lambda e: errors.append(str(e)))
        p.set_default_timeout(15000)
        p.goto(url + '/codex.html')
        p.evaluate(short.init, '19B-fixed-2')
        p.add_init_script(script=short.tap)
        p.add_init_script(script=LONGTASK_SCRIPT)
        p.goto(url)

        t_start = time.perf_counter()
        for action in ['slots', 'load:1']:
            p.locator(f'[data-action="{action}"]').first.click()

        actions = []
        deadline = time.time() + 15
        while time.time() < deadline:
            a = p.evaluate(short.select)
            if a and not a.get('frame'):
                actions.append([a['action'], a['t']])
                deadline = time.time() + 6
                if len(actions) >= limit:
                    break
            elif a:
                break
            p.wait_for_timeout(15)

        p.wait_for_function('!yy.pending')
        t_end = time.perf_counter()
        p.wait_for_timeout(300)

        res = p.evaluate(short.end)
        longtasks = p.evaluate('window.__v5LongTasks')
        chrome_ver = c.browser.version
        c.close()
        srv.shutdown()

        assert len(errors) == 0, f'Page errors: {errors}'
        assert len(actions) == limit, f'Expected {limit} actions, got {len(actions)}'
        assert all(r['ok'] for r in res['rows']), 'Some worker command failed'
        assert res['hash'] == EXPECTED_HASH, f"Hash mismatch: {res['hash']}"

        rows = res['rows']
        cmd_elapsed = [r['elapsed'] for r in rows]
        by_g = {r['g']: r for r in rows}
        action_gaps = [actions[i][1] - actions[i - 1][1] for i in range(1, len(actions))]

        return {
            'label': label,
            'chrome': chrome_ver,
            'wall_ms': round((t_end - t_start) * 1000.0, 2),
            'action_count': len(actions),
            'cmd_count': len(rows),
            'cmd_sum_ms': round(sum(cmd_elapsed), 2),
            'cmd_p50_ms': round(statistics.median(cmd_elapsed), 2),
            'cmd_max_ms': round(max(cmd_elapsed), 2),
            'action_gap_p50_ms': round(statistics.median(action_gaps), 2),
            'g35_ms': round(by_g[35]['elapsed'], 2) if 35 in by_g else None,
            'g36_ms': round(by_g[36]['elapsed'], 2) if 36 in by_g else None,
            'g37_ms': round(by_g[37]['elapsed'], 2) if 37 in by_g else None,
            'longtask_count': len(longtasks),
            'longtask_max_ms': round(max((lt['duration'] for lt in longtasks), default=0.0), 2),
            'heap_bytes': res['heap'],
            'hash': res['hash'],
        }

def summarize(runs, key):
    vals = [r[key] for r in runs]
    return {
        'n': len(vals),
        'p50': round(statistics.median(vals), 2),
        'min': round(min(vals), 2),
        'max': round(max(vals), 2),
        'values': vals,
    }

if __name__ == '__main__':
    ctrl_dist = Path('/tmp/wt-ctrl-89ad5fe2/dist')
    cand_dist = Path('/home/antigravity/franksky1207/teacher-hell/dist')
    out_path = Path(sys.argv[1]) if len(sys.argv) > 1 else Path('/tmp/cv5c_abba.json')
    pairs = int(sys.argv[2]) if len(sys.argv) > 2 else 10

    ctrl_runs = []
    cand_runs = []
    sequence = []

    with sync_playwright() as pw:
        for i in range(pairs):
            order = ['ctrl', 'cand'] if i % 2 == 0 else ['cand', 'ctrl']
            for role in order:
                dist = ctrl_dist if role == 'ctrl' else cand_dist
                r = run_once(pw, f'{role}-p{i}', dist)
                r['pair'] = i
                r['order'] = ''.join('A' if x == 'ctrl' else 'B' for x in order)
                if role == 'ctrl':
                    ctrl_runs.append(r)
                else:
                    cand_runs.append(r)
                sequence.append(r)
                print(f"pair={i} order={r['order']} role={role} wall={r['wall_ms']}ms cmd_sum={r['cmd_sum_ms']}ms g35={r['g35_ms']}ms g36={r['g36_ms']}ms lt={r['longtask_count']} hash={r['hash'][:10]}", flush=True)

    paired_deltas = [
        round(cand_runs[i]['wall_ms'] - ctrl_runs[i]['wall_ms'], 2)
        for i in range(pairs)
    ]
    g35_deltas = [round(cand_runs[i]['g35_ms'] - ctrl_runs[i]['g35_ms'], 2) for i in range(pairs)]
    g36_deltas = [round(cand_runs[i]['g36_ms'] - ctrl_runs[i]['g36_ms'], 2) for i in range(pairs)]

    report = {
        'pairs': pairs,
        'mode': 'AB/BA interleaved, low-interference (no JS function wrappers)',
        'control_sha': '89ad5fe2a5af1cba668378326d4ae914bb2a35db',
        'candidate_2c_label': 'CAND-A2 only (CAND-A1 reverted)',
        'expected_hash': EXPECTED_HASH,
        'failures': 0,
        'timeouts': 0,
        'summary': {
            'wall_ms': {'ctrl': summarize(ctrl_runs, 'wall_ms'), 'cand': summarize(cand_runs, 'wall_ms'), 'paired_delta_p50_ms': round(statistics.median(paired_deltas), 2)},
            'cmd_sum_ms': {'ctrl': summarize(ctrl_runs, 'cmd_sum_ms'), 'cand': summarize(cand_runs, 'cmd_sum_ms')},
            'cmd_p50_ms': {'ctrl': summarize(ctrl_runs, 'cmd_p50_ms'), 'cand': summarize(cand_runs, 'cmd_p50_ms')},
            'g35_ms': {'ctrl': summarize(ctrl_runs, 'g35_ms'), 'cand': summarize(cand_runs, 'g35_ms'), 'paired_delta_p50_ms': round(statistics.median(g35_deltas), 2)},
            'g36_ms': {'ctrl': summarize(ctrl_runs, 'g36_ms'), 'cand': summarize(cand_runs, 'g36_ms'), 'paired_delta_p50_ms': round(statistics.median(g36_deltas), 2)},
            'g37_ms': {'ctrl': summarize(ctrl_runs, 'g37_ms'), 'cand': summarize(cand_runs, 'g37_ms')},
            'longtask_count': {'ctrl': summarize(ctrl_runs, 'longtask_count'), 'cand': summarize(cand_runs, 'longtask_count')},
            'heap_bytes': {'ctrl': summarize(ctrl_runs, 'heap_bytes'), 'cand': summarize(cand_runs, 'heap_bytes')},
        },
        'runs': sequence,
    }
    out_path.write_text(json.dumps(report, indent=2))
    print('SAVED:', out_path)
