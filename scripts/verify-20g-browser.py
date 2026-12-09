#!/usr/bin/env python3
"""20-G production-build browser smoke over isolated, actually played saves.

Requires Python Playwright and Chromium. This uses ephemeral localhost and browser
contexts; no fixture HTML, existing user saves, deployed sites or three-year replay.
Run from checkout after build:
  python scripts/verify-20g-browser.py --dist dist --browser "$CHROMIUM_BIN" \
      --evidence /path/outside/checkout --revision "$(git rev-parse HEAD)"
Use --matrix full for the extended CSS viewport matrix, or repeat --viewport WxH.
Screenshots are from the actual build; iPhone UA is simulation, not Safari/hardware.
"""
import argparse
from contextlib import contextmanager
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import json
import os
from pathlib import Path
import re
from threading import Thread

from playwright.sync_api import expect, sync_playwright

QUICK = [(1280, 720), (390, 844)]
FULL = [(850, 720), (1024, 600), *QUICK, (393, 852), (430, 932), (1366, 768),
        (1440, 900), (1920, 1080), (2560, 1440), (3440, 1440)]
PHONE_UA = ('Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) '
            'AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1')
TOKEN_PROBE = """async request => new Promise((resolve,reject)=>{
 const worker=new Worker(new URL('./web/progress-worker.js',document.baseURI),{type:'module'});
 const timeout=setTimeout(()=>{worker.terminate();reject(new Error('Saved-slot summary did not respond'));},15000);
 worker.onmessage=e=>{clearTimeout(timeout);worker.terminate();resolve(e.data)};
 worker.onerror=e=>{clearTimeout(timeout);worker.terminate();reject(new Error(e.message))};
 worker.postMessage({slot:1,...request});
})"""


def viewport(text):
    try:
        w, h = (int(n) for n in text.lower().split('x'))
        if min(w, h) < 200:
            raise ValueError
        return w, h
    except ValueError as err:
        raise argparse.ArgumentTypeError('expected viewport WxH (CSS pixels)') from err


class QuietHandler(SimpleHTTPRequestHandler):
    def log_message(self, *_args):
        pass


@contextmanager
def served(directory):
    server = ThreadingHTTPServer(('127.0.0.1', 0), partial(QuietHandler, directory=directory))
    thread = Thread(target=server.serve_forever, daemon=True)
    thread.start()
    try:
        yield f'http://127.0.0.1:{server.server_port}/'
    finally:
        server.shutdown()
        server.server_close()


