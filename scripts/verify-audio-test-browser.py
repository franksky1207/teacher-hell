"""Real Chromium audio regression for the isolated audio-test page."""
import argparse
import json
import os
from urllib.parse import urlsplit

from playwright.sync_api import expect, sync_playwright

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument('base')
parser.add_argument('chromium')
parser.add_argument('--proxy', action='store_true')
args = parser.parse_args()
base = args.base.rstrip('/')
site = urlsplit(base)
assert site.hostname in {'127.0.0.1', 'localhost'} or base == 'https://franksky1207.github.io/teacher-hell'
KEYS = ['school','conflict','serious','home','playful','touching','absurd']
SIZES = [(1280,720),(1024,768),(390,844)]

PROBE = """(()=>{
 const audi=[]; const contexts=[];const gates=[];const wired=new Set();let doubleSource=0, peak=0;
 const nativeAudio=window.Audio;
 window.Audio=new Proxy(nativeAudio,{construct(t,args,nt){
   const a=Reflect.construct(t,args,nt);const rec={a,loads:0};audi.push(rec);
   a.addEventListener('loadstart',()=>rec.loads++);
   a.addEventListener('playing',()=>{peak=Math.max(peak,audi.filter(v=>!v.a.paused&&v.a.getAttribute('src')).length);});
   return a;
 }});
 const AC=window.AudioContext;const wrapped=new WeakSet();let analyser;
 window.AudioContext=new Proxy(AC,{construct(t,args,nt){
   const c=Reflect.construct(t,args,nt);contexts.push(c);
   const source=c.createMediaElementSource.bind(c);
   c.createMediaElementSource=a=>{if(wrapped.has(a))doubleSource++;wrapped.add(a);return source(a);};
   const make=c.createGain.bind(c);
   c.createGain=()=>{
    const gain=make();const connect=gain.connect.bind(gain),disconnect=gain.disconnect.bind(gain);
    gates.push(gain);
    gain.connect=(node,...rest)=>{
      wired.add(gain);
      const out=connect(node,...rest);
      if(node===c.destination){
       analyser=c.createAnalyser();analyser.fftSize=1024;connect(analyser);
      }
      return out;
    };
    gain.disconnect=(...args)=>{wired.delete(gain);return disconnect(...args);};
    return gain;
   };
   return c;
 }});
 window.audioProbe={
  snapshot:()=>({nodes:audi.filter(({a})=>a.getAttribute('src')).map(({a,loads})=>({
   key:a.currentSrc.split('/').pop(),time:a.currentTime,ready:a.readyState,duration:a.duration,
   paused:a.paused,loop:a.loop,muted:a.muted,volume:a.volume,loads
  })),created:audi.length,contexts:contexts.map(c=>c.state),gains:gates.filter(g=>wired.has(g)).map(g=>g.gain.value),
   wired:wired.size,duplicate:doubleSource,peak}),
  rms:()=>{if(!analyser)return null;const b=new Float32Array(analyser.fftSize);
    analyser.getFloatTimeDomainData(b);return Math.sqrt(b.reduce((s,v)=>s+v*v,0)/b.length);},
  seekEnd:()=>{const a=audi.find(({a})=>!a.paused&&a.getAttribute('src')).a;a.currentTime=a.duration-.18;}
 };
})()"""

