"""Verify the loopback studio build, without deploying.
Run npm run build and npm run preview, then STUDIO_URL=... CHROMIUM_BIN=... python this file.
Set BROWSER_ENGINE=webkit to use Playwright WebKit instead.
"""
import os
from playwright.sync_api import sync_playwright,expect
with sync_playwright() as p:
 engine=os.environ.get('BROWSER_ENGINE','chromium')
 if engine=='webkit': b=p.webkit.launch()
 else: b=p.chromium.launch(executable_path=os.environ.get('CHROMIUM_BIN'),headless=True,args=['--no-sandbox','--disable-dev-shm-usage'])
 print(f'{engine} {b.version}',flush=True)
 for width,height,mobile in [(1366,768,False),(1024,768,True),(393,852,True),(320,568,True)]:
  ctx=b.new_context(viewport={'width':width,'height':height},has_touch=mobile,is_mobile=mobile,reduced_motion='reduce' if width==393 else 'no-preference')
  pg=ctx.new_page()
  errors=[]
  writes=[]
  pg.on('request',lambda req:writes.append(req.url) if req.method not in ('GET','HEAD') else None)
  pg.on('pageerror',lambda err:errors.append(str(err)))
  pg.goto(os.environ.get('STUDIO_URL','http://127.0.0.1:4173/studio/'),wait_until='domcontentloaded')
  expect(pg.locator('.studio-art .art-preview')).to_be_visible(timeout=30000)
  pg.locator('[data-studio-tab=avg]').click()
  pg.locator('[data-action="avg-kind:system"]').click()
  search=pg.locator('[data-avg-search]')
  def find(key):
   assert search.is_visible()
   search.fill('system/'+key)
   pg.locator('[data-action="avg-select-story:system/'+key+'"]').click()
   pg.locator('[data-action="avg-start"]').click()
   expect(pg.locator('[data-system-preview="system/'+key+'"]')).to_be_visible()
  def reopen():
   pg.locator('#studio-open').click()
  find('opening')
  surface=pg.locator('[data-system-preview]')
  direction='mobile' if width<=650 or height>width else 'desktop'
  def scene(name):
   expect(surface).to_have_attribute('data-scene-asset','ready')
   assert '/'+direction+'/'+name in surface.evaluate("(el,dir)=>el.style.getPropertyValue('--scene-preview-'+dir)",direction)
  for idx in range(5):
   scene('school-gate-day.webp')
   if idx==2:
    expect(pg.get_by_text('接下來的三年，你將擔任這 40 名學生的導師。',exact=True)).to_be_visible()
   if idx<4: pg.locator('[data-story-action=next]').click()
  for key,name in [('zero-tg-day','home-living-room-night.webp'),('zero-p4-gsat-day1','home-living-room-day.webp')]:
   reopen();find(key)
   scene(name)
   expect(pg.locator('[data-system-zero-line] .story-text')).to_have_count(1)
  reopen();find('zero-p1-holiday')
  scene('home-living-room-day.webp')
  pg.locator('[data-system-field=page]').select_option('299')
  expect(pg.locator('[data-system-field=page]')).to_have_value('299')
  expect(pg.locator('[data-system-zero-line] .story-text')).to_have_count(1)
  pg.locator('[data-system-field=context]').select_option(index=2)
  scene('home-living-room-night.webp')
  expect(pg.locator('[data-system-field=page]')).to_have_value('299')
  panels=[
   ('daily-context','當日正式校曆時段'),('vacation-progress','按當日正式時段'),
   ('student-procedures','目前沒有符合條件的待辦事項'),('festival-recap','春節六日回顧'),
   ('graduation-live','不顯示代表學生'),('aftercare','尚無可展示的正式善後週摘要'),
   ('senior-results','尚無已公布的個人成績'),('completion','三年完成・唯讀'),
  ]
  for key,copy in panels:
   reopen();find(key)
   expect(surface).to_contain_text(copy)
   if key=='graduation-live': scene('school-auditorium-shared.webp')
   if key=='aftercare': scene('school-teachers-office-day.webp')
   if key=='completion':
    pg.locator('[data-action="notebook-career-mode:album"]').click()
    expect(surface).to_contain_text('畢業紀念冊')
    pg.locator('[data-action="notebook-career-mode:rating"]').click()
    expect(surface).to_contain_text('87.95')
   if key=='senior-results':
    context=pg.locator('[data-system-field=context]')
    context.select_option(index=context.locator('option').count()-1)
    expect(pg.locator('[data-system-field=milestone]')).to_be_visible()
    pg.locator('[data-system-field=milestone]').select_option(label='2029-08-13｜分發確認')
    expect(surface).to_contain_text('分發確認')
   assert not surface.locator('[data-action^=summer-advance],[data-action=ending-seal]').count()
  reopen();find('rescue-reminder')
  pg.locator('[data-action=rescue-select]').click()
  pg.locator('[data-action="rescue-use:精神"]').click()
  expect(pg.locator('[data-rescue-use-copy]')).to_be_visible()
  assert pg.locator('[data-action=rescue-card-ack]').bounding_box()['height']>=44
  pg.locator('[data-action=rescue-card-ack]').click()
  expect(pg.get_by_text('演出結束。這次試演未寫入遊戲。')).to_be_visible()
  reopen();find('rescue-luck-10')
  pg.locator('[data-system-field=success]').select_option('false')
  while pg.locator('[data-action=rescue-next]').count():
   pg.locator('[data-action=rescue-next]').click()
  pg.locator('[data-action=rescue-reveal]').click()
  expect(pg.get_by_text('今日沒有獲得救命卡')).to_be_visible()
  reopen();find('ending-students')
  pg.locator('[data-system-field=count]').select_option('43')
  expect(pg.locator('[data-story-portrait]')).to_have_count(2)
  expect(pg.locator('[data-story-portrait]').first).to_have_attribute('data-expression','happy')
  expect(pg.locator('[data-story-portrait]').first).to_have_attribute('data-story-wear','uniform-summer')
  expect(pg.locator('[data-system-preview]')).to_have_attribute('data-scene-asset','ready')
  pg.locator('[data-story-action=next]').focus()
  pg.keyboard.press('Enter')
  expect(pg.get_by_role('heading',name='第 2 組｜一般教室・白天')).to_be_visible()
  pg.locator('[data-story-action=previous]').click()
  expect(pg.get_by_role('heading',name='第 1 組｜校門口・白天')).to_be_visible()
  if width==393:
   reopen();find('ending-full')
   pg.locator('[data-system-field=count]').select_option('43')
   titles=[]
   for idx in range(40):
    titles.append(surface.locator('.system-preview__body h2').inner_text())
    if idx==27:
     expect(surface.locator('[data-story-portrait]')).to_have_count(1)
    if idx<39: pg.locator('[data-story-action=next]').click()
   assert titles[-5:]==['2029 年 7 月','2029 年 8 月','學生最終去向','最後的旁白','三年總評'],titles[-5:]
   expect(surface.locator('.phase20-rating')).to_contain_text('87.95')
   assert not surface.locator('[data-action=ending-seal]').count()
   pg.locator('[data-story-action=finish]').click()
   expect(surface).to_contain_text('這次試演未寫入遊戲')
  reopen();find('rating-easy')
  expect(pg.locator('.phase20-rating')).to_contain_text('87.95')
  expect(pg.locator('.phase20-rating')).to_contain_text('等第：S')
  assert pg.evaluate('document.documentElement.scrollWidth <= innerWidth+1')
  assert pg.evaluate('indexedDB.databases().then(x=>x.length)')==0
  reopen()
  for mode in ['T','G','P']:
   pg.locator('[data-action="avg-kind:'+mode+'"]').click()
   expect(pg.locator('[data-action="avg-kind:'+mode+'"]')).to_have_attribute('aria-pressed','true')
  pg.locator('[data-studio-tab=special]').click()
  expect(pg.locator('[data-ui4-case=phone]')).to_be_visible()
  assert pg.locator('[data-action^="ui4-case:"]').count()==10
  assert not errors,errors
  assert not writes,writes
  print(f'PASS {width}x{height}: studio, five gate pages, three zero families with photo and date, eight read-only panels, rescue, failure reveal, finale, keyboard, T/G/P tabs, no HTTP writes or IndexedDB',flush=True)
  ctx.close()
 b.close()
