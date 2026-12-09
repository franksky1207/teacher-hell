"""Isolated Chromium + native IndexedDB, using authentic 20-E v3 saves.

First: npm run build; FAILURE_FILE=/tmp/20e-failed.json node scripts/verify-20e-failure.mjs
Then: python scripts/verify-20e-special-avg-browser.py /tmp/20e-failed.json
Transfer variant: pass avg-out-page0.json.gz or avg-in-page0.json.gz from the
real timeline fixture (CAPTURE_AVG=1) and --kind out or --kind in.
Requires Python Playwright Chromium, or set CHROMIUM_BIN to an installed executable.
"""
import argparse,functools,hashlib,http.server,threading,json,os,sys
from pathlib import Path
from playwright.sync_api import sync_playwright
parser=argparse.ArgumentParser(description=__doc__)
parser.add_argument('fixture',type=Path)
parser.add_argument('--kind',choices=('failure','out','in'),default='failure')
parser.add_argument('--width',type=int,choices=(390,1280),default=1280)
parser.add_argument('--build',type=Path,default=Path('dist'))
args=parser.parse_args()
fixture=args.fixture.read_bytes()
class Quiet(http.server.SimpleHTTPRequestHandler):
 def log_message(self,*a): pass
 def do_GET(self):
  if self.path!='/__20e_fixture.json': return super().do_GET()
  self.send_response(200)
  self.send_header('Content-Type','application/json')
  if args.fixture.suffix=='.gz': self.send_header('Content-Encoding','gzip')
  self.send_header('Content-Length',str(len(fixture)))
  self.end_headers()
  self.wfile.write(fixture)
