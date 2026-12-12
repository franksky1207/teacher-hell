"""Check C01–C20 at both sizes against a studio URL."""
import sys
import shutil
from playwright.sync_api import sync_playwright

with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=shutil.which('chromium'))
    for width, height in [(1280, 800), (390, 844)]:
        page = browser.new_page(viewport=dict(width=width, height=height),
                                is_mobile=width < height, has_touch=width < height)
        errors = []
        page.on('pageerror', lambda exc: errors.append(str(exc)))
        host = page
        host.goto(sys.argv[1]+'#animations/C01/1')
        host.wait_for_selector('[data-code=C01]')
        page = host.locator('.film-player iframe').element_handle().content_frame()
        page.wait_for_function('ready')
        assert page.input_value('#scene') == 'C01'
        assert not page.locator('optgroup').count()
        assert page.evaluate('moments.reduce((s,m)=>s+m[1],0)') == 85.5
        total = 0
        for i in range(1, 21):
            page.select_option('#scene', value=f'C{i:02}')
            versions = page.locator('#variant option').count()
            assert versions == (3 if i <= 5 else 1)
            for j in range(versions):
                if j:
                    page.select_option('#variant', index=j)
                page.wait_for_function('ready')
                assert page.evaluate('shots.every(s=>s.image.naturalWidth && s.people.every(p=>p.image.naturalWidth))')
                assert page.evaluate('shots[0].students') == [i, i+20]
                if page.evaluate('muted'):
                    page.click('#sound')
                page.click('#again')
                page.wait_for_function('time>0 && !audio.paused && audio.currentTime>0')
                page.click('#play')
                assert page.evaluate('!frame && audio.paused')
                page.evaluate("""()=>{
                  for(const f of [0,.17,.34,.5,.65,.81,.96]){
                    range.value=duration*f;
                    range.dispatchEvent(new Event('input'));
                  }
                }""")
                page.click('#skip')
                assert page.evaluate('time===duration && !frame && audio.paused')
                total += 1
        assert not errors, errors
        print(width, total, 'versions OK', flush=True)
        host.close()
    browser.close()
