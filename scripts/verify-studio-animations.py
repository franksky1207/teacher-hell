"""Pass the /studio/ URL, optionally followed by --all for every version."""
import sys
import shutil
from playwright.sync_api import sync_playwright

url = sys.argv[1]
with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=shutil.which('chromium'))
    for width, height in [(1280, 800), (390, 844)]:
        errors = []
        page = browser.new_page(viewport=dict(width=width, height=height),
                                is_mobile=width < 500, has_touch=width < 500)
        page.on('pageerror', lambda exc: errors.append(str(exc)))
        legacy = []
        page.on('request', lambda r: legacy.append(r.url) if '/animation-preview/' in r.url else None)
        page.route('**/animation-preview/**', lambda r: r.abort())
        page.goto(url + ('#animations/B17/2' if width < 500 else ''))
        tab = page.locator('#studio-tab-animations')
        tab.wait_for()
        if width > 500:
            assert not page.locator('.film-player iframe').count()
            page.click('#studio-tab-avg')
            tab.click()
        page.wait_for_selector('[data-code=B17]')
        player = page.locator('.film-player iframe').element_handle().content_frame()
        player.wait_for_function('ready')
        assert player.url == 'about:srcdoc'
        assert not page.get_by_text('獨立觀看', exact=False).count()
        assert player.evaluate('program.length >= 46 && program.reduce((n,x)=>n+x.versions.length,0) >= 104')
        if width < 500:
            assert page.url.endswith('/B17/2'), page.url
        assert page.evaluate('document.body.scrollWidth <= innerWidth')
        assert page.is_hidden('.music-dock')
        print(width, page.inner_text('.film-tools small'), flush=True)
        assert not page.locator('.film-tools select').count() and not player.locator('optgroup').count()
        page.fill('.film-tools input', 'B17')
        assert page.locator('.film-list button').count() == 1
        page.click('[data-code=B17]')
        player.wait_for_function('ready')
        player.select_option('#variant', index=1)
        player.wait_for_function('ready')
        assert page.url.endswith('/B17/2')
        player.select_option('#scene', value='A05')
        player.wait_for_function('ready')
        assert page.url.endswith('/A05/1') and page.text_content('.film-info ol')
        for button in (['#tall', '#wide'] if width > 500 else ['#wide', '#tall']):
            player.click(button)
            player.wait_for_function('ready')
            player.click('#again')
            player.wait_for_function('time > 0.1 && frame')
            player.click('#play')
            assert player.evaluate('!frame')
            player.evaluate("range.value=2; range.dispatchEvent(new Event('input'))")
            assert player.evaluate('time===2')
            player.click('#play')
            player.wait_for_function('time>2')
            player.click('#skip')
            assert player.evaluate('time===duration && !frame')
        if '--all' in sys.argv:
            count = 0
            for i, n in enumerate(player.evaluate('program.map(e=>e.versions.length)')):
                player.select_option('#scene', index=i)
                for j in range(n):
                    if j:
                        player.select_option('#variant', index=j)
                    player.wait_for_function('ready')
                    key = player.evaluate("menu.value+'/'+(choices.selectedIndex+1)")
                    assert page.url.endswith('/'+key), key
                    assert player.evaluate('versionData===program[menu.selectedIndex].versions[choices.selectedIndex]')
                    count += 1
            print(width, count, 'versions OK', flush=True)
        tab.focus()
        page.keyboard.press('ArrowLeft')
        for name in ['avg', 'special', 'music', 'art']:
            page.click('#studio-tab-'+name)
            assert page.is_visible('#studio-panel') and not page.locator('.film-player iframe').count()
        assert not legacy, legacy
        assert not errors, errors
        print(width, 'controls and tabs OK', flush=True)
        page.close()
    browser.close()
