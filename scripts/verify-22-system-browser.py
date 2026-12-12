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
 for width,height,mobile in [(1366,768,False),(393,852,True),(320,568,True)]:
  ctx=b.new_context(viewport={'width':width,'height':height},has_touch=mobile,is_mobile=mobile)
  pg=ctx.new_page()
  errors=[]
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
  pg.locator('[data-story-action=next]').click()
  pg.locator('[data-story-action=next]').click()
  expect(pg.get_by_text('接下來的三年，你將擔任這 40 名學生的導師。',exact=True)).to_be_visible()
  reopen();find('zero-p1-holiday')
  pg.locator('[data-system-field=page]').select_option('299')
  expect(pg.locator('[data-system-field=page]')).to_have_value('299')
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
  print(f'PASS {width}x{height}: studio tab, opening, 300th zero line, rescue, failure reveal, show finale, keyboard, all legacy tabs, no IndexedDB',flush=True)
  ctx.close()
 b.close()
