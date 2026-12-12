/** Track original proofs without rewriting their fingerprints.
 *  --before /old/checkout --ledger old-coverage.json --witness-dir /raw-witness-directory
 *  --out compatibility.json [--probe]
 * Historical proof checksum/commit belongs in the final combined report.
 */
import assert from 'node:assert/strict';
import {readFile,readdir,writeFile,appendFile} from 'node:fs/promises';
import {resolve,join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
import {TG_CAREER_CATALOG as catalog} from '../src/runtime/tg-career-catalog.js';
import {P_CAREER_STORIES as p} from '../src/runtime/p-career-catalog.generated.js';
import {TG_ACTIVE_QUALIFICATIONS as rules, buildTgCareerEligibility} from '../src/runtime/tg-eligibility.js';
import {tgDrawRecord} from '../src/runtime/tg-career-state.js';
import {pDay} from '../src/runtime/p-career.js';
import {assessmentCalendar,calendarDay,teachingTerm,SENIOR_CALENDAR_VERSION} from '../src/calendar/calendar.js';
import {eventWorld} from '../test/support/event-fixtures.js';
import {academicAt} from '../test/support/senior-academic.js';
import {createId} from '../src/contracts/foundation.js';
import {runtimeOf} from '../src/runtime/model.js';
import {academicState} from '../src/runtime/academics.js';
import {forkWorldAttempt} from '../src/runtime/transactions.js';
import {seniorQualificationWorld} from './verify-19f-senior-context.mjs';
import {transferQualificationWorld} from './verify-19f-transfer-context.mjs';
import {rankingQualificationWorld} from './verify-19f-exam-context.mjs';
const argv=process.argv.slice(2), opt=name=>argv.includes(name)?argv[argv.indexOf(name)+1]:null;
const root=resolve(new URL('..',import.meta.url).pathname), before=resolve(opt('--before'));
const authored=new Set(['T6-013','T6-015','T6-035','T6-039','T6-101','T6-105','T6-144','G0904']);
const old=async f=>import(pathToFileURL(join(before,'src/runtime',f)).href);
const [oldCatalog,oldP,oldEligibility,oldDraw]=await Promise.all([
 old('tg-career-catalog.js'),old('p-career-catalog.generated.js'),old('tg-eligibility.js'),old('tg-career-state.js')
]);
const previous=oldCatalog.TG_CAREER_CATALOG, current=new Map(catalog.map(s=>[s.id,s]));
assert.equal(current.size,2400);assert.equal(previous.length,2400);assert.equal(p.length,606);
assert.deepEqual(oldP.P_CAREER_STORIES,p);
const edits=[];
for(const oldRow of previous){
 const id=oldRow.id,row=current.get(id),oldRule=oldEligibility.TG_ACTIVE_QUALIFICATIONS[id];
 assert.ok(row&&rules[id]&&oldRule);
 if(!authored.has(id)){
  assert.deepEqual(row,oldRow,id+' catalog drift');assert.deepEqual(rules[id],oldRule,id+' qualification drift');
 }else{
  assert.equal(rules[id].sha256,row.sha256);assert.deepEqual(row.window,oldRow.window,id+' window drift');
  for(const k of ['phaseReviewed','dayKinds','dates'])assert.deepEqual(rules[id][k],oldRule[k],id+' T theme availability drift');
  edits.push({id,oldSource:oldRow.sha256,newSource:row.sha256,oldRule:oldRule,newRule:rules[id]});
 }
}
assert.equal(edits.length,8);
const enginePaths=async path=>(await Promise.all(['src','web'].map(async dir=>
 (await readdir(join(path,dir),{recursive:true})).filter(f=>/\.(?:js|css|html)$/.test(f)&&!f.startsWith('assets/')).map(f=>dir+'/'+f)))).flat().sort();
const hashes=async path=>{
 const hash=createHash('sha256'), files={};
 for(const f of await enginePaths(path)){
  const bytes=await readFile(join(path,f));
  files[f]=createHash('sha256').update(bytes).digest('hex');
  hash.update(f+'\0').update(bytes).update('\0');
 }
 return {fingerprint:hash.digest('hex'),files};
};
const [base,now]=await Promise.all([hashes(before),hashes(root)]);
const changed=[...new Set([...Object.keys(base.files),...Object.keys(now.files)])].filter(f=>base.files[f]!==now.files[f]);
const original=JSON.parse(await readFile(resolve(opt('--ledger')),'utf8'));
assert.equal(original.fingerprint,base.fingerprint,'before tree is not the original fingerprint');
for(const f of changed)assert.match(f,/^src\/runtime\/tg-(?:eligibility\.js|career-catalog-[0-3]\.generated\.js|qualification-reviews\.generated\.js|compiled-[tg]\.generated\.js|broad-promoted\.generated\.js|reviewed-t(?:63)?\.js|19f[-\w]*\.(?:js|mjs))$/,f+' is outside qualification and pinned story scope');
const oldById=new Map(previous.map(s=>[s.id,s])), scoped=edits.map(({id})=>current.get(id));
const tDates=new Set(scoped.filter(s=>s.type==='T').flatMap(s=>s.window.dates));
function couldAffect(date){
 if(tDates.has(date))return true;
 const {grade,category}=pDay(date);
 if(!grade||category!=='TG')return false;
 const term=teachingTerm(date,SENIOR_CALENDAR_VERSION);
 if(!term||term.camp||calendarDay(date,grade,SENIOR_CALENDAR_VERSION).kind!=='school')return false;
 const policy=assessmentCalendar(term.id,grade,SENIOR_CALENDAR_VERSION);
 return policy.exams.filter(e=>e.kind==='term-exam'&&policy.examPublications.some(p=>p.round===e.round&&p.date<=date)).length>=2;
}
const eligible=[],potential=[];
for(const d of original.details)for(const [label,v] of Object.entries(d.results)){
 if(v.status!=='pass'||authored.has(d.id))continue;
 assert.equal(v.sha,d.sha);assert.equal(v.fingerprint,base.fingerprint);
 assert.ok(v.saved&&(label==='linear'?v.validDraw&&v.replayRejected:v.receipt&&v.completed));
 if(label!=='linear'&&couldAffect(v.date))potential.push(v);
 else eligible.push({id:d.id,label,reason:label==='linear'?'P independent category and unchanged runtime/source':'no modified T window or two posted exams on proof date'});
}
const unresolved=[],carryCompared=[];
if(argv.includes('--probe')){
 const dir=resolve(opt('--witness-dir')), byKey=new Map();
 for(const f of (await readdir(dir,{recursive:true})).filter(f=>/(?:input-|witness).*\.ndjson$/.test(f))){
  for(const line of (await readFile(join(dir,f),'utf8')).trim().split('\n').filter(Boolean)){
   const row=JSON.parse(line); if(row.fingerprint!==base.fingerprint||!row.randomBefore||row.exposurePrefixSha256)continue;
   const key=row.id+'|'+row.date;
   (byKey.get(key)??(byKey.set(key,[]),byKey.get(key))).push(row);
  }
 }
 const opening=eventWorld(74,null,null,{version:1,mode:'three-year',difficulty:'hard'}), groups=new Map(), directDates=new Map();
 const graduationDates=new Set(current.get('T6-144').window.dates);
 const oldScoped=scoped.map(s=>oldById.get(s.id));
 function noAcademicEvidenceAt(date){
  if(graduationDates.has(date))return false;
  if(!directDates.has(date)){
   // Historical context=null did not run an academic preparer: the
   // attempt fork only rekeys and reseeds, and academicAt only updates
   // the legal calendar and school roster. Test both actual predicates.
   const w=academicAt(opening,date,pDay(date).firstSlot), academic=academicState(w);
   directDates.set(date,Object.keys(academic.terms).length===0&&!academic.entrance&&
    !oldEligibility.buildTgCareerEligibility(w,oldScoped).candidates.length&&
    !buildTgCareerEligibility(w,scoped).candidates.length);
  }
  return directDates.get(date);
 }
 for(const v of potential){
  const ws=byKey.get(v.id+'|'+v.date)??[];
  const variants=[...new Map(ws.map(w=>[JSON.stringify([w.context??null,w.academicSeed??75]),w])).values()];
  if(variants.length!==1||!Number.isInteger(v.drawSeed)||!Number.isInteger(v.seed)){
   unresolved.push({...v,reason:'historical fixture not uniquely reconstructed'});continue;
  }
  const {context=null,academicSeed=75}=variants[0],k=v.drawSeed;
  if(context===null&&noAcademicEvidenceAt(v.date)){
   carryCompared.push({id:v.id,label:v.result,date:v.date,reason:'ordinary historical fixture lacks any required official transcript or admission record; both scoped predicates produce no candidates'});
   continue;
  }
  const key=JSON.stringify([v.date,v.seed,k,academicSeed,context]);
  (groups.get(key)??(groups.set(key,[]),groups.get(key))).push(v);
 }
 const shard=opt('--shard')?.split('/').map(Number)??[0,1];
 assert.ok(shard.length===2&&shard.every(Number.isInteger)&&shard[0]>=0&&shard[1]>shard[0]);
 let processed=0;
 const heavyCache=new Map();
 let sharedKey=null,sharedWorld=null;
 const rankKey=([date,seed,k,academicSeed,context])=>JSON.stringify([date,seed,academicSeed,context]);
 const checkpoint=opt('--checkpoint'), finished=new Map();
 if(checkpoint)try{
  for(const l of (await readFile(checkpoint,'utf8')).trim().split('\n').filter(Boolean)){
   const v=JSON.parse(l);
   assert.equal(v.old,base.fingerprint);assert.equal(v.current,now.fingerprint);
   assert.ok(groups.has(v.key)&&!finished.has(v.key));
   finished.set(v.key,v);
  }
 }catch(e){if(e.code!=='ENOENT')throw e;}
 const load=key=>JSON.parse(key);
 const workerFor=key=>createHash('sha256').update(rankKey(load(key))).digest().readUInt32BE(0)%shard[1];
 const selectedGroups=[...groups].filter(([key])=>workerFor(key)===shard[0])
  .sort(([a],[b])=>Number(load(a).at(-1)==='senior')-Number(load(b).at(-1)==='senior')||rankKey(load(a)).localeCompare(rankKey(load(b))));
 function reconstruct(date,seed,k,academicSeed,context){
   let w=forkWorldAttempt(opening,{attemptId:createId('attempt',['19F-TG',date,String(k)]),seeds:{settlement:75,streams:Object.fromEntries(Object.keys(opening.random).map(s=>[s,s==='events'?seed:s==='academics'?academicSeed:75]))}});
   if(context==='senior')w=seniorQualificationWorld(w,date);
   if(context==='transfer'||context==='former')w=transferQualificationWorld(w,context);
   if(context==='rank')w=rankingQualificationWorld(w).w;
   return academicAt(w,date,pDay(date).firstSlot);
 }
 const scopeEqual=w=>{
  const a=oldEligibility.buildTgCareerEligibility(w,oldScoped),b=buildTgCareerEligibility(w,scoped);
  return a.hasTWindow===b.hasTWindow&&JSON.stringify(a.candidates)===JSON.stringify(b.candidates);
 };
 // Independently compare every input to the locked native draw projection
 // (both versions) across two real senior fixtures before sharing a
 // prepared world. Prior TG draws opt out, since their stream/seen list
 // depends on a committed attempt. This optimization only checks validity
 // of an existing historical proof: it cannot manufacture a new proof.
 function snapshotDigest(w){
  if(runtimeOf(w).history.some(h=>h.type==='tg-career-draw'))return null;
  const original=oldEligibility.buildTgCareerEligibility(w,previous);
  const revised=buildTgCareerEligibility(w,catalog);
  return createHash('sha256').update(JSON.stringify([
   w.position,w.identity.playerId,w.numeric.evolution.world,
   original.day.slots,original.hasTWindow,original.candidates,
   revised.day.slots,revised.hasTWindow,revised.candidates
  ])).digest('hex');
 }
 console.log(JSON.stringify({remainingGroups:selectedGroups.length,alreadyCompared:carryCompared.length,ambiguous:unresolved.length}));
 for(const [key,rows] of selectedGroups){
  const previousResult=finished.get(key);
  if(previousResult){carryCompared.push(...previousResult.carry);unresolved.push(...previousResult.pending);processed++;continue;}
  const previousCarry=carryCompared.length,previousMissing=unresolved.length;
  const [date,seed,k,academicSeed,context]=JSON.parse(key);
  try{
   const seedContext=rankKey([date,seed,k,academicSeed,context]);
   if(sharedKey!==seedContext){sharedKey=seedContext;sharedWorld=null;}
   let w=null, sameScope=heavyCache.get(seedContext);
   if(sameScope===undefined){
    w=reconstruct(date,seed,k,academicSeed,context);
    sameScope=scopeEqual(w);
    // The changed predicates consult only the pinned timetable, legal
    // role/care facts, and academic records. Confirm using a second actual
    // native fork, or reconstruct each exact world.
    if(context==='senior'){
     const firstDigest=sameScope?null:snapshotDigest(w);
     w=null;
     const sibling=reconstruct(date,seed,k+4096,academicSeed,context);
     if(sameScope)sameScope=scopeEqual(sibling);
     else if(firstDigest!==null&&snapshotDigest(sibling)===firstDigest)sharedWorld=sibling;
     heavyCache.set(seedContext,sameScope);
    }
   }
   if(sameScope){
    for(const v of rows)carryCompared.push({id:v.id,label:v.result,date,seed,k,
     reason:'unchanged scoped candidate array and theme flags; all other rows and draw engine unchanged'});
    continue;
   }
   w??=sharedWorld?{...sharedWorld,identity:{...sharedWorld.identity,attemptId:createId('attempt',['19F-TG',date,String(k)])}}:
    reconstruct(date,seed,k,academicSeed,context);
   const prior=oldDraw.tgDrawRecord(w);
   const next=tgDrawRecord(w);
   // A bookkeeping-only catalog version is permitted; source and the
   // full selected set, bindings, random state and scheduling must match.
   const {catalogueVersion:ov,...o}=prior,{catalogueVersion:nv,...n}=next;
   const same=JSON.stringify(o)===JSON.stringify(n);
   for(const v of rows){
    if(same&&prior.selected.some(s=>s.storyId===v.id&&s.slotId===v.slot&&s.sourceSha256===v.sha))
     carryCompared.push({id:v.id,label:v.result,date,seed,k,reason:'same full legal draw before/after; old exact story, slot and source replayed'});
    else unresolved.push({...v,reason:'formal daily lock changed or prior reservation not recovered'});
   }
  }catch(error){for(const v of rows)unresolved.push({...v,reason:error.message});}
  finally{
   if(checkpoint)await appendFile(checkpoint,JSON.stringify({old:base.fingerprint,current:now.fingerprint,key,
     carry:carryCompared.slice(previousCarry),pending:unresolved.slice(previousMissing)})+'\n');
   if(++processed%20===0)console.log(JSON.stringify({processed,groups:selectedGroups.length,compared:carryCompared.length,remaining:unresolved.length}));
  }
 }
}else unresolved.push(...potential.map(v=>({...v,reason:'on a potentially affected draw date'})));
const report={baseFingerprint:base.fingerprint,currentFingerprint:now.fingerprint,changedRuntime:changed,affectedRules:edits,
 retainedDirect:eligible,riskCount:potential.length,retainedCompared:carryCompared,replayNeeded:unresolved,
 notice:'Historical evidence remains under its original fingerprint. This verifier is not a formal settlement replay.'};
await writeFile(resolve(opt('--out')),JSON.stringify(report)+'\n');
console.log(JSON.stringify({changed,retainedDirect:eligible.length,potential:potential.length,compared:carryCompared.length,replay:unresolved.length}));
