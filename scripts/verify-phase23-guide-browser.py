"""Exercise the public guide with fresh Chromium contexts; no long career run.

Set GUIDE_URL to the local /teacher-hell/preview/ candidate, CHROMIUM_BIN to
Chromium. GUIDE_HOME_ONLY=1 permits a read-only check at the official URL.
"""
import json
import os
from pathlib import Path
from urllib.parse import urlsplit

from playwright.sync_api import expect, sync_playwright

URL = os.environ.get('GUIDE_URL','http://127.0.0.1:4173/')
HOME_ONLY = os.environ.get('GUIDE_HOME_ONLY') == '1'
LIVE = URL == 'https://franksky1207.github.io/teacher-hell/preview/'
assert urlsplit(URL).hostname in ('localhost','127.0.0.1','::1') or (LIVE and HOME_ONLY)
titles = ['生涯與難度','時間與校園生活','教師專業能力','教師身心狀態','學生與班級經營','家長與親師互動','學業與成績','高三升學與畢業','故事與選擇','生活與自我照顧','生涯危機與結局','操作工具與存檔']
markers = {0:'20、10、1 年',3:'手動用一張卡回復 6 點',6:'班級總表',7:'繼續升學與結局',9:'長假和特殊日程',10:'之前完成的學期保留',11:'這個瀏覽器'}
profiles = [(1366,768,None),(844,650,None),(1024,768,'iPad'),(390,844,'iPhone'),(320,568,'iPhone')]
results = []


def entry(page, menu, narrow):
    if menu:
        page.locator('[data-action=menu]').click()
    page.get_by_role('button',name='導師生涯指南',exact=True).click()
    dialog = page.locator('.phase20-guide-dialog')
    expect(dialog).to_be_visible()
    expect(dialog.locator('#career-guide-heading')).to_have_text(titles[0])
    nav = dialog.locator('.career-guide__toc')
    toggle = dialog.locator('[data-career-guide-toggle]')
    article = dialog.locator('.career-guide__article')
    for i, title in enumerate(titles):
        if narrow:
            expect(nav).to_be_hidden()
            toggle.click()
            expect(toggle).to_have_attribute('aria-expanded','true')
            expect(nav).to_be_visible()
            if i == 0:
                toggle.click()
                expect(nav).to_be_hidden()
                toggle.click()
        else:
            expect(nav).to_be_visible()
        pick = nav.locator('[data-action="career-guide-chapter:'+str(i)+'"]')
        pick.focus()
        page.keyboard.press('Enter')
        expect(dialog.locator('#career-guide-heading')).to_have_text(title)
        expect(article).to_be_focused()
        expect(nav.locator('[aria-current=page]')).to_have_count(1)
        expect(nav.locator('[aria-current=page]')).to_have_attribute('data-action','career-guide-chapter:'+str(i))
        body = dialog.locator('.career-guide__body')
        if i in markers:
            expect(body).to_contain_text(markers[i])
        assert body.evaluate('el=>el.scrollWidth<=el.clientWidth+1 && !el.querySelector("p > :is(p,ul,ol,dl)")')
        assert article.evaluate('el=>el.scrollWidth<=el.clientWidth+1')
        expect(body.locator('footer button')).to_have_count(2)
    footer = dialog.locator('footer button').first
    footer_target = int(footer.get_attribute('data-action').split(':')[-1])
    footer.click()
    expect(dialog.locator('#career-guide-heading')).to_have_text(titles[footer_target])
    expect(article).to_be_focused()
    close = dialog.locator('[data-action=close]')
    close.focus()
    page.keyboard.press('Enter')
    expect(dialog).to_have_count(0)
    if not menu:
        expect(page.locator('[data-action=help]')).to_be_focused()


def open_game(page):
    def act(a):
        page.locator(f'[data-action="{a}"]').click(timeout=45000)
    act('slots')
    act('new:1')
    page.locator('input[name=teacher-surname]').fill('林')
    page.locator('input[name=teacher-given-name]').fill('之恆')
    for a in ('teacher','subjects','subject:數學','review','create'):
        act(a)
    intro = page.locator('[data-phase21d-narration]')
    expect(intro).to_be_visible(timeout=45000)
    for _ in range(10):
        if not intro.count():
            break
        before = page.locator('.story-page-number').text_content()
        intro.locator(':is([data-story-action="next"],[data-story-action="finish"]):enabled').first.click()
        page.wait_for_function('p=>!document.querySelector("[data-phase21d-narration]")||document.querySelector(".story-page-number")?.textContent!==p',arg=before)
    for _ in range(3):
        if not page.locator('[data-action=opening-next]').count():
            break
        act('opening-next')
    expect(page.locator('[data-action=menu]')).to_be_visible()
    # Finish the initial automatic day draw before measuring that guide actions
    # do not add a transaction or change the game clock.
    page.wait_for_function('!document.querySelector("[data-p-career-auto],.operation-status")', timeout=45000)


with sync_playwright() as p:
    options = {'executable_path':os.environ.get('CHROMIUM_BIN'),'args':['--no-sandbox','--disable-dev-shm-usage']}
    if LIVE and os.environ.get('GUIDE_BROWSER_PROXY'):
        options['proxy'] = {'server':os.environ['GUIDE_BROWSER_PROXY']}
        # Only in the ephemeral smoke environment; public bytes/TLS are
        # independently verified via ordinary HTTPS.
        options['args'].append('--ignore-certificate-errors')
    browser = p.chromium.launch(**options)
    for width,height,device in ([profiles[0],profiles[3]] if HOME_ONLY else profiles):
        args = {'viewport':{'width':width,'height':height}}
        if device:
            args.update(user_agent=f'Mozilla/5.0 ({device}; CPU OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Mobile Safari/604.1',
                        has_touch=True,is_mobile=True)
        ctx = browser.new_context(**args)
        page = ctx.new_page()
        errors, failed = [], []
        page.on('pageerror',lambda e:errors.append(str(e)))
        page.on('response',lambda r:failed.append((r.status,r.url)) if r.status >= 400 and 'favicon' not in r.url else None)
        assert page.goto(URL,wait_until='domcontentloaded',timeout=90000).status == 200
        entry(page,False,width < 761)
        case = {'width':width,'height':height,'device':device,'home':True}
        if not HOME_ONLY:
            open_game(page)
            game = page.locator('main.game')
            before = (game.get_attribute('data-revision'),page.locator('.top').inner_text())
            assert before[0]
            entry(page,True,width < 761)
            after = (game.get_attribute('data-revision'),page.locator('.top').inner_text())
            assert before == after,(before,after)
            page.locator('[data-action=menu]').click()
            expect(page.get_by_role('button',name='繼續遊戲',exact=True)).to_be_visible()
            case.update(inGame=True,unchangedRevision=True)
        assert not errors and not failed,(errors,failed)
        results.append(case)
        print('PASS', browser.version, case,flush=True)
        ctx.close()
    browser.close()
if out := os.environ.get('GUIDE_BROWSER_EVIDENCE'):
    Path(out).write_text(json.dumps(results,ensure_ascii=False,indent=2)+'\n')
