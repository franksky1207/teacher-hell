"""Exercise the production game, worker and native IndexedDB at 1280 and 390 px.

Run npm run build and node scripts/verify-21b-fixtures.mjs FIXTURES first.
Use CHROMIUM_BIN to select an existing Chromium, or the Playwright default.
"""
import argparse
import functools
import http.server
import json
import os
from pathlib import Path
import threading

from playwright.sync_api import expect, sync_playwright

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument('fixtures', type=Path)
parser.add_argument('--build', type=Path, default=Path('dist'))
args = parser.parse_args()

class Handler(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *_): pass

    def do_GET(self):
        fixtures = {f'/__rescue/{name}.json': name for name in ('card', 'supply', 'no-supply-award')}
        if self.path not in fixtures:
            return super().do_GET()
        body = (args.fixtures / (fixtures[self.path] + '.json')).read_bytes()
        self.send_response(200)
        self.send_header('Content-Type', 'application/json')
        self.send_header('Content-Length', str(len(body)))
        self.end_headers()
        self.wfile.write(body)

WORKER = '''async input => {
 const data = input.fixture ? {slot:1,import:await (await fetch('/__rescue/'+input.fixture+'.json')).blob(),expectedToken:null} : {slot:1,export:true};
 return new Promise((resolve,reject)=>{
  const worker=new Worker('./web/progress-worker.js',{type:'module'});
  worker.onerror=error=>{worker.terminate();reject(error.message);};
  worker.onmessage=async ({data})=>{
   worker.terminate();
   if(!data.ok){reject(data.message);return;}
   if(input.fixture){resolve(true);return;}
   try {
    const {world,opening}=JSON.parse(await data.blob.text());
    const h=world.extensions['teacher-hell/world'].history;
    const k='teacher-hell/rescue-cards';
    resolve({state:world.numeric.evolution.world.teacherStates.精神,inventory:world.extensions[k],opening:opening.extensions[k],
     date:world.position.date,draws:h.filter(x=>x.type==='rescue-supply-draw').length,
     uses:h.filter(x=>x.type==='rescue-card-use').length});
   }catch(error){reject(error.message);}
  };
  worker.postMessage(data);
 });
}'''

def action(page, name):
    return page.locator(f'[data-action="{name}"]')

def inspect(page):
    return page.evaluate(WORKER, {})

def start(browser, url, width, fixture):
    phone = width == 390
    context = browser.new_context(viewport={'width':width,'height':844 if phone else 800},
                                  is_mobile=phone, has_touch=phone, device_scale_factor=2 if phone else 1)
    page = context.new_page()
    errors = []
    page.on('pageerror', lambda error: errors.append(str(error)))
    page.on('dialog', lambda dialog: (errors.append(dialog.message), dialog.dismiss()))
    page.set_default_timeout(30000)
    page.goto(url)
    assert page.evaluate(WORKER, {'fixture':fixture})
    action(page, 'continue').click()
    return context, page, errors

def bounds(page):
    box = page.locator('.rescue-dialog').bounding_box()
    assert box and box['x'] >= -1 and box['y'] >= -1
    assert box['x']+box['width'] <= page.viewport_size['width']+1
    assert box['y']+box['height'] <= page.viewport_size['height']+1
    assert page.locator('.rescue-dialog').evaluate('(el)=>el.scrollWidth <= el.clientWidth+1')
    assert page.locator('html').evaluate('(el)=>el.scrollWidth <= el.clientWidth+1')

def use_case(browser, url, width):
    ctx, page, errors = start(browser, url, width, 'card')
    expect(page.get_by_role('dialog', name='教師救命卡')).to_be_visible()
    bounds(page)
    action(page, 'rescue-dismiss').click()
    expect(action(page,'rescue-open')).to_have_text('救命卡 20／20')
    action(page, 'rescue-open').click()
    expect(action(page, 'rescue-use:掌控')).to_be_disabled()
    action(page, 'rescue-use:精神').evaluate('(el)=>{el.click();el.click();}')
    expect(page.locator('[data-rescue-use-copy]')).to_contain_text('紛亂的思緒')
    expect(page.locator('progress[aria-label="精神"]')).to_have_attribute('value','9')
    expect(page.locator('.rescue-state-low')).to_have_text('偏低')
    expect(action(page, 'rescue-open')).to_have_text('救命卡 19／20')
    assert not action(page,'rescue-dismiss').count()
    page.keyboard.press('Escape')
    expect(action(page, 'rescue-card-ack')).to_be_visible()
    saved = inspect(page)
    assert saved['uses'] == 1 and saved['inventory']['count'] == 19
    page.reload()
    action(page, 'continue').click()
    expect(page.locator('[data-rescue-use-copy]')).to_contain_text('紛亂的思緒')
    assert inspect(page) == saved
    action(page, 'rescue-card-ack').click()
    action(page, 'rescue-use:精神').click()
    expect(page.locator('[data-rescue-use-copy]')).to_contain_text('紛亂的思緒')
    expect(page.locator('progress[aria-label="精神"]')).to_have_attribute('value','14')
    expect(page.locator('.rescue-state-low')).to_have_count(0)
    expect(action(page,'rescue-open')).to_have_text('救命卡 18／20')
    action(page, 'rescue-card-ack').click()
    expect(page.locator('.rescue-dialog')).to_have_count(0)
    after = inspect(page)
    assert after['uses'] == 2 and after['state'] == 14 and after['opening']['count'] == 20
    assert not errors, errors
    ctx.close()

def supply_case(browser, url, width, fixture):
    ctx, page, errors = start(browser, url, width, fixture)
    expect(page.get_by_role('dialog', name='今日的小確幸')).to_be_visible()
    bounds(page)
    before = inspect(page)
    p = before['inventory']['supply']['pending']
    assert before['draws'] == 1 and p['rotation'] == 1 and p['beforeCount'] == 19
    assert p['success'] == (fixture == 'supply') and p['afterCount'] == (20 if p['success'] else 19)
    expect(action(page,'rescue-reveal')).to_be_disabled()
    page.reload()
    action(page,'continue').click()
    expect(page.get_by_role('dialog', name='今日的小確幸')).to_be_visible()
    assert inspect(page) == before
    if p['success']:
        while action(page,'rescue-next').count():
            action(page,'rescue-next').click()
        action(page,'rescue-reveal').click()
        expect(page.get_by_text('獲得救命卡 × 1', exact=True)).to_be_visible()
        while action(page,'rescue-next').count():
            action(page,'rescue-next').click()
        action(page,'rescue-supply-ack').filter(has_text='繼續').click()
    else:
        action(page,'rescue-supply-ack').filter(has_text='略過').click()
    expect(page.get_by_role('dialog', name='今日的小確幸')).to_have_count(0)
    after = inspect(page)
    assert after['draws'] == 1 and after['inventory']['count'] == p['afterCount'] and after['inventory']['supply']['pending'] is None
    assert not errors, errors
    ctx.close()

def main():
    server = http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Handler,directory=args.build))
    threading.Thread(target=server.serve_forever,daemon=True).start()
    url = f'http://127.0.0.1:{server.server_port}/'
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(executable_path=os.environ.get('CHROMIUM_BIN'),
                                               args=['--no-sandbox','--disable-dev-shm-usage'])
        for width in (1280,390):
            use_case(browser,url,width)
            supply_case(browser,url,width,'supply')
            supply_case(browser,url,width,'no-supply-award')
            print(json.dumps({'chromium':browser.version,'width':width,'use':'pass','supply':'pass','skip':'pass'},ensure_ascii=False),flush=True)
        browser.close()
    server.shutdown()

if __name__ == '__main__':
    main()
