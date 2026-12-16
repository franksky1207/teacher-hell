"""Local, disposable Chromium exercise of the actual player Worker and IndexedDB."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import json
import os
from pathlib import Path
from threading import Thread
from playwright.sync_api import sync_playwright

class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *_):
        pass

fixture = r"""async () => {
 const ok=(test,message)=>{if(!test)throw new Error(message);};
 const {createIntegratedDirectOpening}=await import('/src/runtime/opening.js');
 const {createDirectAbilityDraft}=await import('/src/player/direct-ability-draft.js');
 const {runtimeOf}=await import('/src/runtime/model.js');
 const {tgCareerDay}=await import('/src/runtime/tg-eligibility.js');
 const {nextProgression}=await import('/src/runtime/progression.js');
 const {tgCurrentCareerReservation,tgCareerStatus,tgDrawRecord}=await import('/src/runtime/tg-career-state.js');
 const {canonicalData}=await import('/src/changes/settlement.js');
 const {restoreSave}=await import('/src/storage/format.js');
 let worker;
 const create=()=>new Worker('/web/progress-worker.js',{type:'module'});
 const send=data=>new Promise((resolve,reject)=>{
  const w=worker,t=setTimeout(()=>reject(Error('Worker deadline')),16000);
  w.onmessage=e=>{clearTimeout(t);resolve(e.data);};
  w.onerror=e=>{clearTimeout(t);reject(Error(e.message));};
  w.postMessage(data);
 });
 const read=async (slot=1)=>{
  const r=await send({slot});ok(r.ok,r.message);return r.record;
 };
 const write=async (request,token)=>{
  return send({slot:1,request,expectedToken:token,storySourceBase:location.href});
 };
 const lock=w=>runtimeOf(w).history.filter(h=>h.type==='tg-career-draw');
 const opts={enableTGCareer:true};
 worker=create();
 let opening;
 for(let key=0;key<12&&!opening;key++){
  const w=createIntegratedDirectOpening({seed:1207,difficulty:'normal',subject:'國文',taipeiDate:'2026-12-13',
    careerKey:'a-v6-browser-'+key,teacherName:{surname:'許',givenName:'知禾'},abilityDraft:createDirectAbilityDraft(1207,'normal')});
  const proposal=tgDrawRecord(w);
  // Use a real multi-story day with at least one camp G to test both policies.
  const ordered=tgCareerDay(w).slots.map(s=>s.id);
  const [earliest]=proposal.selected.toSorted((a,b)=>ordered.indexOf(a.slotId)-ordered.indexOf(b.slotId));
  if(proposal.selected.length>1&&earliest?.type==='G')opening=w;
 }
 ok(opening,'no reproducible camp G sample');
 const init=await send({slot:1,initialize:opening});ok(init.ok,init.message);
 let row=await read(),next=nextProgression(row.payload.world,opts);
 if(!next.automaticTG){const pre=await write(next.request,row.token);ok(pre.ok,pre.message);row=await read();next=nextProgression(row.payload.world,opts);}
 const old=row.token,request=next.request;ok(next.automaticTG,'not a formal draw');
 const t=performance.now();
 const response=await write(request,old);ok(response.ok,response.message);
 const applied=await read();const writeReadMs=performance.now()-t;
 const draw=lock(applied.payload.world);
 ok(draw.length===1&&draw[0].data.version===6&&draw[0].data.selected.length>0,'not a populated v6 lock');
 worker.terminate();worker=create();
 const t2=performance.now();const cold=await read(),coldReadMs=performance.now()-t2;
 ok(canonicalData(cold.token)===canonicalData(applied.token)&&canonicalData(lock(cold.payload.world))===canonicalData(draw),'reload changed token or draw');
 const duplicate=await write(request,old);
 ok(duplicate.ok,duplicate.message);
 ok(canonicalData((await read()).token)===canonicalData(cold.token),'resend wrote a second time');
 const stale=await write({...request,id:'operation:["conflict"]'},old);
 ok(!stale.ok&&stale.code==='STALE','stale request did not fail');
 const redraw=await write({...request,id:'operation:["redraw"]',expectedRevision:runtimeOf(cold.payload.world).revision},cold.token);
 ok(!redraw.ok,'existing lock accepted a new draw');
 const exported=await send({slot:1,export:true,format:'json'});ok(exported.ok,exported.message);
 const txt=await exported.blob.text(),decoded=restoreSave(txt);
 ok(canonicalData(lock(decoded.world))===canonicalData(draw),'export changed v6 draw');
 for(const slot of [2,3])ok(!(await read(slot)).payload,'unrelated slot was populated');
 const copied=await send({slot:2,import:txt,expectedToken:null,confirmed:true});
 ok(copied.ok,copied.message);
 ok(canonicalData(lock((await read(2)).payload.world))===canonicalData(draw),'import changed selected receipt');
 let due=await read();
 for(let i=0;i<30&&!tgCurrentCareerReservation(due.payload.world);i++){
  const step=nextProgression(due.payload.world,opts);
  ok(step.request,'unopenable reservation or scheduled interruption: '+step.status);
  const a=await write(step.request,due.token);ok(a.ok,a.message);due=await read();
 }
 const current=tgCurrentCareerReservation(due.payload.world);
 ok(current?.type==='G','actual first camp G reservation never reached');
 const skipped=await write({...request,id:'operation:["skip-locked-slot"]',
 expectedRevision:runtimeOf(due.payload.world).revision,calendarContext:{kind:'routine'},
 operations:[{type:'finish-slot',completedActivityIds:[]}]},due.token);
 ok(!skipped.ok&&skipped.code==='TG_PRESENTATION_PENDING','protected story accepted a skip');
 ok(canonicalData(lock((await read()).payload.world))===canonicalData(draw),'lock mutated by next slots');
 const action=(row,tag,op)=>({...request,id:JSON.stringify([tag]).replace(/^/,'operation:'),
   expectedRevision:runtimeOf(row.payload.world).revision,operations:[op]});
 const storyId=current.storyId,start=action(due,'start',{type:'tg-career-start',storyId});
 const started=await write(start,due.token);ok(started.ok,started.message);
 worker.terminate();worker=create();const inStory=await read();
 ok(tgCareerStatus(inStory.payload.world,current).started,'did not restore a started story');
 const double=await write(action(inStory,'start-again',{type:'tg-career-start',storyId}),inStory.token);
 ok(!double.ok,'story opened twice with a new command');
 const confirm=await write(action(inStory,'confirm',{type:'tg-career-confirm',storyId,optionId:'A',pages:[]}),inStory.token);
 ok(confirm.ok,confirm.message);
 const decided=await read(),finish=action(decided,'finish',{type:'tg-career-finish',storyId,pages:[]});
 const done=await write(finish,decided.token);ok(done.ok,done.message);
 worker.terminate();worker=create();const finished=await read();
 const f=finished.payload.world;
 ok(tgCareerStatus(f,current).finished&&!tgCurrentCareerReservation(f),'completed reservation appeared after reload');
 ok((await write(finish,decided.token)).ok,'idempotent finished transaction failed');
 ok(canonicalData((await read()).token)===canonicalData(finished.token),'finish resend wrote again');
 ok(!(await write(action(finished,'restart-done',{type:'tg-career-start',storyId}),finished.token)).ok,'finished story reopened');
 worker.terminate();
 return {lifecycleColdRead:true,finishIdempotent:true,finishedCampStory:current.storyId,campG:draw[0].data.selected.filter(r=>r.type==='G').length,openingDate:opening.position.date,storyCount:draw[0].data.selected.length,slot:current.slotId,writeReadMs,coldReadMs,resend:true,stale:true,redrawRejected:true,skipRejected:true,v3ExportImport:true};
}"""

def main():
    root = Path(__file__).resolve().parents[1]
    server = ThreadingHTTPServer(("127.0.0.1", 0), partial(Quiet, directory=root))
    Thread(target=server.serve_forever, daemon=True).start()
    try:
        with sync_playwright() as p:
            browser = p.chromium.launch(executable_path=os.environ.get("CHROMIUM_BIN"), args=["--no-sandbox"])
            page = browser.new_page()
            page.goto(f"http://127.0.0.1:{server.server_port}/")
            output = page.evaluate(fixture)
            print(json.dumps({"browser": browser.version, **output}, ensure_ascii=False))
            browser.close()
    finally:
        server.shutdown()

if __name__ == "__main__":
    main()
