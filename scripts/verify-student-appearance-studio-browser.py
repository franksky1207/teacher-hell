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
parser.add_argument('--race-only',action='store_true')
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
            if not args.short and not args.race_only:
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
            if args.race_only:
                def set_input(key,value):
                    field(key).evaluate("(e,v)=>{e.value=v;e.dispatchEvent(new Event('change',{bubbles:true}));}",value)
                def position():return int(page.locator('[data-appearance-studio-position]').inner_text().split('/')[0])-1
                def progress():return page.locator('.student-appearance__progress').evaluate('e=>e.value')
                read_actual(0)
                # Draft then start delayed asset, immediately open drawer while loading.
                set_input('student','student-042')
                page.evaluate("""()=>{document.querySelector('[data-appearance-studio-action=play]').click();document.querySelector('#studio-open').click();}""")
                expect(page.locator('#studio-drawer')).to_be_visible()
                expect(page.locator('.student-appearance__text')).to_have_text(expected_copy(984))
                p=progress();page.wait_for_timeout(750);assert progress()==p
                # Supersede one delayed load and ensure stale artwork cannot appear.
                set_input('student','student-003')
                page.evaluate("""()=>{document.querySelector('[data-appearance-studio-action=play]').click();document.querySelector('#studio-open').click();}""")
                set_input('student','student-044')
                click_action('play')
                expect(page.locator('.student-appearance')).to_have_attribute('data-phase','reading')
                read_actual(1032);page.wait_for_timeout(750);read_actual(1032)
                drawer(True);set_input('mode','continuous');set_input('range','student');click_action('play')
                expect(page.locator('.student-appearance')).to_have_attribute('data-phase','reading')
                # Open the drawer in the same event turn as initiating fade-out.
                page.evaluate("""()=>{document.querySelector('[data-student-appearance-control=skip]').click();document.querySelector('#studio-open').click();}""")
                expect(page.locator('.student-appearance')).to_have_attribute('data-phase','fade-out')
                page.wait_for_timeout(900);assert position()==1032
                expect(page.locator('.student-appearance')).to_have_attribute('data-phase','fade-out')
                drawer(False)
                expect(page.locator('[data-appearance-studio-range-progress]')).to_have_text('本次播放進度 2 / 24')
                expect(page.locator('.student-appearance')).to_have_attribute('data-phase','reading')
                read_actual(1033)
                click(page.locator('button[data-studio-tab=private-time]'))
                expect(page.locator('.student-appearance')).to_have_count(0)
                page.wait_for_timeout(750);expect(page.locator('.student-appearance')).to_have_count(0)
                assert not errors,errors
                print(f'PASS drawer load, cancellation, fade-out, handoff and exit {width}x{height}',flush=True)
                context.close();browser.close();continue
            expect(field('student').locator('option')).to_have_count(44)
            expect(field('wear').locator('option')).to_have_count(4)
            expect(field('expression').locator('option')).to_have_count(6)
            expect(field('mode').locator('option')).to_have_text(['指定展示','隨機連續展示','依序連續展示'])
            expect(page.locator('[data-appearance-studio-sidebar] fieldset legend')).to_have_text(['展示方式','人物與背景'])
            expect(page.locator('[data-appearance-studio-sidebar] button[data-appearance-studio-action=play]')).to_have_count(1)
            expect(field('auto')).to_have_count(0)
            for mode in ['random','continuous']:
                field('mode').select_option(mode)
                for scope,visible in [('student',['student']),('wear',['wear']),('expression',['expression']),('all',[])]:
                    field('range').select_option(scope)
                    for key in ['student','wear','expression']:
                        (expect(field(key)).to_be_visible() if key in visible else expect(field(key)).to_be_hidden())
            field('mode').select_option('specific')
            read_actual(0)
            page.screenshot(path=str(args.output/f'{width}-campus-drawer.png'))
            def position():return int(page.locator('[data-appearance-studio-position]').inner_text().split('/')[0])-1
            def progress():return page.locator('.student-appearance__progress').evaluate('e=>e.value')
            def reading():expect(page.locator('.student-appearance')).to_have_attribute('data-phase','reading')
            def play():
                click_action('play')
                expect(page.locator('#studio-drawer')).to_be_hidden()
                reading()
            def draft(index):
                a,w,e=identity(index)
                for k,v in [('student',a),('wear',w),('expression',e)]:
                    field(k).evaluate("(e,v)=>{if(![...e.options].some(o=>o.value===v&&!o.disabled))throw Error('missing option '+v);e.value=v;e.dispatchEvent(new Event('change',{bubbles:true}));}",v)
            def pause():click(page.locator('[data-student-appearance-control=pause]'))
            def skip():click(page.locator('[data-student-appearance-control=skip]'))
            play();read_actual(0)
            page.screenshot(path=str(args.output/f'{width}-campus.png'))
            s1=snapshot()
            page.wait_for_timeout(600)
            drawer(True);p=progress();page.wait_for_timeout(800);assert progress()==p
            # Draft never alters current art/text or requests.
            baseline=media_counts();draft(1032)
            assert position()==0 and media_counts()==baseline
            drawer(False);read_actual(0);page.wait_for_timeout(700);assert progress()>p
            pause();p=progress()
            drawer(True);drawer(False);page.wait_for_timeout(700);assert progress()==p
            expect(page.locator('.student-appearance')).to_have_attribute('data-paused','true')
            pause()
            page.evaluate("()=>{for(let i=0;i<3;i++){document.querySelector('#studio-open').click();document.querySelector('[data-action=avg-close]').click();}}")
            if page.locator('.student-appearance').get_attribute('data-phase')=='reading':skip()
            expect(page.locator('.student-appearance')).to_have_attribute('data-phase','ended')
            read_actual(0)
            baseline=media_counts()
            for n in range(1,6):
                click_action('next');reading();read_actual(n)
            assert media_counts()==baseline
            same_sheet_requests=0
            page.evaluate("()=>window.__stageWitness=document.querySelector('[data-appearance-studio-stage]')")
            drawer(True);field('background').select_option('neutral');draft(959);play();read_actual(959)
            page.screenshot(path=str(args.output/f'{width}-neutral.png'))
            click_action('next');reading();read_actual(960)
            assert page.evaluate("()=>window.__stageWitness===document.querySelector('[data-appearance-studio-stage]')")
            drawer(True);field('mode').select_option('continuous');field('range').select_option('student')
            field('student').evaluate("e=>{e.value='student-001';e.dispatchEvent(new Event('change',{bubbles:true}));}");play();read_actual(0)
            expect(page.locator('[data-appearance-studio-range-progress]')).to_have_text('本次播放進度 1 / 24')
            skip();expect(page.locator('[data-appearance-studio-range-progress]')).to_have_text('本次播放進度 2 / 24');reading();read_actual(1)
            for n in range(2,24):
                click_action('next');reading();read_actual(n)
            expect(page.locator('[data-appearance-studio-action=next]')).to_be_disabled()
            skip();expect(page.locator('.student-appearance')).to_have_attribute('data-phase','ended')
            read_actual(23);page.wait_for_timeout(500);read_actual(23)
            drawer(True);field('mode').select_option('random');field('range').select_option('all');play()
            expect(page.locator('[data-appearance-studio-range-progress]')).to_have_text('本次播放進度 1 / 1056')
            cdp=None if args.webkit else context.new_cdp_session(page)
            if cdp:cdp.send('Performance.enable')
            def measure():
                if not cdp:return {'status':'CDP unavailable on WebKit'}
                cdp.send('HeapProfiler.collectGarbage')
                values={m['name']:m['value'] for m in cdp.send('Performance.getMetrics')['metrics']}
                return {k:values.get(k) for k in ('JSHeapUsedSize','JSHeapTotalSize','Nodes','Documents')}
            before_heap=measure();count=args.pressure if not phone else min(24,args.pressure)
            seen=[position()];read_actual(seen[0])
            for n in range(count):
                click_action('next');reading();seen.append(position());read_actual(seen[-1])
                if (n+1)%12==0:print(f'pressure {n+1}/{count}',flush=True)
            assert len(set(seen))==len(seen)
            click_action('previous');reading();read_actual(seen[-2])
            click_action('next');reading();read_actual(seen[-1])
            after_heap=measure();s2=snapshot()
            assert s2['canvases']==1 and s2['scrollWidth']<=s2['visibleWidth']+1
            assert len([k for k in media_counts() if 'full-sheet-' in k])<176
            drawer(True);field('range').select_option('wear');play()
            expect(page.locator('[data-appearance-studio-range-progress]')).to_have_text('本次播放進度 1 / 264')
            drawer(True);field('range').select_option('expression');play()
            expect(page.locator('[data-appearance-studio-range-progress]')).to_have_text('本次播放進度 1 / 176')
            drawer(True);field('range').select_option('student');play()
            expect(page.locator('[data-appearance-studio-range-progress]')).to_have_text('本次播放進度 1 / 24')
            drawer(True);page.screenshot(path=str(args.output/f'{width}-random-drawer.png'));drawer(False)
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
            stats.append(dict(viewport=[width,height],native_focus=focus_before,simulated_headless_focus=args.simulate_headless_focus,six_tabs=True,three_modes=True,initial_media=initial_media,same_sheet_additional_requests=same_sheet_requests,
                cross_student_outfit=True,drawer_draft=True,random=True,manual_pause_retained=True,automatic=True,pause_resume_skip=True,finite_queue24=True,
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
