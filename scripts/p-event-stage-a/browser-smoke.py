"""Chromium smoke test against the loopback Stage A overlay; never accepts a public origin."""
import json, sys, urllib.request
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright

url, chromium = sys.argv[1:3]
url = url.rstrip("/")
if urlsplit(url).hostname not in {"localhost", "127.0.0.1", "::1"}:
    raise ValueError("Run against the isolated loopback overlay only")

index=json.load(urllib.request.urlopen(url+'/stories/p-data/index.json'))
p1=next(row for row in index['stories'] if row['category']=='P1')
delta_rows=[(next(row for row in index['stories'] if row['category']==cat),total)
            for cat,total in [('P3','+8'),('P4','0'),('P5','+8')]]
base=url+'/stories/'
with sync_playwright() as p:
    browser=p.chromium.launch(executable_path=chromium,args=['--no-sandbox'])
    for viewport in [{'width':1280,'height':720},{'width':390,'height':844}]:
        page=browser.new_page(viewport=viewport)
        errors=[]
        page.on('pageerror',lambda e: errors.append(str(e)))
        page.goto(f'{url}/preview/?p-test=1')
        def act(id): page.locator(f'[data-action="{id}"]').click(timeout=16000)
        def nav(action): page.locator(f'[data-story-action="{action}"]').click(timeout=16000)
        def selectP(i,slug, reopen=True):
            if reopen:act('avg-settings')
            page.locator('[data-avg-filter=pClass]').select_option('P'+str(i))
            act(f'avg-select-story:test:p{i}:{slug}')
            act('avg-start')
        def art(attr,expected):
            page.locator(f'.story-actor--art-ready canvas[{attr}="{expected}"]').wait_for()
        def background(file):
            page.locator('[data-p-avg][data-scene-asset=ready]').wait_for()
            form='mobile' if viewport['width']<650 else 'desktop'
            actual=page.locator('[data-p-avg]').evaluate(f'(e)=>e.style.getPropertyValue("--scene-preview-{form}")')
            assert '/'+form+'/'+file in actual,actual
        act('dev-center');act('avg-preview');act('avg-settings');act('avg-kind:P')
        page.locator('[data-avg-filter=pGroup] option').nth(8).wait_for(state='attached')
        assert page.locator('[data-avg-filter=pGroup] option').count()==9
        assert page.locator('[data-avg-filter=pTopic] option').count()==26
        assert page.locator('[data-avg-filter=pTopic] option').nth(1).text_content()=='居家日常（14 篇）'
        selectP(1,'single',False)
        background('home-kitchen-shared.webp')
        nav('finish')
        assert page.locator('[data-story-state="ended"]').count()==1
        act('p-avg-replay')
        assert page.locator('[data-story-state="finishing"]').count()==1
        selectP(2,'trip')
        background('travel-railway-station-shared.webp')
        art('data-story-adult','adult-young-female-01')
        art('data-story-adult','adult-male-01')
        nav('next');nav('next')
        assert page.locator('.story-phone').is_visible()
        assert page.locator('canvas[data-story-adult]').count()==0
        nav('previous')
        art('data-story-adult','adult-young-female-01')
        nav('next');nav('next')
        background('outside-night-market-night.webp')
        assert page.locator('[data-p-day-offset="3"]').count()==1
        nav('next');assert page.locator('.story-chat').is_visible()
        nav('next');assert page.locator('.story-document').is_visible()
        nav('next');assert page.locator('.story-speaker--floating').inner_text()=='老師（獨白）'
        nav('finish');assert page.locator('[data-story-action=select]').count()==0
        selectP(3,'festival');background('home-living-room-day.webp');nav('next');background('home-living-room-night.webp')
        selectP(4,'grade2');background('school-classroom-day.webp');art('data-story-portrait','student-001')
        nav('next');nav('next');assert page.locator('canvas[data-story-portrait]').count()==0
        selectP(5,'christmas');background('school-auditorium-christmas.webp');nav('finish')
        for kind,id,count in [('T','T1-001',8),('G','G0001',4)]:
            act('avg-settings');act('avg-kind:'+kind)
            query=page.locator('[data-avg-search]');query.fill(id)
            act('avg-select-story:'+id);act('avg-start')
            while page.locator('[data-story-action=next]').count():nav('next')
            assert page.locator('[data-story-action=select]').count()==4
            page.locator('[data-story-action=select]').first.click()
            nav('confirm')
            assert page.locator('[data-avg-result] option').count()==count
            assert page.locator('[data-p-avg]').count()==0
        assert not errors,errors
        print(viewport,'official 8/25 taxonomy; P1 to P5, original T/G choices/results, pinned real background orientations and adult/student canvases passed',flush=True)
        page.close()
    page=browser.new_page()
    page.goto(f'{url}/preview/?dev=1')
    for item in ['dev-center','avg-preview','avg-settings','avg-kind:P']: page.locator(f'[data-action="{item}"]').click()
    page.locator('[data-p-avg-picker] [role="alert"]').wait_for()
    assert page.locator('[data-action="avg-select-story:test:p1:single"]').count()==0
    print('without explicit local opt-in, synthetic catalog refused',flush=True)
    browser.close()