server=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Quiet,directory=args.build))
threading.Thread(target=server.serve_forever,daemon=True).start()
# Send save bytes directly from the isolated localhost server to the worker.
# CDP need only transfer small assertions, not two copies of the entire save.
call='''async input=>{
 const data=input.importFixture?{slot:1,import:await (await fetch('/__20e_fixture.json')).blob(),expectedToken:null}:input;
 return new Promise((resolve,reject)=>{
  const w=new Worker('./web/progress-worker.js',{type:'module'});
  w.onmessage=async ({data})=>{
   w.terminate();
   try {
    if(!data.blob)return resolve(data.record?{ok:data.ok,token:data.record.token}:data);
    const {world,opening}=JSON.parse(await data.blob.text());
    const [{pendingPhase20Avg},{seatNumbers},{studentArtForActor},{formalNpcValue,formalNpcPersonalCodes,TOWARD_TEACHER_CODES},{retrySemester}]
     =await Promise.all([import('/src/runtime/phase20-avg-state.js'),import('/src/runtime/seats.js'),
       import('/web/story-scene.js'),import('/src/world/story-value-contract.js'),import('/src/runtime/retry-checkpoint.js')]);
    const key='teacher-hell/world',r=world.extensions[key], n=world.numeric.evolution.world, rg=n.registry;
    const active=pendingPhase20Avg(world), source=r.history.find(h=>h.id===input.sourceId)??active?.source;
    const kind=input.kind;
    const finish=r.history.filter(h=>h.type==='phase20-avg-finish'&&h.data.sourceId===source?.id);
    const issued=kind==='out'?finish[0]?.operationId:source?.operationId;
    const school=source&&kind!=='failure'?r.history.filter(h=>h.operationId===issued&&h.type==='school'&&
     h.data.change.type===(kind==='out'?'school-leave':'school-enroll')):[];
    const id=kind==='out'?source?.data.personId:kind==='in'?
     rg.enrollments.find(e=>e.reason===school[0]?.data.basisFactId&&e.from===source?.at.date)?.personId:null;
    const seats=seatNumbers(rg,rg.homeClassId);
    const present=n.classroom.studentIds;
    const roster=Object.fromEntries(present.map(id=>[id,seats.get(id)]));
    const caregivers=id?n.careLinks.filter(l=>l.studentId===id).map(l=>l.caregiverId):[];
    const holder=(actor,k)=>[...formalNpcPersonalCodes(k).map(code=>formalNpcValue(n,actor,code,'personal')),
      ...TOWARD_TEACHER_CODES.map(code=>formalNpcValue(n,actor,code,'toward-teacher'))].length;
    const moves=r.history.filter(h=>h.type==='school-movement-check'&&h.data.direction===kind&&h.at.date===source?.at.date);
    const owners=r.commits;
    const command=id=>owners.find(c=>c.id===id);
    const retry=r.history.filter(h=>h.type==='retry'&&h.attemptId===world.identity.attemptId);
    const retryRequest=retry.length?JSON.parse(command(retry.at(-1).operationId).request):null;
    const fingerprint=async value=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',
      new TextEncoder().encode(JSON.stringify(value)))),byte=>byte.toString(16).padStart(2,'0')).join('');
    resolve({position:world.position,revision:r.revision,identity:world.identity,active:active?{id:active.id,kind:active.kind,page:active.page}:null,
     source:source?{id:source.id,date:source.at.date,gender:source.data.gender}:null,
     movementChecks:moves.length,schoolCount:school.length,id,roster,seat:seats.get(id),
     portrait:id?studentArtForActor(rg,id):null,name:id?rg.profiles[id].displayName:null,
     enrollment:id?rg.enrollments.filter(e=>e.personId===id&&e.classId===rg.homeClassId):[],
     caregivers,studentCodes:id&&kind==='in'?holder(id,'student'):null,
     caregiverCodes:kind==='in'?caregivers.map(person=>holder(person,'caregiver')):[],
     failures:r.history.filter(h=>h.type==='annual-failure').map(h=>h.id),retryCount:retry.length,
     retry:retryRequest?{attemptId:retryRequest.attemptId,seeds:retryRequest.seeds,...retryRequest.authorization}:null,
     finishCount:finish.length,finishNumericReceipts:finish.length?command(finish[0].operationId).numericReceiptIds:[],finishRequest:finish.length?JSON.parse(command(finish[0].operationId).request):null,
     pagesRead:r.history.filter(h=>h.type==='phase20-avg-page'&&h.data.sourceId===source?.id).map(h=>h.data.page),
     abilities:n.player.abilities,states:n.teacherStates,semester:retrySemester(world),openingSemester:retrySemester(opening),openingHash:await fingerprint(opening),openingPosition:opening.position,
     openingWorldMatches:JSON.stringify(n)===JSON.stringify(opening.numeric.evolution.world),
     openingRandomMatches:JSON.stringify(world.random)===JSON.stringify(opening.random)&&
      JSON.stringify(world.numeric.random)===JSON.stringify(opening.numeric.random),
     openingHistoryMatches:JSON.stringify(r.history.slice(0,opening.extensions[key].history.length))===JSON.stringify(opening.extensions[key].history),
     storyCount:r.history.filter(h=>['tg-career-draw','p-career-draw','p-career-complete','p-career-h4-draw'].includes(h.type)).length});
   }catch(error){reject(error.message);}
  };
  w.onerror=e=>reject(e.message);w.postMessage(data);
 });
}'''
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.environ.get('CHROMIUM_BIN'),args=['--no-sandbox','--disable-dev-shm-usage'])
 page=b.new_page(viewport={'width':args.width,'height':844 if args.width==390 else 800}, is_mobile=args.width==390, has_touch=args.width==390); errors=[];page.on('pageerror',lambda e:errors.append(str(e)));page.on('dialog',lambda d:d.accept() if d.type=='confirm' else (errors.append(d.message),d.dismiss()))
 page.set_default_timeout(90000)
 page.goto(f'http://127.0.0.1:{server.server_port}/')
 assert page.evaluate(call,{'importFixture':True})['ok']
 def act(a): page.locator(f'[data-action="{a}"]').click()
 def show(i):
  page.get_by_text(f'{i}／10',exact=True).wait_for()
  root=page.locator('#app[data-scene-asset="ready"]')
  root.wait_for()
  if args.kind=='failure':
   scene='school-classroom-dusk' if i<=5 else 'school-teachers-office-day'
  elif args.kind=='out':
   scene='school-classroom-day' if i<=6 else 'school-classroom-dusk'
  else: scene='school-classroom-day'
  assert scene in root.get_attribute('style')
  art=page.locator('.story-actor--art-ready')
  if (args.kind=='out' and 4<=i<=6) or (args.kind=='in' and 4<=i<=10):
   art.wait_for()
   assert art.count()==1
  else: assert page.locator('canvas[data-story-portrait]').count()==0
 def flip(a): page.locator(f'[data-story-action="{a}"]').click()
 def probe(source=None):
  return page.evaluate(call,{'slot':1,'export':True,'kind':args.kind,'sourceId':source})
 def returned_to_career():
  page.locator('main.game[data-revision]:not([data-phase20-avg]) [data-action="calendar"]').wait_for()
  page.wait_for_function("""()=>!document.querySelector('[data-p-career-auto], .operation-status')
    &&!document.querySelector('[data-action="p-career-retry-auto"]')""")
 def repeat(payload):
  token=page.evaluate(call,{'slot':1,'summary':True})['token']
  response=page.evaluate(call,{'slot':1,**payload,'expectedToken':token})
  assert response['ok'] and response['token']==token, response
 act('continue');show(1)
 before=probe()
 source=before['source']['id']
 assert before['active']=={'kind':args.kind,'id':source,'page':0}
 title={'out':'空下來的座位','in':'新的名字','failure':'未能走完的學期'}[args.kind]
 page.get_by_role('heading',name=title,exact=True).wait_for()
 identity=page.locator('[data-phase20-avg] > header p')
 if args.kind=='out': assert '座號' in identity.inner_text()
 if args.kind=='in': assert identity.count()==0
 while page.get_by_text('4／10',exact=True).count()==0:
  current=int(page.locator('.story-page-number').inner_text().split('／')[0]);flip('next');show(current+1)
 if args.kind=='in':
  assert '新同學介紹' in identity.inner_text() and '新座號：' in identity.inner_text()
 if args.kind!='failure':
  assert before['name'] in identity.inner_text() and str(before['seat']) in identity.inner_text()
  assert page.locator('canvas[data-story-portrait]').get_attribute('data-story-portrait')==before['portrait']
 page.reload();act('continue');show(4)
 middle=probe(source)
 print(f'{args.kind} {args.width}: reloaded page 4',file=sys.stderr,flush=True)
 assert middle['active']=={'kind':args.kind,'id':source,'page':3}
 assert middle['openingHash']==before['openingHash'] and middle['states']==before['states']
 flip('previous');show(3)
 for i in range(4,11):flip('next');show(i)
 flip('finish')
 print(f'{args.kind} {args.width}: completed page 10; validating saved result',file=sys.stderr,flush=True)
 evidence={'chromium':b.version,'kind':args.kind,'width':args.width,'fixtureSha256':hashlib.sha256(fixture).hexdigest(),
           'pages':10,'reloadAt':4,'previous':True}
 def finished(d):
  assert d['active'] is None and d['finishCount']==1 and d['pagesRead']==[1,2,3,2,3,4,5,6,7,8,9],d
  assert d['openingHash']==before['openingHash'] or args.kind=='out'
  assert d['finishNumericReceipts']==[] and d['states']==before['states'] and d['abilities']==before['abilities']
  assert d['position']==before['position'] and d['identity']==before['identity']
  # No general time advance: only an ordinary day-start draw may occur on
  # the first rendered live game screen, outside the AVG finish command.
  assert d['storyCount']>=before['storyCount']
 if args.kind=='failure':
  def failure_screen():
   page.get_by_role('heading',name='本學期未能完成',exact=True).wait_for()
   zero_names=[name for name,v in before['states'].items() if v==0]
   assert zero_names
   page.get_by_text('歸零項目：'+'、'.join(zero_names),exact=True).wait_for()
   assert page.locator('main[data-phase20-avg]').count()==0
  failure_screen();done=probe(source);finished(done)
  assert before['failures']==done['failures'] and done['failures'].count(source)==1
  act('home');act('continue');failure_screen();assert probe(source)==done
  page.reload();act('continue');failure_screen();assert probe(source)==done
  repeat({'request':done['finishRequest']});assert probe(source)==done
  act('phase20-retry');returned_to_career()
  retry=probe(source)
  assert retry['identity']['careerId']==before['identity']['careerId']
  assert retry['identity']['attemptId']!=before['identity']['attemptId']
  assert retry['position']==before['openingPosition'] and retry['openingHash']==before['openingHash']
  assert retry['openingWorldMatches'] and retry['openingRandomMatches'] and retry['openingHistoryMatches']
  assert retry['active'] is None and not retry['failures'] and retry['retryCount']==1
  page.reload();act('continue');returned_to_career();assert probe(source)==retry
  repeat({'retry':retry['retry']});assert probe(source)==retry
  evidence.update(homeRetained=True,retryRestored=retry['position']['date'],
   restoredWorld=True,restoredStates=retry['states'],openingUnchanged=True,duplicateRetryUnchanged=True)
 else:
  returned_to_career();done=probe(source);finished(done)
  id=before['id']
  assert done['id']==id and done['movementChecks']==done['schoolCount']==1
  assert done['portrait']==before['portrait'] and done['seat']==before['seat'] and done['name']==before['name']
  if args.kind=='out':
   assert before['schoolCount']==0 and id in before['roster'] and id not in done['roster']
   assert done['roster']=={k:v for k,v in before['roster'].items() if k!=id}
   assert before['seat'] not in done['roster'].values()
   assert len(done['enrollment'])==1 and done['enrollment'][0]['status']=='transferred-out'
   assert done['enrollment'][0]['until']==done['source']['date']
   assert done['openingSemester']==done['semester']
   if done['semester']!=before['semester']: # winter advances the opening
    assert done['openingHash']!=before['openingHash']
    assert done['openingPosition']==done['position'] and done['openingHistoryMatches']
   else:
    assert done['openingHash']==before['openingHash']
  else:
   assert before['schoolCount']==1 and done['roster']==before['roster'] and id in done['roster']
   assert done['seat']>=41 and done['roster'][id]==done['seat']
   assert len(done['enrollment'])==1 and done['enrollment'][0]['status']=='enrolled'
   assert done['enrollment'][0]['from']==done['source']['date'] and done['enrollment'][0]['until'] is None
   assert done['portrait'] in {'male':{'student-041','student-042'},'female':{'student-043','student-044'}}[done['source']['gender']]
   assert done['studentCodes']==48 and done['caregivers']==before['caregivers'] and done['caregivers']
   assert all(count==46 for count in done['caregiverCodes'])
  page.reload();act('continue');returned_to_career();assert probe(source)==done
  repeat({'request':done['finishRequest']});assert probe(source)==done
  evidence.update(completed=True,reloadAfterComplete=True,date=done['position']['date'],
   seat=done['seat'],activeClassCount=len(done['roster']),portrait=done['portrait'])
 assert not errors,errors
 evidence.update(duplicateFinishUnchanged=True,returnedToFormalCareer=True)
 print(json.dumps(evidence,ensure_ascii=False))
 b.close()
server.shutdown()
