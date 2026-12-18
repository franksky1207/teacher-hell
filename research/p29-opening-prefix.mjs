/** Current-source legal opening-prefix test; never edits a save. P29_ROOT=/repo node --expose-gc research/p29-opening-prefix.mjs > result.json */
import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';import {resolve} from 'node:path';
const root=pathToFileURL(resolve(process.env.P29_ROOT??'.')+'/');
const {createIntegratedDirectOpening}=await import(new URL('src/runtime/opening.js',root));
const {createDirectAbilityDraft}=await import(new URL('src/player/direct-ability-draft.js',root));
const {prepareWorldOperation}=await import(new URL('src/runtime/transactions.js',root));
const {nextProgression}=await import(new URL('src/runtime/progression-core.js',root));
const policy={enablePCareer:true,enableTGCareer:true,enableP6:true,confirmAftercareBoundary:true};
const rows=[];for(const [difficulty,d] of ['easy','normal','hard'].map((v,i)=>[v,i]))for(let j=0;j<10;j++){
 const seed=1001+10*d+j;const row={difficulty,seed,operations:[],status:'pending'};
 try{
 let w=createIntegratedDirectOpening({seed,difficulty,subject:'數學',taipeiDate:'2026-12-18',careerKey:`p29-prefix-${difficulty}-${seed}`,teacherName:{surname:'許',givenName:'知禾'},abilityDraft:createDirectAbilityDraft(seed,difficulty)});
 for(let i=0;i<10;i++){
  const n=nextProgression(w,policy);assert.ok(n.request);let op=n.request.operations[0].type;
  const res=prepareWorldOperation(w,n.request);w=res.world;row.operations.push(op);
  if(op==='tg-career-draw'){
   const lock=w.extensions['teacher-hell/world'].history.findLast(x=>x.type==='tg-career-draw');assert.equal(lock.data.version,6);assert.equal(lock.at.date,'2026-07-20');assert.equal(w.position.date,'2026-07-20');
   Object.assign(row,{status:'formal-lock-prepared',date:w.position.date,revision:w.extensions['teacher-hell/world'].revision,version:lock.data.version,target:lock.data.target,zero:lock.data.zero,selected:lock.data.selected.map(({type,storyId,slotId})=>({type,storyId,slotId})),rngAfter:lock.data.randomAfter});break;
  }
 }
 assert.equal(row.status,'formal-lock-prepared');
 }catch(err){row.status='error';row.error=err.message;}
 rows.push(row);console.error(seed,row.status,row.selected?.length??'');global.gc?.();
}
console.log(JSON.stringify({evidence:'Current formal openings and legal progression prepared through first-day committed-in-memory lock only; not persisted V3 or full career',rows},null,2));
