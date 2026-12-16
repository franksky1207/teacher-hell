// Research only: replay real V3 commands from a compact birth recipe, not from a terminal world.
// The witness deliberately does not alter the live v5 restore path or define a v6 file format.
import assert from 'node:assert/strict';
import {performance} from 'node:perf_hooks';
import {createHash} from 'node:crypto';
import {createIntegratedDirectOpening} from '../../../src/runtime/opening.js';
import {createDirectAbilityDraft} from '../../../src/player/direct-ability-draft.js';
import {createId} from '../../../src/contracts/foundation.js';
import {preferUnusedOpeningNames} from '../../../src/runtime/opening-name-memory.js';
import {runtimeOf} from '../../../src/runtime/model.js';
import {createSave,encodeSave,restoreSave} from '../../../src/storage/format.js';
import {prepareWorldSequenceWithStories} from '../../../src/runtime/transactions.js';
import {progressionContext,planProgression} from '../../../src/runtime/progression-core.js';
import {tgDrawRecord,tgCurrentCareerReservation} from '../../../src/runtime/tg-career-state.js';
import {buildTgCareerEligibility,TG_ACTIVE_QUALIFICATIONS} from '../../../src/runtime/tg-eligibility.js';
import {TG_CAREER_CATALOG} from '../../../src/runtime/tg-career-catalog.js';
import {canonicalData} from '../../../src/changes/settlement.js';
import {sourceFor} from '../../../simulation/phase21d-source.mjs';
const measure=performance.now.bind(performance);
const hash=x=>createHash('sha256').update(canonicalData(x)).digest('hex');
const extension=w=>w.numeric.evolution.world.registry.profiles;
const settings={seed:1207,difficulty:'normal',subject:'數學',taipeiDate:'2026-12-13',teacherName:{surname:'許',givenName:'知禾'}};
const options={enablePCareer:true,enableTGCareer:true,enableP6:true};
const native=w=>createIntegratedDirectOpening(w);
const make=careerKey=>({...settings,careerKey,abilityDraft:createDirectAbilityDraft(settings.seed,settings.difficulty)});
function genesis(recipe){
 const w=native(recipe.options);
 for(const [id,name] of Object.entries(recipe.names)){
  assert(Object.hasOwn(extension(w),id),'recipe name targets a non-genesis identity');
  extension(w)[id].displayName=name;
 }
 return w;
}
function chosenKey(wantZero){
 for(let i=0;i<200;i++){
  const props=make('g4-a3-proof-'+i),w=native(props),lock=tgDrawRecord(w);
  if((lock.selected.length===0)===wantZero)return props;
 }
 throw Error('failed to pick known board type');
}
const tgType=t=>['tg-career-start','tg-career-confirm','tg-career-finish'].includes(t);
const cmd=(c,op)=>({id:createId('operation',[c.identity.attemptId,'a3-proof',String(c.revision)]),attemptId:c.identity.attemptId,expectedRevision:c.revision,actorId:c.identity.playerId,preconditions:[],calendarContext:{kind:'formal-event'},operations:[op]});
async function play(opening,{maxSteps,maxDates}){
 let frames=0, inspected=0, uniqueDates=new Set();
 const produced=await prepareWorldSequenceWithStories(opening,async c=>{
  if(frames>=maxSteps)return null;
  const date=c.position.date;
  if(!uniqueDates.has(date)&&uniqueDates.size>=maxDates)return null;
  uniqueDates.add(date);
  if(c.tg?.blocked){
   const r=c.reservation;assert(r,'unreachable current TG reservation');
   // Read actual story bytes with pinned production loader, no mocked successful play.
   const {source,claims}=await sourceFor(r);
   const st=c.tgStatus,op=!st.started?{type:'tg-career-start',storyId:r.storyId}:
    !st.confirmed?{type:'tg-career-confirm',storyId:r.storyId,optionId:'A',pages:claims('opening',r)}:
    {type:'tg-career-finish',storyId:r.storyId,pages:claims(st.confirmed.resultId,r)};
   inspected++;frames++;return {request:cmd(c,op),source};
  }
  if(c.pStory&&!c.pStory.completed||c.specialAvg||c.pendingReview||c.failed||c.supplyDue)return null;
  const req=planProgression(c).request;
  if(!req)return null;
  frames++;return {request:req};
 },{limit:maxSteps+1,headless:true,progressionOptions:options});
 return {...produced,frames,inspected};
}
const kind=process.argv[2]??'stories';
const props=chosenKey(kind==='zero'),old=native(props),start=structuredClone(old);
const keys=Object.values(extension(start)).map(x=>x.displayName).slice(0,25);
// Simulate actual cross-career client naming preference once; replay stores only changed names.
preferUnusedOpeningNames(start,keys.flatMap(n=>[...n].map((_,i)=>n.slice(i+1))));
const names=Object.fromEntries(Object.entries(extension(start)).filter(([id,x])=>x.displayName!==extension(old)[id].displayName).map(([id,x])=>[id,x.displayName]));
const recipe={options:props,names};
assert.equal(hash(genesis(recipe)),hash(start),'compact recipe did not reproduce real opening');
const live=await play(start,{maxSteps:120,maxDates:12});
const encoded=encodeSave(createSave(live.world,start));
const t=measure(),restored=restoreSave(encoded),strictRestoreMs=measure()-t;
const drawRows=w=>runtimeOf(w).history.filter(h=>h.type==='tg-career-draw');
const locked=drawRows(restored.world),original=drawRows(live.world);
assert(locked.length>0);
assert(locked.every(h=>h.data.version===6));
assert.deepEqual(locked,original);
assert.equal(hash(restored.world),hash(live.world));
const historicalFinishes=runtimeOf(restored.world).history.filter(h=>h.type==='tg-career-finish');
assert(historicalFinishes.length>0);
assert.equal(new Set(historicalFinishes.map(h=>h.eventId)).size,historicalFinishes.length);
console.log(JSON.stringify({node:process.version,serviceYear:restored.world.position.serviceYear,date:restored.world.position.date,revision:runtimeOf(restored.world).revision,historyRows:runtimeOf(restored.world).history.length,frames:live.frames,rawBytes:Buffer.byteLength(encoded),strictRestoreMs,locks:locked.length,drawVersion:6,totalFinished:historicalFinishes.length,hashMatches:true,locksMatch:true}));
