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
parser.add_argument('--trace-before', action='store_true', help='Trace the old lifecycle on isolated desktop only')
args = parser.parse_args()
base = args.base.rstrip('/')
site = urlsplit(base)
assert site.hostname in {'127.0.0.1', 'localhost'} or base == 'https://franksky1207.github.io/teacher-hell'
KEYS = ['school','conflict','serious','home','playful','touching','absurd']
SIZES = [(1280,720),(1024,768),(390,844)]

PROBE = """(()=>{
 const audi=[]; const contexts=[];const gates=[];const wired=new Set();const life=[];let doubleSource=0, peak=0, peakWired=0;
 const nativeAudio=window.Audio;
 window.Audio=new Proxy(nativeAudio,{construct(t,args,nt){
   const a=Reflect.construct(t,args,nt);const rec={a,loads:0};audi.push(rec);
   const start=a.play.bind(a);
   a.play=(...args)=>{life.push(['play',a.getAttribute('src')?.split('/').pop(),performance.now()]);return start(...args);};
   a.addEventListener('loadstart',()=>rec.loads++);
   a.addEventListener('playing',()=>{peak=Math.max(peak,audi.filter(v=>!v.a.paused&&v.a.getAttribute('src')).length);});
   return a;
 }});
 const AC=window.AudioContext;const wrapped=new WeakSet();let analyser;
 window.AudioContext=new Proxy(AC,{construct(t,args,nt){
   const c=Reflect.construct(t,args,nt);contexts.push(c);
   for(const name of ['suspend','resume','close']){
    const original=c[name].bind(c);
    c[name]=(...args)=>{
     life.push([name,c.state,performance.now()]);
     const pending=original(...args);
     void pending.then(()=>life.push([name+':settled',c.state,performance.now()]),()=>{});
     return pending;
    };
   }
   const source=c.createMediaElementSource.bind(c);
   c.createMediaElementSource=a=>{if(wrapped.has(a))doubleSource++;wrapped.add(a);return source(a);};
   const make=c.createGain.bind(c);
   c.createGain=()=>{
    const gain=make();const connect=gain.connect.bind(gain),disconnect=gain.disconnect.bind(gain);
    gates.push(gain);
    gain.connect=(node,...rest)=>{
      wired.add(gain);peakWired=Math.max(peakWired,wired.size);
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
   wired:wired.size,duplicate:doubleSource,peak,peakWired}),
  events:()=>life.slice(),
  rms:()=>{if(!analyser)return null;const b=new Float32Array(analyser.fftSize);
    analyser.getFloatTimeDomainData(b);return Math.sqrt(b.reduce((s,v)=>s+v*v,0)/b.length);},
  seekEnd:()=>{const a=audi.find(({a})=>!a.paused&&a.getAttribute('src')).a;a.currentTime=a.duration-.18;}
 };
})()"""


def graph_live(p,key,min_rms=.00006):
    expected={'key':key+'.ogg','threshold':min_rms}
    p.wait_for_function("""check=>{
      const s=audioProbe.snapshot();
      const ch=s.nodes[0];
      return s.contexts.length===1 && s.contexts[0]==='running' && s.wired===2 &&
        s.nodes.length===1 && ch.key===check.key && !ch.paused && ch.ready>=2 &&
        Number.isFinite(ch.duration) && ch.time>.11 && (check.threshold===0 || audioProbe.rms()>check.threshold);
    }""",arg=expected,timeout=12000)
    a=p.evaluate("audioProbe.snapshot().nodes[0].time")
    p.wait_for_function("t=>audioProbe.snapshot().nodes[0]?.time>t+.04",arg=a,timeout=4000)

def lifecycle_calls(p,start):
    return [e for e in p.evaluate("audioProbe.events()")[start:] if e[0] in {'suspend','resume','close'}]

def diagnose_before(browser):
    assert site.hostname in {'127.0.0.1','localhost'}
    c=browser.new_context()
    p=c.new_page()
    p.add_init_script(PROBE)
    assert p.goto(base+'/audio-test/').ok
    expect(p.locator('#track option')).to_have_count(7)
    p.locator('[name=mode][value=gain]').click()
    p.locator('#play').click()
    graph_live(p,'school')
    traces=[]
    for step,key in [('next','conflict'),('previous','school'),('select','absurd')]:
        i=p.evaluate("audioProbe.events().length")
        if step=='select':p.locator('#track').select_option('6')
        else:p.locator('#'+step).click()
        graph_live(p,key)
        events=p.evaluate("audioProbe.events()")[i:]
        names=[e[0] for e in events]
        assert names[:3]==['suspend','resume','play'],events
        traces.append({'control':step,'key':key,'events':events,'digitalOutputNonZero':True})
    c.close()
    return traces

