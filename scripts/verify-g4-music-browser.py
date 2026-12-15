"""G4 formal MusicPlayer: real Studio controls, audio and graph, no game data."""
import argparse
import json
import os
from playwright.sync_api import sync_playwright, expect

parser=argparse.ArgumentParser()
parser.add_argument('base')
parser.add_argument('chromium')
parser.add_argument('--proxy', action='store_true')
args=parser.parse_args()
keys='school conflict serious home playful touching absurd'.split()
probe=r'''(()=>{
 const cs=[],elements=[],gates=[]; let resumes=0,suspends=0,maximum=0;
 const AC=window.AudioContext, A=window.Audio;
 window.Audio=new Proxy(A,{construct(T,args,n){const a=Reflect.construct(T,args,n);elements.push(a);return a;}});
 window.AudioContext=new Proxy(AC,{construct(T,args,n){
  const c=Reflect.construct(T,args,n);cs.push(c);
  for(const [name,notify] of [['resume',()=>resumes++],['suspend',()=>suspends++]]){
   const run=c[name].bind(c);c[name]=(...args)=>{notify();return run(...args)};
  }
  const create=c.createGain.bind(c);
  c.createGain=()=>{
   const g=create(), connect=g.connect.bind(g), disconnect=g.disconnect.bind(g), state={g,connected:false};gates.push(state);
   g.connect=(dest,...args)=>{const result=connect(dest,...args);if(dest===c.destination){state.connected=true;maximum=Math.max(maximum,gates.filter(x=>x.connected).length);state.tap=c.createAnalyser();state.tap.fftSize=1024;connect(state.tap);}return result;};
   g.disconnect=(...args)=>{state.connected=false;return disconnect(...args);};return g;
  };return c;
 }});
 window.audioProof=()=>{
  const gs=gates.filter(x=>x.connected), playing=elements.filter(a=>a.getAttribute('src')&&!a.paused);
  return {state:cs.map(c=>c.state),resumes,suspends,maximum,gains:gs.map(x=>x.g.gain.value),rms:gs.map(x=>{const v=new Float32Array(x.tap.fftSize);x.tap.getFloatTimeDomainData(v);return Math.sqrt(v.reduce((s,a)=>s+a*a,0)/v.length)}),playing:playing.map(a=>({time:a.currentTime,duration:a.duration,src:a.currentSrc}))};
 };
})()'''
with sync_playwright() as pw:
 options={'proxy':{'server':os.environ['HTTPS_PROXY']}} if args.proxy else {}
 browser=pw.chromium.launch(executable_path=args.chromium,args=['--no-sandbox','--disable-dev-shm-usage','--autoplay-policy=user-gesture-required'],**options)
 page=browser.new_page()
 errors=[]
 urls=[]
 page.on('pageerror',lambda e:errors.append(str(e)))
 page.on('response',lambda r:urls.append(r.url) if r.ok and r.url.endswith('.ogg') else None)
 page.add_init_script(probe)
 assert page.goto(args.base.rstrip('/')+'/studio/').ok
 expect(page.locator('[data-art-preview-category]')).to_be_visible(timeout=65000)
 music=page.locator('[data-studio-tab=music]');expect(music).to_be_visible()
 assert page.evaluate('audioProof().state.length')==0
 music.click()
 page.wait_for_function('audioProof().state[0]==="running"')
 page.locator('[data-music-expand]').click()
 slider=page.locator('[data-music-volume]')
 slider.press('Home')
 page.wait_for_function('audioProof().gains.length>=1&&audioProof().gains.every(v=>v===0)&&audioProof().rms.every(v=>v<1e-6)')
 slider.evaluate("e=>{e.value='50';e.dispatchEvent(new Event('input',{bubbles:true}));}")
 page.wait_for_function('audioProof().rms.some(v=>v>.001)')
 start=page.evaluate('audioProof()')
 for k in keys:
  control=page.locator(f'[data-action="music-preview-track:{k}"]')
  control.click()
  expect(control).to_have_class('music-preview__active')
  page.wait_for_function('k=>{const a=audioProof();return a.playing.length===1&&a.playing[0].time>.10&&a.playing[0].duration>1&&a.playing[0].src.endsWith("/"+k+".ogg")&&a.gains.length===1&&a.rms[0]>.00005}',arg=k,timeout=18000)
  assert page.evaluate('audioProof().state')==['running']
 page.evaluate("""ks=>ks.forEach(k=>document.querySelector('[data-action="music-preview-track:'+k+'"]').click())""",keys)
 page.wait_for_function('audioProof().gains.length===1&&audioProof().playing.length===1&&audioProof().playing[0].src.endsWith("/absurd.ogg")')
 after=page.evaluate('audioProof()')
 assert after['suspends']==start['suspends'] and after['resumes']==start['resumes']
 toggle=page.locator('[data-music-toggle]')
 toggle.click();page.wait_for_function('audioProof().playing.length===0')
 toggle.click();page.wait_for_function('audioProof().playing.length===1')
 expect(slider).to_have_value('50')
 gallery=page.locator('#studio-tab-animations')
 for _ in range(2):
  gallery.click()
  expect(toggle).to_be_hidden()
  page.wait_for_function('audioProof().playing.length===0')
  music.click()
  expect(toggle).to_be_visible()
  page.wait_for_function('audioProof().playing.length===1')
 assert page.evaluate("localStorage.getItem('teacher-hell:music:v1')") is None
 assert not errors,errors
 assert set(k+'.ogg' for k in keys)<=set(v.rsplit('/',1)[-1] for v in urls),urls
 print(json.dumps({'chromium':browser.version,'studioTracks':keys,'digitalMuteAndOutput':True,'switchContextCalls':0,'galleryRestoredTwice':True,'iosDevice':False,'last':page.evaluate('audioProof()')},ensure_ascii=False))