def suite(browser,w,h):
 ctx=browser.new_context(viewport={'width':w,'height':h},is_mobile=w==390,has_touch=w<=1024)
 p=ctx.new_page()
 p.set_default_timeout(18000)
 errors, failed, media = [], [], set()
 p.on('pageerror', lambda fault:errors.append(str(fault)))
 def response(r):
  if r.url.endswith('.ogg') and r.ok:media.add(urlsplit(r.url).path.rsplit('/',1)[-1])
  if r.status>=400 and r.request.resource_type in {'media','script','stylesheet'}:failed.append((r.status,r.url))
 p.on('response',response)
 p.add_init_script(PROBE)
 assert p.goto(base+'/audio-test/',wait_until='domcontentloaded').status==200
 l=p.locator
 expect(l('#track option')).to_have_count(7)
 assert l('#track option').evaluate_all('o=>o.map(e=>e.textContent.split("｜")[1])')==[
  'Good Morning','Tension','Unsolved Investigation','Forget Me Not','Happy Adventure','First Light Particles','Wacky Wobblings']
 snap=lambda:p.evaluate('audioProbe.snapshot()')
 assert snap()['created']==0 and snap()['contexts']==[]
 assert p.evaluate('document.documentElement.scrollWidth <= innerWidth+1')
 def click(selector):
  loc=l(selector)
  (loc.tap if w==390 else loc.click)()
 def alive(key):
  p.wait_for_function("""key=>audioProbe.snapshot().nodes.some(a=>a.key===key+'.ogg' &&
    !a.paused && a.ready>=2 && Number.isFinite(a.duration)&&a.time>.12)""",arg=key,timeout=18000)
 for mode in ('native','gain'):
  if mode=='gain':
   click('[name=mode][value=gain]')
   assert not snap()['nodes']
   expect(l('#active-mode')).to_contain_text('GainNode')
  for idx,key in enumerate(KEYS):
   l('#track').select_option(str(idx))
   if idx==0: click('#play')
   alive(key)
   assert len(snap()['nodes'])==1
   if idx==0:
    before=snap(); start=before['nodes'][0]['time']
    for val in (100,50,10,0):
     click('[data-volume="%d"]'%val)
     expect(l('#volume')).to_have_value(str(val))
     expect(l('#percent')).to_have_text(str(val)+'%')
     s=snap()
     assert s['created']==before['created'] and s['nodes'][0]['loads']==before['nodes'][0]['loads']
     if mode=='native':
      assert abs(s['nodes'][0]['volume']-val/100)<1e-5
      assert s['nodes'][0]['muted']==(val==0)
     else:
      assert s['contexts']==['running'] and s['wired']==2
      p.wait_for_function('v=>Math.abs(audioProbe.snapshot().gains[0]-v)<.00001',arg=val/100)
    if mode=='gain':
     p.wait_for_timeout(120)
     assert p.evaluate('audioProbe.rms()')<1e-6
    click('[data-volume="50"]')
    if mode=='gain':p.wait_for_function('audioProbe.rms()>.001',timeout=4000)
    assert snap()['nodes'][0]['time']>=start
    click('#pause')
    stable=snap()['nodes'][0]['time']
    p.wait_for_timeout(140)
    a=snap()['nodes'][0]
    assert a['paused'] and abs(a['time']-stable)<.025
    click('#play')
    p.wait_for_function('t=>audioProbe.snapshot().nodes[0].time>t+.08',arg=stable)
    assert snap()['nodes'][0]['loads']==before['nodes'][0]['loads']
    click('#loop');assert not snap()['nodes'][0]['loop']
    click('#loop');assert snap()['nodes'][0]['loop']
    p.evaluate('audioProbe.seekEnd()')
    p.wait_for_function('audioProbe.snapshot().nodes[0].time<1 && !audioProbe.snapshot().nodes[0].paused',timeout=5000)
    click('#enabled')
    assert snap()['nodes'][0]['paused']
    click('#enabled')
    assert snap()['nodes'][0]['paused']
    click('#play')
    alive(key)
 # Start a genuine, overlapping GainNode fade and sample the audio graph.
 click('#crossfade')
 p.wait_for_function('audioProbe.snapshot().nodes.length===2 && audioProbe.snapshot().gains.length===3 && [...audioProbe.snapshot().gains.slice(1)].every(x=>x>.06&&x<.94)',timeout=8000)
 halfway=snap()
 assert sum(halfway['gains'][1:])<=1.02 and halfway['gains'][0]==.5
 p.wait_for_function('audioProbe.snapshot().nodes.length===1 && audioProbe.snapshot().gains.length===2',timeout=8000)
 alive('school')
 # Two quick changes while the master is at zero must not create a blast or
 # leave an audio element playing. Button events run in the same frame.
 click('[data-volume="0"]')
 p.evaluate("""()=>{const b=document.querySelector('#crossfade');b.click();b.click();b.click();}""")
 p.wait_for_function("audioProbe.snapshot().nodes.length===1 && audioProbe.snapshot().gains.length===2 && audioProbe.snapshot().gains[0]===0",timeout=12000)
 alive('home')
 assert snap()['peak']<=2 and snap()['duplicate']==0
 assert p.evaluate('audioProbe.rms()')<1e-6
 click('#next');alive('playful')
 click('#previous');alive('home')
 # Switching back retires the source graph; the next Play is a new native
 # element, not an invalid attempt to detach an existing MediaElementSource.
 click('[name=mode][value=native]')
 assert snap()['nodes']==[] and snap()['wired']==1
 click('#play');alive('home')
 click('#stop')
 assert snap()['nodes']==[] and snap()['peak']<=2
 p.evaluate("dispatchEvent(new PageTransitionEvent('pagehide'))")
 p.wait_for_function("audioProbe.snapshot().contexts.every(x=>x==='closed') && audioProbe.snapshot().wired===0")
 assert not errors and not failed, [errors,failed]
 assert set(k+'.ogg' for k in KEYS)<=media, media
 assert p.reload(wait_until='domcontentloaded').ok
 expect(l('#track option')).to_have_count(7)
 assert snap()['created']==0
 ctx.close()
 return {'size':[w,h],'tracksPerMode':7,'realMediaHTTP':sorted(media),
   'sampledFadeGains':halfway['gains'][1:],'maxPlaying':halfway['peak'],'zeroOutputMeasured':True}

with sync_playwright() as pw:
 opts={'proxy':{'server':os.environ['HTTPS_PROXY']}} if args.proxy else {}
 browser=pw.chromium.launch(executable_path=args.chromium,args=['--no-sandbox','--disable-dev-shm-usage','--autoplay-policy=user-gesture-required'],**opts)
 print(json.dumps({'chromium':browser.version,'base':base}),flush=True)
 for w,h in SIZES:
  print(json.dumps(suite(browser,w,h),ensure_ascii=False),flush=True)
