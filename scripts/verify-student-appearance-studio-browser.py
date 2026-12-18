"""Real Studio source page regression, not a standalone preview or production deployment.
Usage: python scripts/verify-student-appearance-studio-browser.py CHROMIUM OUTPUT [pressure-combinations]
"""
import argparse, collections, functools, http.server, json, pathlib, threading, time
from playwright.sync_api import sync_playwright, expect

ROOT=pathlib.Path(__file__).resolve().parents[1]
parser=argparse.ArgumentParser()
parser.add_argument('chromium')
parser.add_argument('output',type=pathlib.Path)
parser.add_argument('pressure',type=int,nargs='?',default=72)
parser.add_argument('--webkit',action='store_true')
parser.add_argument('--mobile-only',action='store_true')
parser.add_argument('--desktop-only',action='store_true')
parser.add_argument('--simulate-headless-focus',action='store_true')
parser.add_argument('--short',action='store_true')
args=parser.parse_args()
expect.set_options(timeout=30000 if args.webkit else 5000)
args.output.mkdir(parents=True,exist_ok=True)

class Handler(http.server.SimpleHTTPRequestHandler):
    def translate_path(self,path):
        if path.split('?')[0] in ('/studio','/studio/'):
            return str(ROOT/'web/studio.html')
        if path.startswith('/preview/'):
            path=path[len('/preview'):]
        return super().translate_path(path)
    def log_message(self,*_):
        pass
    def do_GET(self):
        # Delay an old selection to prove it cannot replace a newer one.
        if 'student-042-full-sheet' in self.path:
            time.sleep(.25)
        try:super().do_GET()
        except (BrokenPipeError,ConnectionResetError):pass
