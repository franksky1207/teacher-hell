"""Experimental artifact only; leaves prior builds and persistence rules intact."""
import argparse,os,shutil
from pathlib import Path
p=argparse.ArgumentParser(description=__doc__)
p.add_argument('base',type=Path);p.add_argument('dest',type=Path)
a=p.parse_args();shutil.copytree(a.base,a.dest,copy_function=os.link)
def edit(name,pairs):
 path=a.dest/name;s=path.read_text()
 for old,new in pairs:
  assert s.count(old)==1,(name,old);s=s.replace(old,new,1)
 tmp=path.with_suffix('.trial');tmp.write_text(s);tmp.replace(path)
edit('src/changes/settlement.js',[
 ("import {BALANCE_21D", "import {beginDraft,finishDraft} from '../runtime/tracked-cow.js';\nimport {BALANCE_21D"),
 ("function prepareConfirmed(saved,request,lookup) {","function prepareConfirmed(saved,request,lookup,compilerOwned=false) {"),
 ("  const evolution=clone(saved.evolution),rng=restoreRandom(saved.random),world=evolution.world;",
  """  // Only the formal in-memory compiler can share its sealed source.
  // Standalone and untrusted settlement still take the original route.
  const before=performance.now();
  const cow=compilerOwned&&Object.isFrozen(saved.evolution);
  const draft=cow?beginDraft(saved.evolution):clone(saved.evolution),rng=restoreRandom(saved.random),world=draft.world;
  globalThis.phase26gPerf?.('numeric-draft',before,{cow});"""),
 ("  validateEvolution(evolution);\n  const receipt={id:request.id",
  """  const validateStart=performance.now(),evolution=cow?finishDraft(draft):draft;
  validateEvolution(evolution);
  globalThis.phase26gPerf?.('numeric-finalize-validate',validateStart,{cow});
  const receipt={id:request.id"""),
 ("prepareConfirmed(state,request,id=>ids.get(id));","prepareConfirmed(state,request,id=>ids.get(id),native);"),
])
edit('src/runtime/transactions.js',[
 ("if(isolatedHeadless.has(world)&&!numericSession.hasDueTransfer(world.position.date))break;",
  """// hasDueTransfer is only a necessary-condition check; existing eligibility
      // still executes whenever the date and status can match.
      if(!numericSession.hasDueTransfer(world.position.date))break;"""),
 ("(isolatedHeadless.has(world)?numericSession.classroomStudentIds():numericSession.world().classroom.studentIds).some", "numericSession.classroomStudentIds().some"),
])
edit('src/storage/materialized.js',[
 ("const print=x=>x.toString(16).padStart(64,'0');","""const print=x=>x.toString(16).padStart(64,'0');
// IndexedDB owns these four canonical fields; compare exact strings and
// scalar metadata without constructing two large temporary JSON documents.
// The exact key set/order is checked too, as in the serialized comparison.
const sameRecord=(a,b)=>a===b||!!a&&!!b&&Object.keys(a).join(',')===Object.keys(b).join(',')&&
 Object.keys(a).length===4&&a.key===b.key&&a.body===b.body&&a.hash===b.hash&&a.bytes===b.bytes;"""),
 ("same(o.map.get(o.head.witness),v.data)","sameRecord(o.map.get(o.head.witness),v.data)"),
 ("same(request.result,o.map.get(key))","sameRecord(request.result,o.map.get(key))"),
 ("return BigInt('0x'+Array.from(new Uint8Array(hashed),x=>x.toString(16).padStart(2,'0')).join(''));","const bytes=new Uint8Array(hashed);return BigInt('0x'+(bytes.toHex?.()??Array.from(bytes,x=>x.toString(16).padStart(2,'0')).join('')));"),
])
edit('web/game.js',[
 ("const {summary:w,metadataOnly}=await workerRead({slot:i,summary:true});","const {summary:w,metadataOnly}=await slotMenuSummary(i);"),
 ("}catch(e){rows.push(`<article class=\"panel slot ui4-slot-card\"><header class=\"ui4-slot-card__top\"><span class=\"ui4-slot-card__number\">SLOT ${i}</span></header><p class=\"error\">",
  "}catch(e){dropSlotMenuWorker();rows.push(`<article class=\"panel slot ui4-slot-card\"><header class=\"ui4-slot-card__top\"><span class=\"ui4-slot-card__number\">SLOT ${i}</span></header><p class=\"error\">"),
 ("function draftStart(i){slot=i;","function draftStart(i){dropSlotMenuWorker();slot=i;"),
 ("const lease=transactionWorker={slot:i,worker:makeSaveWorker(),timer:null,pending:false,invalidate:false};",
  "const lease=transactionWorker={slot:i,worker:takeSlotMenuWorker()??makeSaveWorker(),timer:null,pending:false,invalidate:false};"),
 ("function forgetCurrentView(){dropTransactionWorker();","function forgetCurrentView(){dropSlotMenuWorker();dropTransactionWorker();"),
 ("let projectionWorker=null,transactionWorker=null;",
  """let projectionWorker=null,transactionWorker=null,slotMenuWorker=null,slotMenuTimer=null;
function takeSlotMenuWorker(){
 const old=slotMenuWorker;slotMenuWorker=null;clearTimeout(slotMenuTimer);return old;
}
function dropSlotMenuWorker(){takeSlotMenuWorker()?.terminate();}
async function slotMenuSummary(slot){
 // One metadata-only worker for the three summary reads. Opening can take
 // this worker (and its loaded modules), never a cached slot authority.
 clearTimeout(slotMenuTimer);
 const worker=slotMenuWorker??=makeSaveWorker();
 const result=await workerRead({slot,summary:true},{worker,retain:true});
 if(slotMenuWorker===worker)slotMenuTimer=setTimeout(dropSlotMenuWorker,15_000);
 return result;
}"""),
 ("window.addEventListener('pagehide',()=>{dropProjectionWorker();dropTransactionWorker();});",
  "window.addEventListener('pagehide',()=>{dropSlotMenuWorker();dropProjectionWorker();dropTransactionWorker();});"),
 (" else if(transactionWorker?.pending)transactionWorker.invalidate=true;\n else dropTransactionWorker();",
  " else {dropSlotMenuWorker();if(transactionWorker?.pending)transactionWorker.invalidate=true;else dropTransactionWorker();}"),
])
