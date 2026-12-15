"""Bounded Chromium smoke against the isolated V1 preview, not the public site."""
from sys import argv
from playwright.sync_api import sync_playwright, expect

base, chromium, phase = argv[1:]
with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=chromium,args=['--no-sandbox','--disable-dev-shm-usage'])
    for width,height in [(1280,720),(390,844)]:
        phone=width<500
        context=browser.new_context(viewport={'width':width,'height':height},is_mobile=phone,has_touch=phone)
        page=context.new_page()
        errors=[]
        page.on('pageerror',lambda e: errors.append(str(e)))
        page.set_default_timeout(12000)
        def a(name):
            return page.locator(f'[data-action="{name}"]')
        def click(s):
            page.locator(s).click()
        def choose(s,v):
            page.locator(s).select_option(v)
        def story(id):
            page.locator('[data-avg-search]').fill(id)
            a('avg-select-story:'+id).click()
            expect(a('avg-start')).to_be_enabled()
            a('avg-start').click()
            expect(page.locator('.story-view')).to_be_visible()
        def tab(name):
            click('[data-studio-tab='+name+']')
        def stage_geometry():
            return page.locator('#studio-stage .game--story').evaluate('e=>[e.clientWidth,e.clientHeight]')
        def page_number():
            return page.locator('.story-page-number').text_content()
        if phase in {'new','final'}:
            page.goto(base+'/studio/')
            expect(page.locator(".studio-tabs [role=tab]")).to_have_count(5)
            expect(page.locator('[data-full-sheet-expression=calm]')).to_be_enabled()
            click('[data-full-sheet-expression=happy]')
            click('[data-full-sheet-next=outfit]')
            expect(page.locator('[data-full-sheet-expression=happy]')).to_be_enabled()
            choose('[data-art-preview-category]','silhouettes')
            expect(page.locator('[data-npc-pose]').first).to_be_enabled()
            page.locator('[data-npc-pose]').nth(1).click()
            choose('[data-art-preview-category]','backgrounds')
            if phone: click('[data-bg-toggle]')
            click('[data-bg-group=home]')
            page.locator('[data-bg-scene]').first.click()
            expect(page.locator('[data-bg-image]')).to_be_visible()
            choose_dir=page.locator('[data-bg-direction=mobile]')
            choose_dir.click()
            expect(page.locator('[data-bg-image]')).to_be_visible()
            assert '/mobile/' in page.locator('[data-bg-image]').get_attribute('src')
            # Approved occlusion control: verify it is preserved and works.
            expect(page.locator('[data-bg-cast-choice]')).to_have_count(1)
            expect(page.locator('[data-bg-cast-choice]')).to_have_value('none')
            expect(page.locator('[data-bg-cast]')).to_be_hidden()
            choose('[data-bg-cast-choice]','one')
            expect(page.locator('[data-bg-cast]')).to_be_visible()
            expect(page.locator('.background-test-person')).to_have_count(1)
            choose('[data-bg-cast-choice]','two')
            expect(page.locator('.background-test-person')).to_have_count(2)
            choose('[data-bg-cast-choice]','none')
            expect(page.locator('[data-bg-cast]')).to_be_hidden()
            tab('avg')
            expect(page.locator('#studio-drawer')).to_be_visible()
            expect(page.locator('.avg-picker__count')).to_contain_text('648')
            choose('[data-avg-filter=term]','T1')
            story('T1-001')
            assert page.locator('#studio-stage').evaluate('e=>!e.inert')
            assert abs(stage_geometry()[0]-width)<=1 and stage_geometry()[1]>height*.8
            click('[data-story-action=next]')
            after=page_number()
            stage_before=stage_geometry()
            click('#studio-open')
            scroll=page.locator('.studio-drawer__body').evaluate('e=>{e.scrollTop=82;return e.scrollTop}')
            assert scroll>0
            assert page.locator('#studio-stage').evaluate('e=>e.inert')
            assert page.locator('#studio-stage .story-view').evaluate("(e)=>{e.querySelector('[data-story-action=next]')?.dispatchEvent(new MouseEvent('click',{bubbles:true}));return !!e.closest('[inert]')}")
            assert page_number()==after
            if phone:
                page.locator('[data-avg-search]').focus()
                assert page.locator('[data-avg-search]').evaluate("e=>parseFloat(getComputedStyle(e).fontSize)>=16")
                page.evaluate("""()=>{const v=visualViewport;Object.defineProperty(v,'height',{value:470,configurable:true});v.dispatchEvent(new Event('resize'));}""")
                assert page.locator('#studio-drawer').bounding_box()['height']<470
                assert stage_geometry()==stage_before
                page.evaluate("()=>{delete visualViewport.height;visualViewport.dispatchEvent(new Event('resize'));}")
            a('avg-close').click()
            assert page_number()==after and stage_geometry()==stage_before
            click('#studio-open')
            expect(page.locator('[data-avg-search]')).to_have_value('T1-001')
            expect(page.locator('[data-avg-filter=term]')).to_have_value('T1')
            assert page.locator('.studio-drawer__body').evaluate('e=>e.scrollTop')==scroll
            a('avg-kind:G').click()
            expect(page.locator('.avg-picker__count')).to_contain_text('1,752'.replace(',',''))
            page.locator('[data-avg-search]').fill('G0904')
            a('avg-select-story:G0904').click()
            choose('[data-avg-g-season]','winter')
            a('avg-start').click()
            first=page.locator('.story-view')
            expect(first).to_be_visible()
            for _ in range(40):
                if first.get_attribute('data-story-state')=='choosing': break
                click('[data-story-action=next]')
            expect(first).to_have_attribute('data-story-state','choosing')
            expect(page.locator('[data-story-action=select]')).to_have_count(4)
            page.locator('[data-story-action=select]').nth(1).click()
            click('[data-story-action=confirm]')
            expect(page.locator('[data-avg-result]')).to_have_value('R2')
            click('#studio-open')
            expect(page.locator('[data-avg-g-season]')).to_have_value('winter')
            page.locator('[data-avg-search]').fill('G0001')
            a('avg-select-story:G0001').click()
            expect(a('avg-start')).to_be_enabled()
            expect(page.locator('[data-avg-g-season]')).to_have_value('winter')
            a('avg-kind:P').click()
            expect(page.locator('[data-avg-filter=pClass]')).to_be_visible()
            story('P1-001')
            expect(page.locator('[data-p-avg]')).to_be_visible()
            click('[data-story-action=next]')
            a('p-avg-replay').click()
            assert page_number().startswith('1／')
            click('#studio-open')
            choose('[data-avg-mode]','free')
            expect(page.locator('#studio-drawer')).to_be_visible()
            choose('[data-free-group]','school')
            choose('[data-free-place]','school-classroom')
            assert page.locator('[data-free-variant] option').count()>0
            if page.locator('[data-free-variant] option').count()>1:
                choose('[data-free-variant]',page.locator('[data-free-variant] option').nth(1).get_attribute('value'))
            choose('[data-ui2-left-expression]','1')
            choose('[data-free-music]','conflict')
            choose('[data-free-narration]','pages')
            expect(page.locator('.scene-preview__load')).not_to_contain_text('找不到')
            a('avg-close').click()
            assert page_number()=='1／3'
            click('[data-story-action=next]')
            assert page_number()=='2／3'
            tab('special')
            for key in ['phone','chat','notice','email','news','semester','annual','failure','career','warning']:
                a('ui4-case:'+key).click()
                expect(page.locator('[data-ui4-case='+key+']')).to_be_visible()
            tab('music')
            packs=page.locator('[data-action^=music-preview-track]')
            expect(packs).to_have_count(7)
            for value in packs.evaluate_all("nodes=>nodes.map(e=>e.dataset.action.split(':').at(-1))"):
                assert page.request.head(base+'/preview/web/assets/music/'+value+'.ogg').ok
            with page.expect_response(lambda r: r.ok and '.ogg' in r.url):
                packs.nth(2).click()
            expect(packs.nth(2)).to_have_class('music-preview__active')
            page.goto(base+'/stories/')
            expect(page.locator('#story-count')).to_contain_text('2400')
            if phone: click('#mobile-list')
            page.locator('#search').fill('T1-001')
            page.locator('#story-list button').first.click()
            expect(page.locator('#story-title')).to_contain_text('拜託，不要一開始就選我')
            assert len(page.locator('#reader').inner_text())>150
            click('#reader-mode-p')
            if phone: click('#mobile-list')
            page.locator('#p-search').fill('P1-001')
            page.locator('#p-story-list button').first.click()
            expect(page.locator('#p-story-title')).to_be_visible()
            assert len(page.locator('#reader').inner_text())>150
        if phase in {'entry','retired','final'}:
            page.goto(base+'/preview/?dev=1&p-test=1')
            expect(page.locator('h1')).to_have_text('今天也要當導師')
            expect(a('dev-center')).to_have_count(1 if phase=='entry' else 0)
            before=page.evaluate("async()=>[await indexedDB.databases(),Object.keys(localStorage),Object.keys(sessionStorage)]")
            a('settings').click()
            title=page.get_by_role('heading',name='遊戲設定')
            title.click(click_count=2)
            expect(page.locator('.studio-entry')).to_be_hidden()
            title.click()
            password=page.get_by_label('工具入口密碼')
            expect(password).to_be_visible()
            password.fill('wrong')
            page.get_by_role('button',name='解鎖').click()
            expect(page.locator('.studio-entry [role=status]')).to_have_text('密碼不正確，遊戲不受影響。')
            password.fill('franksky')
            page.get_by_role('button',name='解鎖').click()
            for label,route in [('演出工作室','studio'),('故事資料館','stories')]:
                with page.expect_popup() as popup:
                    page.get_by_role('link',name=label).click()
                other=popup.value
                other.wait_for_url(base+'/'+route+'/')
                assert other.evaluate('window.opener===null')
                other.close()
            a('close').click()
            a('settings').click()
            expect(page.get_by_role('link',name='演出工作室')).to_be_visible()
            assert page.evaluate("async()=>[await indexedDB.databases(),Object.keys(localStorage),Object.keys(sessionStorage)]")==before
            other=context.new_page()
            other.goto(base+'/preview/')
            other.locator('[data-action=settings]').click()
            expect(other.get_by_role('link',name='演出工作室')).to_have_count(0)
            other.close()
            page.reload()
            a('settings').click()
            expect(page.get_by_role('link',name='演出工作室')).to_have_count(0)
            a('close').click()
            a('slots').click()
            expect(page.locator('h1')).to_have_text('選擇存檔')
        assert not errors,errors
        print(f'PASS {phase}: Chromium {width}×{height}',flush=True)
        context.close()
    browser.close()