server=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Handler,directory=str(ROOT)))
threading.Thread(target=server.serve_forever,daemon=True).start()
url='http://127.0.0.1:'+str(server.server_port)+'/studio/'
wears=['uniform-summer','uniform-winter','sports-summer','sports-winter']
expressions=['calm','happy','angry','sad','surprised','embarrassed']
stats=[]
def identity(index):
    return f'student-{index//24+1:03d}',wears[index//6%4],expressions[index%6]
def expected_copy(index):
    art,wear,expr=identity(index)
    return json.loads((ROOT/f'web/assets/characters/students/{art}/{art}-narrations.json').read_text())['narrations'][wear][expr]

try:
    with sync_playwright() as pw:
        for width,height in ([(390,844)] if args.mobile_only else [(1280,720)] if args.desktop_only else [(1280,720),(390,844)]):
            browser=pw.webkit.launch(headless=True) if args.webkit else pw.chromium.launch(executable_path=args.chromium,args=['--no-sandbox','--disable-dev-shm-usage','--single-process'])
            phone=width<500
            context=browser.new_context(viewport={'width':width,'height':height},is_mobile=phone,has_touch=phone)
            page=context.new_page()
            page.add_init_script("""window.__audio=[];const Native=window.Audio;window.Audio=class extends Native{constructor(...args){super(...args);window.__audio.push(this);}};""")
            requests=collections.Counter()
            responses=[]
            errors=[]
            page.on('request',lambda r:requests.update([r.url.split('?')[0]]))
            page.on('response',lambda r: responses.append((r.url.split('?')[0],r.status)))
            page.on('pageerror',lambda e:errors.append(str(e)))
            page.set_default_timeout(45000 if args.webkit else 25000)
            def field(key):return page.locator(f'[data-appearance-studio-field="{key}"]')
            def click_action(name):
                click(page.locator(f'[data-appearance-studio-action="{name}"]'))
            def click(locator):
                if args.webkit:
                    # WPE headless input dispatch occasionally stalls; actual
                    # DOM click uses the same installed event handlers.
                    locator.evaluate('e=>e.click()')
                else:locator.click()
            def drawer(opened):
                if opened: click(page.locator('#studio-open'))
                else:click(page.locator('[data-action=avg-close]'))
            def media_counts():
                return {key:count for key,count in requests.items() if 'full-sheet-' in key or '-narrations.json' in key}
            def read_actual(index):
                a,w,e=identity(index)
                # Require actual art-ready canvas and its exact data, alongside full text.
                target=f'.student-appearance .story-actor--art-ready canvas[data-story-portrait="{a}"][data-story-wear="{w}"][data-expression="{e}"]'
                expect(page.locator(target)).to_have_count(1)
                expect(page.locator('.student-appearance__text')).to_have_text(expected_copy(index))
                expect(page.locator('.student-appearance__identity')).to_have_text(f'{index//24+1}號 展示用學生')
                expect(page.locator('[data-appearance-studio-position]')).to_have_text(f'{index+1} / 1056')
                assert page.locator(target).evaluate("e=>e.width===1152&&e.height===1152&&e.getContext('2d').getImageData(0,0,1152,1152).data.some((v,i)=>i%4===3&&v>0)")
                assert page.locator('.student-appearance').count()==1
                assert field('student').input_value()==a and field('wear').input_value()==w and field('expression').input_value()==e
            def selection(index):
                a,w,e=identity(index)
                page.evaluate("""([art,wear,expr])=>{for(const [key,value] of [['student',art],['wear',wear],['expression',expr]]){const x=document.querySelector('[data-appearance-studio-field="'+key+'"]');if(x.value!==value){x.value=value;x.dispatchEvent(new Event('change',{bubbles:true}));}}}""",[a,w,e])
                read_actual(index)
            def snapshot():
                return page.evaluate("""()=>({canvases:document.querySelectorAll('.student-appearance canvas').length,stage:document.querySelector('[data-appearance-studio-stage]')?.getBoundingClientRect().height,copy:document.querySelector('.student-appearance__copy')?.getBoundingClientRect().height,visibleWidth:document.documentElement.clientWidth,scrollWidth:document.documentElement.scrollWidth})""")
            page.goto(url,wait_until='domcontentloaded')
            if args.webkit:page.bring_to_front()
            focus_before=page.evaluate('()=>({focused:document.hasFocus(),visibility:document.visibilityState})')
            print('native focus',focus_before,flush=True)
            if args.simulate_headless_focus:
                page.evaluate("()=>{Object.defineProperty(document,'hasFocus',{value:()=>true,configurable:true});}")

            print(f'opened {width}x{height}',flush=True)
            expect(page.locator('.studio-tabs [role=tab]')).to_have_count(6)
            expect(page.locator('button[data-studio-tab=art]')).to_have_attribute('aria-selected','true')
            assert not any('-narrations.json' in path for path in requests)
            initial_media=media_counts()
            initial_databases=page.evaluate('async()=>typeof indexedDB.databases==="function"?(await indexedDB.databases()).filter(d=>/:slot[1-3]$/.test(d.name)):null')
            click(page.locator('button[data-studio-tab=avg]'))
            expect(page.locator('[data-avg-mode] option')).to_have_text(['正式故事演出','自由演出','學生剪影'])
            if not args.short:
                # Existing formal in-source synthetic fixture and free mode.
                click(page.locator('[data-action=avg-demo]'))
                click(page.locator('[data-action=avg-start]'))
                expect(page.locator('.story-view')).to_be_visible()
                drawer(True)
                page.locator('[data-avg-mode]').select_option('free')
                page.locator('[data-free-music]').select_option('conflict')
                audio_observed=True
                try:
                    page.wait_for_function("()=>window.__audio.some(a=>a.src.includes('conflict.ogg')&&!a.paused&&a.currentTime>0)",timeout=8000 if args.webkit else 18000)
                except Exception:
                    if not args.webkit:raise
                    audio_observed=False
                page.wait_for_timeout(800)
                before_music=page.evaluate("()=>({count:window.__audio.length,src:window.__audio.at(-1)?.src??null,time:window.__audio.at(-1)?.currentTime??null,muted:window.__audio.at(-1)?.muted??null,volume:window.__audio.at(-1)?.volume??null})")
            else:
                audio_observed=False
                before_music=page.evaluate("()=>({count:window.__audio.length,src:window.__audio.at(-1)?.src??null,time:window.__audio.at(-1)?.currentTime??null,muted:window.__audio.at(-1)?.muted??null,volume:window.__audio.at(-1)?.volume??null})")
            assert not any('-narrations.json' in path for path in requests)
            page.locator('[data-avg-mode]').select_option('student')
            # Mutation-observer sample at the microtask boundary before paint:
            # a visible prior-character canvas must never accompany a newer
            # sidebar selection. Hidden/loading states are allowed.
            page.evaluate("""()=>{window.__appearanceMismatch=[];new MutationObserver(()=>{
              const c=document.querySelector('.student-appearance__content'),s=document.querySelector('.student-appearance');
              if(!c||!s||c.hidden||s.hidden)return;
              const a=c.querySelector('canvas[data-story-portrait]');if(!a)return;
              const get=key=>document.querySelector('[data-appearance-studio-field="'+key+'"]')?.value;
              if(a.dataset.storyPortrait!==get('student')||a.dataset.storyWear!==get('wear')||a.dataset.expression!==get('expression'))
                window.__appearanceMismatch.push([a.dataset.storyPortrait,a.dataset.storyWear,a.dataset.expression,get('student'),get('wear'),get('expression')]);
            }).observe(document.querySelector('#studio-panel'),{subtree:true,attributes:true,childList:true});}""")
            expect(field('student').locator('option')).to_have_count(44)
            expect(field('wear').locator('option')).to_have_count(4)
            expect(field('expression').locator('option')).to_have_count(6)
            read_actual(0)
            print('initial mode ready',flush=True)
            page.screenshot(path=str(args.output/f'{width}-campus-drawer.png'))

            baseline=media_counts()
            for e in range(1,6):
                field('expression').select_option(expressions[e]);read_actual(e)
            assert media_counts()==baseline,{'before':baseline,'after':media_counts()}
            same_sheet_requests=0
            drawer(False)
            read_actual(5)
            page.screenshot(path=str(args.output/f'{width}-campus.png'))
            s1=snapshot()
            assert s1['canvases']==1 and s1['stage']>height*.55 and s1['copy']>0
            # Stable workbench node and active audio element through selection changes.
            page.evaluate("()=>window.__stageWitness=document.querySelector('[data-appearance-studio-stage]')")
            click(page.locator('[data-appearance-studio-action=next]'))
            read_actual(6)
            drawer(True)
            field('background').select_option('neutral')
            selection(959)
            drawer(False)
            read_actual(959)
            page.screenshot(path=str(args.output/f'{width}-neutral.png'))
            click(page.locator('[data-appearance-studio-action=next]'))
            read_actual(960)
            assert page.evaluate("()=>window.__stageWitness===document.querySelector('[data-appearance-studio-stage]')")
            drawer(True)
            # Make an older deliberately slow request, then immediately select a newer one.
            page.evaluate("""()=>{const x=document.querySelector('[data-appearance-studio-field=student]');for(const value of ['student-042','student-003','student-044']){x.value=value;x.dispatchEvent(new Event('change',{bubbles:true}));}}""")
            read_actual(1032)
            page.wait_for_timeout(400);read_actual(1032)
            # Random uses isolated browsing choices, no save.
            field('mode').select_option('random');read_actual(1032)
            click_action('random')
            page.wait_for_function("()=>document.querySelector('.student-appearance')?.dataset.phase==='reading'&&!document.querySelector('.student-appearance__content')?.hidden")
            current=int(page.locator('[data-appearance-studio-position]').inner_text().split('/')[0])-1
            read_actual(current)
            field('mode').select_option('specific');field('auto').select_option('manual')
            selection(1032)
            click_action('play')
            expect(page.locator('#studio-drawer')).to_be_hidden()
            expect(page.locator('.student-appearance')).to_have_attribute('data-phase','reading')
            page.wait_for_timeout(1000)
            expect(page.locator('.student-appearance')).to_have_attribute('data-phase','reading')
            assert page.locator('.student-appearance__progress').evaluate('e=>e.value')==0
            page.screenshot(path=str(args.output/f'{width}-manual.png'))
            click(page.locator('[data-student-appearance-control=finish]'))
            expect(page.locator('.student-appearance')).to_have_attribute('data-phase','ended')
            read_actual(1032)
            drawer(True);field('auto').select_option('auto');click_action('replay')
            expect(page.locator('.student-appearance')).to_have_attribute('data-phase','reading')
            page.wait_for_timeout(500)
            click(page.locator('[data-student-appearance-control=pause]'))
            progress=page.locator('.student-appearance__progress').evaluate('e=>e.value')
            page.wait_for_timeout(500)
            assert page.locator('.student-appearance__progress').evaluate('e=>e.value')==progress
            page.screenshot(path=str(args.output/f'{width}-paused.png'))
            click(page.locator('[data-student-appearance-control=pause]'))
            page.wait_for_timeout(300)
            assert page.locator('.student-appearance__progress').evaluate('e=>e.value')>progress
            click(page.locator('[data-student-appearance-control=skip]'))
            expect(page.locator('.student-appearance')).to_have_attribute('data-phase','ended')
            # One complete automatic timer, not just manual skip.
            drawer(True);selection(0);click_action('play')
            expect(page.locator('.student-appearance')).to_have_attribute('data-phase','ended',timeout=15000)
            read_actual(0)
            print('automatic/manual/pause/skip passed',flush=True)
            # Actual finite continuous queue, automatic next on skip, stop at last.
            drawer(True);field('mode').select_option('continuous');field('range').select_option('student');field('auto').select_option('manual')
            selection(0);click_action('play')
            expect(page.locator('[data-appearance-studio-range-progress]')).to_have_text('本次範圍 1 / 24')
            expect(page.locator('.student-appearance')).to_have_attribute('data-phase','reading')
            click(page.locator('[data-student-appearance-control=skip]'))
            expect(page.locator('[data-appearance-studio-range-progress]')).to_have_text('本次範圍 2 / 24')
            read_actual(1)
            for n in range(2,24):
                click(page.locator('[data-appearance-studio-action=next]'))
                read_actual(n)
            expect(page.locator('[data-appearance-studio-action=next]')).to_be_disabled()
            expect(page.locator('.student-appearance')).to_have_attribute('data-phase','reading')
            click(page.locator('[data-student-appearance-control=finish]'))
            expect(page.locator('.student-appearance')).to_have_attribute('data-phase','ended')
            read_actual(23);page.wait_for_timeout(500);read_actual(23)
            drawer(True)
            field('range').select_option('wear')
            expect(page.locator('[data-appearance-studio-range-description]')).to_contain_text('/ 264')
            field('range').select_option('expression')
            expect(page.locator('[data-appearance-studio-range-description]')).to_contain_text('/ 176')
            field('range').select_option('all')
            expect(page.locator('[data-appearance-studio-range-description]')).to_contain_text('/ 1056')
            field('mode').select_option('specific')
            print('continuous queue passed',flush=True)
            # Browser JS heap and DOM allocations during actual rapid rendered
            # selection pressure. This is not a GPU-memory measurement.
            cdp=None if args.webkit else context.new_cdp_session(page)
            if cdp:cdp.send('Performance.enable')
            def measure():
                if not cdp:return {'status':'CDP unavailable on WebKit'}
                cdp.send('HeapProfiler.collectGarbage')
                values={m['name']:m['value'] for m in cdp.send('Performance.getMetrics')['metrics']}
                return {k:values.get(k) for k in ('JSHeapUsedSize','JSHeapTotalSize','Nodes','Documents')}
            before_heap=measure()
            count=args.pressure if not phone else min(24,args.pressure)
            for n in range(count):
                # Sequentially render varied students + outfits; more than
                # the 10-sheet decode-cache size and 4-text cache size.
                selection((n*30)%1056)
                if (n+1)%12==0:print(f'pressure {n+1}/{count}',flush=True)
            after_heap=measure();s2=snapshot()
            assert s2['canvases']==1 and s2['scrollWidth']<=s2['visibleWidth']+1
            after_music=page.evaluate("()=>({count:window.__audio.length,src:window.__audio.at(-1)?.src??null,time:window.__audio.at(-1)?.currentTime??null,muted:window.__audio.at(-1)?.muted??null,volume:window.__audio.at(-1)?.volume??null})")
            assert before_music['count']==after_music['count'] and before_music['src']==after_music['src'] and (not audio_observed or before_music['time']<after_music['time']),(before_music,after_music)
            assert before_music['muted']==after_music['muted'] and before_music['volume']==after_music['volume']
            assert 'P29' not in page.locator('#studio-panel').inner_text() and 'P-29' not in page.locator('#studio-panel').inner_text()
            assert not page.evaluate('()=>Object.keys(localStorage).some(k=>/appearance|p29/i.test(k))')
            after_databases=page.evaluate('async()=>typeof indexedDB.databases==="function"?(await indexedDB.databases()).filter(d=>/:slot[1-3]$/.test(d.name)):null')
            assert initial_databases==after_databases,(initial_databases,after_databases)
            # Leaving via either gallery capture listener disposes shared stage
            # and any continuous queued callback. Re-enter without stale state.
            click(page.locator('button[data-studio-tab=private-time]'))
            expect(page.locator('.student-appearance')).to_have_count(0)
            click(page.locator('button[data-studio-tab=avg]'))
            expect(page.locator('[data-avg-mode]')).to_have_value('student')
            if page.locator('#studio-open').is_visible():drawer(True)
            page.locator('[data-avg-mode]').select_option('formal')
            expect(page.locator('.student-appearance')).to_have_count(0)
            expect(page.locator('[data-action=avg-demo]')).to_be_visible()
            page.locator('[data-avg-mode]').select_option('free')
            expect(page.locator('[data-free-kind]')).to_be_visible()
            page.locator('[data-avg-mode]').select_option('student')
            i=int(page.locator('[data-appearance-studio-position]').inner_text().split('/')[0])-1
            read_actual(i)
            click(page.locator('button[data-studio-tab=art]'))
            expect(page.locator('.student-appearance')).to_have_count(0)
            assert not errors,errors
            assert page.evaluate('()=>window.__appearanceMismatch.length')==0,page.evaluate('()=>window.__appearanceMismatch')
            stats.append(dict(viewport=[width,height],native_focus=focus_before,simulated_headless_focus=args.simulate_headless_focus,six_tabs=True,three_modes=True,initial_media=initial_media,same_sheet_additional_requests=same_sheet_requests,
                cross_student_outfit=True,rapid_race=True,random=True,manual=True,automatic=True,pause_resume_skip=True,finite_queue24=True,
                range_counts=[24,264,176,1056],pressure_rendered=count,heap_before=before_heap,heap_after=after_heap,
                layout_before=s1,layout_after=s2,music_before=before_music,music_after=after_music,audio_playback_observed=audio_observed,studio_save_keys=False,indexeddb_before=initial_databases,indexeddb_after=after_databases,
                media_request_counts=media_counts(),page_errors=errors,mode_exit=True,
                screenshot_files=[str(path.name) for path in args.output.glob(f'{width}-*.png')]))
            print(f"PASS real Studio {'WebKit' if args.webkit else 'Chromium'} {width}x{height}; pressure {count}",flush=True)
            (args.output/'studio-results.json').write_text(json.dumps(stats,ensure_ascii=False,indent=2))
            context.close()
            browser.close()
finally:
    server.shutdown()