with sync_playwright() as p:
    browser=p.chromium.launch(executable_path=chromium,args=['--no-sandbox'])
    for width,height in [(1440,900),(390,844)]:
        page=browser.new_page(viewport={'width':width,'height':height})
        errors=[]
        page.on('pageerror',lambda e:errors.append(str(e)))
        page.goto(base+'?p-test=1')
        page.locator('#story-title').wait_for(state='visible')
        assert page.locator('#story-count').inner_text()=='2400 篇'
        assert page.locator('#options-content .option-block').count()==4
        assert page.locator('#results-content .result-block').count() in [4,8]
        page.locator('#reader-mode-p').click()
        if width<850:
            page.locator('#mobile-list').click()
        page.locator('#p-category').select_option('P1')
        assert page.locator('#p-group option').count()==9
        assert sum(len(group['topics']) for cat in index['groups'] if cat['category']=='P1' for group in cat['groups'])==25
        page.locator('#p-group').select_option(p1['groupId'])
        page.locator('#p-topic').select_option(p1['topicId'])
        page.locator('#p-search').fill(p1['id'])
        page.locator('#p-story-list button[data-story-id="'+p1['id']+'"]').click()
        page.locator('#p-story-prose').wait_for(state='visible')
        assert page.locator('#p-story-subtitle').inner_text().startswith(p1['id'])
        assert page.locator('#p-teacher-delta').is_hidden()
        assert page.locator('#structured-preview').is_hidden()
        if width<850:
            page.locator('#mobile-list').click()
        page.locator('#p-clear').click()
        if len(index['stories'])>1:
            next_row=index['stories'][index['stories'].index(p1)+1]
            page.locator('#p-next').click()
            page.locator('#p-story-prose').wait_for(state='visible')
            assert page.locator('#p-story-subtitle').inner_text().startswith(next_row['id'])
            page.locator('#p-previous').click()
            page.locator('#p-story-prose').wait_for(state='visible')
            assert page.locator('#p-story-subtitle').inner_text().startswith(p1['id'])
        for row,total in delta_rows:
            page.goto(base+'?p-test=1#'+row['id'])
            page.locator('#p-teacher-delta summary').click()
            assert page.locator('#p-story-subtitle').inner_text().startswith(row['id'])
            expected=json.load(urllib.request.urlopen(base+'p-data/'+row['file']))['teacherDelta']
            def signed(n): return f'+{n}' if n>0 else str(n)
            keys=['精神','熱忱','情緒','掌控']
            assert page.locator('#p-delta-values dt').all_inner_texts()==keys+['合計（僅展示）']
            assert page.locator('#p-delta-values dd').all_inner_texts()==[signed(expected[key]) for key in keys]+[total]
            assert page.locator('#structured-preview').is_hidden()
        page.locator('#reader-mode-tg').click()
        page.locator('#story-title').wait_for(state='visible')
        assert not errors, errors
        page.close()
    page=browser.new_page()
    page.goto(base)
    page.locator('#story-title').wait_for(state='visible')
    assert page.locator('#reader-mode-p').is_hidden()
    browser.close()
print('Reader Chromium: desktop/mobile P filters, prose, adjacent stories, P3/P4/P5 state deltas and totals, deep link, T/G retention, and synthetic opt-in passed.')

# Exercise the production-shaped upper ID through both real browser surfaces.
# Intercept the isolated loopback fixture only; never create a formal story file or evidence.
from hashlib import sha256

encode=lambda obj: json.dumps(obj,ensure_ascii=False,separators=(',',':')).encode('utf-8')
marker='【僅供合成測試】P4 上界，非正式故事'
boundary={'kind':'teacher-hell-p-story','version':1,'id':'P4-111','category':'P4',
          'classification':{'groupId':'grade-3','topicId':'formal-gsat-day3'},'title':marker,
          'trigger':{'poolRef':'formal-gsat-day3','grades':[3],'slots':['morning']},
          'teacherDelta':{'精神':2,'熱忱':-1,'情緒':-1,'掌控':0},
          'pages':[{'text':marker,'background':'school-classroom','light':'day'}]}
body=encode(boundary)
digest=sha256(body).hexdigest()
file='story/P4-111.'+digest+'.json'
row={'id':boundary['id'],'category':'P4',**boundary['classification'],'title':marker,'sha256':digest,'file':file}
test_index={k:v for k,v in index.items() if k!='releaseId'}
test_index.update(mode='production',stories=[row])
test_index['releaseId']=sha256(encode(test_index)).hexdigest()
def fixture_response(data):
    return lambda route: route.fulfill(status=200,body=data,content_type='application/json')

with sync_playwright() as p:
    browser=p.chromium.launch(executable_path=chromium,args=['--no-sandbox'])
    for width,height in [(1280,720),(390,844)]:
        context=browser.new_context(viewport={'width':width,'height':height})
        for relative,data in [('index.json',encode(test_index)),(file,body)]:
            context.route(base+'p-data/'+relative,fixture_response(data))
        page=context.new_page()
        errors=[]
        page.on('pageerror',lambda e:errors.append(str(e)))
        page.goto(url+'/preview/?dev=1')
        for name in ['dev-center','avg-preview','avg-settings','avg-kind:P']:
            page.locator(f'[data-action="{name}"]').click(timeout=16000)
        page.locator('[data-avg-filter=pClass]').select_option('P4')
        page.locator('[data-action="avg-select-story:P4-111"]').click()
        page.locator('[data-action="avg-start"]').click()
        page.locator('[data-p-avg]').get_by_text(marker,exact=True).wait_for()
        assert page.locator('[data-p-teacher-delta]').inner_text().endswith('合計 0')
        page.goto(base+'#P4-111')
        page.locator('#p-story-prose').get_by_text(marker,exact=True).wait_for()
        assert page.locator('#p-story-subtitle').inner_text()=='P4-111'
        page.locator('#p-teacher-delta summary').click()
        assert page.locator('#p-delta-values dd').all_inner_texts()==['+2','-1','-1','0','0']
        assert not errors,errors
        print(f'{width}px: isolated P4-111 boundary reached both actual consumers; no story file created.',flush=True)
        context.close()
    browser.close()
