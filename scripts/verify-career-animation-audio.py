"""Serve the real shared game renderer with isolated local presentation inputs.

Uses the production module and approved assets from a build or engineering
overlay root. No world, fixture save, date advancement, or public deployment.
"""
import json
import os
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from playwright.sync_api import sync_playwright

root = Path(os.environ.get('PHASE25_ENGINEERING_BUILD', 'dist')).resolve()


class Handler(SimpleHTTPRequestHandler):
    def do_GET(self):
        if self.path == '/animation-bench/':
            payload = b'<!doctype html><meta charset=utf-8><div id=app><button id=run>Run</button></div>'
            self.send_response(200)
            self.send_header('content-type', 'text/html')
            self.send_header('content-length', len(payload))
            self.end_headers()
            self.wfile.write(payload)
        else:
            super().do_GET()

    def log_message(self, *_):
        pass


server = ThreadingHTTPServer(('127.0.0.1', 0), partial(Handler, directory=root))
Thread(target=server.serve_forever, daemon=True).start()
try:
    with sync_playwright() as p:
        browser = p.chromium.launch(executable_path=os.environ.get('CHROMIUM_BIN'),
                                    args=['--no-sandbox', '--disable-dev-shm-usage'])
        for width,height,mode in [(1280,800,'desktop'),(390,844,'mobile')]:
            context=browser.new_context(viewport={'width':width,'height':height},service_workers='block')
            page=context.new_page()
            errors=[]
            responses=[]
            page.on('pageerror', lambda error:errors.append(str(error)))
            page.on('response',lambda r:responses.append([r.url,r.status]) if r.status>=400 and not r.url.endswith('/favicon.ico') else None)
            page.goto(f'http://127.0.0.1:{server.server_port}/animation-bench/')
            page.evaluate("""async mode=>{
             const {mountCareerAnimation}=await import('/web/career-animation-player.js');
             const {MusicPlayer}=await import('/web/music-player.js');
             const music=new MusicPlayer({store:null,assetBase:new URL('/web/assets/music/',location.href)});
             window.bench={music,count:0,allowed:true};
             document.querySelector('#run').onclick=()=>mountCareerAnimation(document.querySelector('#app'),
               {code:'A01',important:true,version:0,actors:[]},
               {music,device:{background:mode},allowed:()=>bench.allowed,
                 onFinish:()=>{bench.count++}});
            }""",mode)
            page.click('#run')
            frame=page.locator('.career-animation-layer iframe').element_handle().content_frame()
            frame.wait_for_function('ready && clock?.kind==="audio" && time>0.15')
            first=frame.evaluate("()=>({time, drift:Math.abs(audio.currentTime-time)})")
            assert first['drift'] < .16, first
            assert page.evaluate('bench.music.suspensions===1 && bench.music.active?.audio.paused!==false')
            frame.click('#play')
            assert frame.evaluate('audio.paused && !clock'),frame.evaluate('()=>({time,duration,playing:!!frame,clock:clock?.kind,state:audio.readyState})')
            frame.evaluate("range.value=1;range.dispatchEvent(new Event('input'))")
            assert frame.evaluate('time===1')
            frame.click('#play')
            frame.wait_for_function('clock?.kind==="audio" && time>1.08')
            resumed=frame.evaluate('Math.abs(audio.currentTime-time)')
            assert resumed < .16, resumed
            frame.wait_for_selector('#continue')
            held=frame.evaluate('time===duration && audio.paused')
            assert held and page.evaluate('bench.count===0')
            frame.click('#again')
            frame.wait_for_function('clock?.kind==="audio" && time>0.08 && time<1')
            replayed=frame.evaluate('Math.abs(audio.currentTime-time)')
            assert replayed < .16, replayed
            # A renderer stall must not silently play through the performance.
            frame.evaluate('audio.pause()')
            frozen=frame.evaluate('time')
            page.wait_for_timeout(500)
            assert frame.evaluate('time')==frozen
            frame.wait_for_function("""document.querySelector("#career-audio-status").dataset.audioState==="stalled" """,timeout=5000)
            assert frame.evaluate('time')==frozen
            frame.click('#career-watch-silent')
            frame.wait_for_function('clock?.kind==="silent" && time>'+str(frozen),timeout=3200)
            frame.wait_for_selector('#continue')
            frame.click('#continue')
            assert page.evaluate('bench.count===1 && bench.music.suspensions===0')
            original=page.evaluate('''() => {
              window.careerPlayNative = HTMLMediaElement.prototype.play;
              let blocked=false;
              HTMLMediaElement.prototype.play = function(){
                if(!blocked && 'careerAnimationAudio' in this.dataset){
                  blocked=true;window.blockedElement=this;
                  return Promise.reject(new DOMException('test policy rejection','NotAllowedError'));
                }
                return careerPlayNative.call(this);
              };
              return true;
            }''')
            assert original
            page.click('#run')
            frame=page.locator('.career-animation-layer iframe').element_handle().content_frame()
            frame.wait_for_function('''document.querySelector('#career-audio-status').dataset.audioState==='blocked' ''')
            assert frame.evaluate('time===clipStart && !clock && audio===parent.blockedElement')
            frame.click('#play')
            frame.wait_for_function('clock?.kind==="audio" && time>0.15')
            page.get_by_role('button',name='略過動畫',exact=True).click()
            assert page.evaluate('bench.count===2 && bench.music.suspensions===0 && blockedElement.paused')
            page.evaluate('bench.music.setEnabled(false)')
            page.click('#run')
            frame=page.locator('.career-animation-layer iframe').element_handle().content_frame()
            frame.wait_for_function('clock?.kind==="silent" && time>0.15')
            assert frame.evaluate('audio===parent.blockedElement && audio.paused')
            page.get_by_role('button',name='略過動畫',exact=True).click()
            assert page.evaluate('bench.count===3 && !bench.music.settings.enabled && blockedElement.paused')
            assert not errors and not responses,(errors,responses)
            print(json.dumps({'chromium':browser.version,'viewport':[width,height],
             'audioLeadInDeltaSeconds':round(first['drift'],5),'resumeDeltaSeconds':round(resumed,5),
             'replayDeltaSeconds':round(replayed,5),'pauseSeekReplayCompleted':True,
             'forcedStallHeldUntilExplicitSilentChoice':True,'finalFrameManuallyContinuedOnce':True,'injectedNotAllowedHeldFirstFrameUntilTrustedClick':True,'hostMediaReused':True,'mutedSettingPreserved':True}),flush=True)
            context.close()
        browser.close()
finally:
    server.shutdown()