def exercise(browser, url, size, evidence, timeout_ms):
    width, height = size
    phone = width <= 430
    options = {'viewport': {'width': width, 'height': height}, 'is_mobile': phone,
               'has_touch': phone, 'accept_downloads': True}
    if phone:
        options['user_agent'] = PHONE_UA
    steps, page_errors = [], []
    screens = []
    capture = size in QUICK

    def mark(name):
        steps.append(name)

    ctx = browser.new_context(**options)
    try:
        page = ctx.new_page()
        page.set_default_timeout(timeout_ms)
        page.on('pageerror', lambda err: page_errors.append(str(err)))

        def act(name):
            page.locator(f'[data-action="{name}"]').click()

        def no_overflow(surface):
            metrics = page.evaluate("""() => ({
              cssWidth: innerWidth, docWidth: document.documentElement.scrollWidth,
              cssHeight: innerHeight, docHeight: document.documentElement.scrollHeight
            })""")
            assert metrics['docWidth'] <= metrics['cssWidth'] + 1, (surface, metrics)
            if surface == 'daily':
                assert metrics['docHeight'] <= metrics['cssHeight'] + 1, (surface, metrics)

        def screenshot(name):
            if not capture:
                return
            target = evidence / f'{width}x{height}-{name}.png'
            page.screenshot(path=target, animations='disabled')
            screens.append(target.name)

        def close_dialog(dialog):
            if dialog.is_visible():
                dialog.get_by_role('button', name='關閉', exact=True).click()
            expect(dialog).to_have_count(0)

        def read_save():
            saved = page.evaluate(TOKEN_PROBE, {'summary': True})
            assert saved['ok'] and saved['token'] and saved['summary'], saved
            return saved

        page.goto(url)
        expect(page.get_by_role('heading', name='今天也要當導師', exact=True)).to_be_visible()
        no_overflow('home')
        screenshot('home')
        guide_title = '導師生涯指南'
        act('help')
        guide = page.get_by_role('dialog', name=guide_title)
        expect(guide).to_be_visible()
        toc = guide.get_by_role('navigation', name='十二章目錄', include_hidden=True)
        expect(toc.locator('[data-action^="career-guide-chapter:"]')).to_have_count(12)
        if phone:
            guide.locator('[data-career-guide-toggle]').click()
        toc.locator('[data-action="career-guide-chapter:6"]').click()
        expect(guide.locator('.career-guide__article')).to_contain_text('學業與成績')
        if phone:
            expect(guide.locator('[data-career-guide-toggle]')).to_have_attribute('aria-expanded', 'false')
        no_overflow('guide')
        screenshot('guide')
        close_dialog(guide)
        mark('home_preopening_guide_12_chapters')

        act('slots')
        screenshot('slots')
        act('new:1')
        page.get_by_role('textbox', name='教師姓氏').fill('林')
        page.get_by_role('textbox', name='教師名字').fill('明哲')
        act('teacher')
        act('subjects')
        act('subject:數學')
        act('review')
        act('create')
        expect(page.locator('[data-action=opening-next]')).to_be_visible()
        screenshot('opening')
        act('opening-next')
        act('opening-next')
        page.wait_for_function("()=>!document.querySelector('.operation-status,[data-p-career-auto]')")
        expect(page.locator('main.game > .game-nav')).to_be_visible()
        expect(page.locator('main.game .state-meter')).to_have_count(4)
        no_overflow('daily')
        screenshot('daily')
        opening = read_save()
        saved_date = opening['summary']['date']
        mark('actual_new_career_and_saved_daily_view')

        act('notebook')
        notebook = page.get_by_role('dialog', name='筆記本')
        expect(notebook.get_by_role('tab')).to_have_count(5)
        expect(notebook.locator('[data-notebook-topic=teacher]')).to_be_visible()
        screenshot('teacher')
        act('notebook-tab:people')
        expect(notebook.locator('.phase20-roster')).to_be_visible()
        act('notebook-roster-mode:cards')
        expect(notebook.locator('.roster-list--cards')).to_be_visible()
        if width >= 2560:
            page.wait_for_function(
                "()=>[...document.querySelectorAll('.roster-list--cards canvas[data-phase20-lazy-portrait]')]"
                ".some(c=>c.width>240 && c.height>240)")
            mark('high_resolution_roster_portrait_rendered')
        def check_names(selector):
            assert notebook.locator(selector).evaluate_all(
            '''buttons => buttons.length > 0 && new Set(buttons.map(button => button.querySelector('.roster-card-seat').textContent)).has('1號') && buttons.every(button => {
                const seat = button.querySelector('.roster-card-seat').getBoundingClientRect();
                const name = button.querySelector('.roster-card-name');
                const bounds = name.getBoundingClientRect(), outer = button.getBoundingClientRect();
                return /^[1-9][0-9]*號$/.test(button.querySelector('.roster-card-seat').textContent) &&
                       seat.bottom <= bounds.top && bounds.left >= outer.left &&
                       bounds.right <= outer.right && name.scrollWidth <= name.clientWidth + 1 &&
                       getComputedStyle(name).whiteSpace === 'nowrap';
            })''')
        check_names('.roster-list--cards .roster-card-person')
        screenshot('class')
        act('notebook-roster-mode:list')
        assert notebook.locator('.roster-list--list .seat-person-inline').evaluate_all(
            '''rows => {
                const cells = Object.fromEntries(rows.map(row => [
                    row.querySelector('.seat-number-inline').textContent, row.querySelector('.seat-name-inline')
                ]));
                if (!cells['1號'] || !cells['10號']) return false;
                const names = Object.values(cells).map(node => node.getBoundingClientRect().left);
                return Math.max(...names) - Math.min(...names) <= 1;
            }''')
        screenshot('class-list')
        mark('text_roster_seat_columns_aligned_without_zero_padding')
        act('notebook-roster-mode:cards')
        notebook.locator('.roster-heat summary').click()
        check_names('.roster-heat__cells .roster-card-person')
        notebook.locator('.roster-heat summary').click()
        mark('roster_and_heatmap_unpadded_seat_with_full_name')
        act('notebook-tab:academics')
        expect(notebook.locator('[data-notebook-topic=academics]')).to_be_visible()
        screenshot('academics')
        act('notebook-academic-mode:individual')
        assert notebook.locator('.notebook-academic-list .roster-card-person').evaluate_all(
            '''buttons => buttons.length > 0 && buttons.every(button => {
                const outer = button.getBoundingClientRect();
                const seat = button.querySelector('.roster-card-seat'), name = button.querySelector('.roster-card-name');
                const textBounds = node => {
                    const range = document.createRange();
                    range.selectNodeContents(node);
                    return [...range.getClientRects()];
                };
                const seatBox = seat.getBoundingClientRect(), nameBox = name.getBoundingClientRect();
                return /^[1-9][0-9]*號$/.test(seat.textContent) &&
                    (seatBox.bottom <= nameBox.top || seatBox.right <= nameBox.left) &&
                    [seat, name].every(node => textBounds(node).every(box =>
                        box.left >= outer.left && box.right <= outer.right &&
                        box.top >= outer.top && box.bottom <= outer.bottom));
            })''')
        act('notebook-academic-mode:class')
        mark('academic_roster_unpadded_seat_with_full_name')
        act('notebook-tab:events')
        expect(notebook.locator('.phase20-log')).to_be_visible()
        act('notebook-log-mode:calendar')
        expect(notebook.locator('.phase20-log__calendar')).to_be_visible()
        screenshot('journal')
        act('notebook-tab:career')
        expect(notebook.locator('.phase20-career__terms button')).to_have_count(6)
        assert notebook.locator('.phase20-career__terms button').evaluate_all(
            '''buttons => buttons.every((button, index) => {
                const lines = [...button.querySelectorAll('.ui-label-parts > span')], box = button.getBoundingClientRect();
                if (lines.length !== 2 || lines[1].textContent !== (index === 0 ? '進行中' : '未開始')) return false;
                const [title, state] = lines.map(line=>line.getBoundingClientRect());
                const sameLine = state.top < title.bottom && title.top < state.bottom;
                if (sameLine && state.left < title.right - 1) return false;
                if (!sameLine && state.top < title.bottom - 1) return false;
                if (innerWidth === 390 && !sameLine) return false;
                return lines.every(line => {
                    const rect = line.getBoundingClientRect();
                    return rect.left >= box.left - 1 && rect.right <= box.right + 1 &&
                        rect.top >= box.top && rect.bottom <= box.bottom + 1 &&
                        getComputedStyle(line).whiteSpace === 'nowrap';
                });
            })''')
        assert notebook.locator('.phase20-career__terms button').first.evaluate(
            '''button => {
                const previous = button.style.width;
                button.style.width = '98px';
                try {
                    const [title, state] = [...button.querySelectorAll('.ui-label-parts > span')]
                        .map(span => span.getBoundingClientRect());
                    return state.top >= title.bottom - 1 &&
                        title.right <= button.getBoundingClientRect().right &&
                        state.right <= button.getBoundingClientRect().right;
                } finally { button.style.width = previous; }
            }''')
        mark('semester_text_stays_inline_when_it_fits_and_wraps_as_whole_parts')
        screenshot('career')
        no_overflow('notebook')
        close_dialog(notebook)
        act('notebook')
        expect(notebook.locator('[data-notebook-topic=career]')).to_be_visible()
        close_dialog(notebook)
        assert read_save()['token'] == opening['token'], 'notebook mutated save'
        mark('notebook_five_topics_remembered_and_read_only')

        act('calendar')
        cal = page.get_by_role('dialog', name='月曆')
        expect(cal.locator(f'[data-calendar-date="{saved_date}"]')).to_have_attribute('aria-current', 'date')
        cal.locator('[data-calendar-step="1"]').click()
        cal.locator('[data-calendar-select=semester]').select_option('4')
        cal.locator('[data-calendar-today]').click()
        expect(cal.locator(f'[data-calendar-date="{saved_date}"]')).to_have_attribute('aria-pressed', 'true')
        no_overflow('calendar')
        screenshot('calendar')
        close_dialog(cal)
        assert read_save()['token'] == opening['token'], 'calendar mutated save'
        mark('calendar_browse_semester_and_return_today_read_only')

        act('menu')
        menu = page.get_by_role('dialog', name=re.compile(r'^(暫停選單|選單)$'))
        expect(menu.locator('.phase20-menu__actions button')).to_have_count(6)
        expect(menu).to_contain_text('最近成功保存')
        screenshot('menu')
        if size == QUICK[0]:
            with page.expect_download() as pending:
                act('export:1')
            payload = json.loads(Path(pending.value.path()).read_text(encoding='utf-8'))
            assert payload['world']['position']['date'] == saved_date
            mark('official_menu_export')
        act('settings')
        settings = page.locator('.phase20-settings-dialog')
        expect(settings).to_be_visible()
        settings.locator('[data-avg-text-size]').select_option('large')
        expect(page.locator('html')).to_have_attribute('data-avg-text-size', 'large')
        screenshot('settings')
        close_dialog(settings)
        close_dialog(menu)
        if phone:
            page.set_viewport_size({'width': height, 'height': width})
            expect(page.locator('.phase20-rotate-notice')).to_be_visible()
            expect(page.locator('#app')).not_to_be_visible()
            page.set_viewport_size({'width': width, 'height': height})
            expect(page.locator('.phase20-rotate-notice')).not_to_be_visible()
            expect(page.locator('#app')).to_be_visible()
            mark('phone_landscape_inert_and_resume')
        page.reload()
        expect(page.locator('html')).to_have_attribute('data-avg-text-size', 'large')
        act('continue')
        page.wait_for_function("()=>!document.querySelector('.operation-status,[data-p-career-auto]')")
        expect(page.locator('main.game .game-nav')).to_be_visible()
        assert read_save()['token'] == opening['token'], 'settings, rotation or reload mutated save'
        mark('saved_menu_preferences_reload_with_no_world_write')
        act('notebook')
        expect(notebook.locator('[data-notebook-topic=teacher]')).to_be_visible()
        close_dialog(notebook)
        mark('notebook_reset_on_reload')
        assert not page_errors, page_errors
        return {'width': width, 'height': height, 'simulatedPhone': phone, 'status': 'passed',
                'steps': steps, 'screenshots': screens, 'pageErrors': page_errors}
    except Exception as err:
        failure = evidence / f'{width}x{height}-failure.png'
        try:
            page.screenshot(path=failure, timeout=5000)
            screens.append(failure.name)
        except Exception:
            pass
        return {'width': width, 'height': height, 'simulatedPhone': phone, 'status': 'failed',
                'steps': steps, 'screenshots': screens, 'pageErrors': page_errors,
                'error': f'{type(err).__name__}: {err}'}
    finally:
        ctx.close()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--dist', type=Path, required=True)
    parser.add_argument('--evidence', type=Path, required=True)
    parser.add_argument('--browser', default=os.environ.get('CHROMIUM_BIN'))
    parser.add_argument('--revision', required=True)
    parser.add_argument('--matrix', choices=['quick', 'full'], default='quick')
    parser.add_argument('--viewport', type=viewport, action='append')
    parser.add_argument('--timeout-ms', type=int, default=30000)
    args = parser.parse_args()
    if not (args.dist / 'web' / 'game.js').is_file():
        parser.error('--dist must contain the built web/game.js')
    args.evidence.mkdir(parents=True, exist_ok=True)
    expect.set_options(timeout=args.timeout_ms)
    rows = []
    with served(args.dist.resolve()) as url, sync_playwright() as playwright:
        browser = playwright.chromium.launch(
            executable_path=args.browser, args=['--no-sandbox', '--disable-dev-shm-usage'])
        version = browser.version
        try:
            for size in args.viewport or (FULL if args.matrix == 'full' else QUICK):
                row = exercise(browser, url, size, args.evidence, args.timeout_ms)
                rows.append(row)
                print(json.dumps(row, ensure_ascii=False), flush=True)
        finally:
            browser.close()
    record = {'revision': args.revision, 'engine': 'Chromium', 'version': version,
              'isolated': True, 'results': rows}
    (args.evidence / 'results.json').write_text(
        json.dumps(record, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
    return int(any(row['status'] != 'passed' for row in rows))


if __name__ == '__main__':
    raise SystemExit(main())