def ordinary_switches(p,click):
    l=p.locator
    click('[data-volume="50"]')
    l('#track').select_option('0')
    graph_live(p,'school')
    start=p.evaluate("audioProbe.events().length")
    index=0
    checked=[]
    for button,sign in [('next',1),('previous',-1)]:
        for _ in range(21):
            index=(index+sign)%7
            click('#'+button)
            graph_live(p,KEYS[index])
            checked.append(button)
    # Deterministic, non-sequential dropdown coverage across all seven.
    for x in [3,1,6,2,5,4,0]:
        l('#track').select_option(str(x))
        graph_live(p,KEYS[x])
        index=x
    for percent in [10,50,100,0]:
        click('[data-volume="%d"]'%percent)
        index=(index+1)%7
        click('#next')
        graph_live(p,KEYS[index],0 if percent==0 else .00006)
        if percent==0:
            p.wait_for_function("audioProbe.rms()<1e-6")
        else:
            p.wait_for_function("v=>Math.abs(audioProbe.snapshot().gains[0]-v)<.00001",arg=percent/100)
    click('[data-volume="50"]')
    graph_live(p,KEYS[index])
    # Already unlocked from trusted input; rapid repeat deliberately occurs
    # before earlier play promises settle. The last physical action still wins.
    p.evaluate("""async()=>{const n=document.querySelector('#next');
      for(let i=0;i<24;i++){n.click();await new Promise(r=>setTimeout(r,35));}
    }""")
    index=(index+24)%7
    graph_live(p,KEYS[index])
    assert lifecycle_calls(p,start)==[],lifecycle_calls(p,start)
    click('#pause')
    assert p.evaluate("audioProbe.snapshot().nodes[0].paused")
    click('#play')
    graph_live(p,KEYS[index])
    click('#stop')
    # Restart immediately on the next gesture, including if suspend is queued.
    click('#play')
    graph_live(p,KEYS[index])
    click('#next')
    index=(index+1)%7
    graph_live(p,KEYS[index])
    for _ in range(2):
        click('[name=mode][value=native]')
        assert not p.evaluate("audioProbe.snapshot().nodes")
        click('#play')
        p.wait_for_function("""()=>audioProbe.snapshot().nodes[0]?.time>.10""")
        click('[name=mode][value=gain]')
        click('#play')
        graph_live(p,KEYS[index])
        click('#previous')
        index=(index-1)%7
        graph_live(p,KEYS[index])
    l('#track').select_option('6')
    graph_live(p,'absurd')
    return {'next':checked.count('next'),'previous':checked.count('previous'),'dropdown':7,
            'rapid':24,'volumes':[10,50,100,0],'ordinaryContextCalls':0,
            'pauseResume':True,'stopRestart':True,'modeRoundTrips':2}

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
    l('#volume').press('Home')
    l('#volume').press('ArrowRight')
    expect(l('#percent')).to_have_text('1%')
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
 ordinary=ordinary_switches(p,click)
 # Complete a real seven-track transition cycle and inspect the audio graph.
 fade_rows=[]
 for i in range(7):
  click('#crossfade')
  p.wait_for_function('audioProbe.snapshot().nodes.length===2 && audioProbe.snapshot().gains.length===3 && [...audioProbe.snapshot().gains.slice(1)].every(x=>x>.035&&x<.965)',timeout=16000)
  halfway=snap()
  assert sum(halfway['gains'][1:])<=1.03 and halfway['gains'][0]==.5
  p.wait_for_function('audioProbe.snapshot().nodes.length===1 && audioProbe.snapshot().gains.length===2',timeout=8000)
  graph_live(p,KEYS[i])
  fade_rows.append(halfway['gains'][1:])
 l('#track').select_option('6')
 graph_live(p,'absurd')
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
 assert snap()['peak']<=2 and snap()['peakWired']<=3 and snap()['duplicate']==0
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
   'sevenFadeSamples':fade_rows,'maxPlaying':halfway['peak'],'zeroOutputMeasured':True,'BMode':ordinary}

with sync_playwright() as pw:
 opts={'proxy':{'server':os.environ['HTTPS_PROXY']}} if args.proxy else {}
 browser=pw.chromium.launch(executable_path=args.chromium,args=['--no-sandbox','--disable-dev-shm-usage','--autoplay-policy=user-gesture-required'],**opts)
 print(json.dumps({'chromium':browser.version,'base':base}),flush=True)
 if args.trace_before:
  print(json.dumps({'before':diagnose_before(browser)},ensure_ascii=False),flush=True)
 else:
  for w,h in SIZES:
   print(json.dumps(suite(browser,w,h),ensure_ascii=False),flush=True)
