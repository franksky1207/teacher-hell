/** Bounded G4 study. Run: node scripts/research-g4-gameplay-flow-20261216.mjs normal 25025 */
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {createIntegratedDirectOpening} from '../src/runtime/opening.js';
import {createDirectAbilityDraft} from '../src/player/direct-ability-draft.js';
import {preferUnusedOpeningNames} from '../src/runtime/opening-name-memory.js';
import {prepareWorldOperation,prepareWorldSequenceWithStories} from '../src/runtime/transactions.js';
import {planProgression} from '../src/runtime/progression.js';
import {runtimeOf} from '../src/runtime/model.js';
import {pendingPhase21dNarration} from '../src/runtime/phase21d-narration.js';
import {tgDrawRecord, tgCareerProgress} from '../src/runtime/tg-career-state.js';
import {buildTgCareerEligibility,TG_ACTIVE_QUALIFICATIONS} from '../src/runtime/tg-eligibility.js';
import {TG_CAREER_CATALOG} from '../src/runtime/tg-career-catalog.js';
import {runtimeCalendarDay} from '../src/runtime/aftercare-calendar.js';
import {createId} from '../src/contracts/foundation.js';
import {sourceFor} from '../simulation/phase21d-source.mjs';
import {choiceIndex,chooseCard} from '../simulation/phase21d-contract.mjs';
import {planTgDraw,drawTgTarget,TG_DAILY_WEIGHTS_21D} from '../src/runtime/tg-draw.js';
import {routineChoices} from '../web/system-calendar-view.js';
if(process.argv[2]==='--probe'){
 const slots=['early','p1','p2','study1','study2'].map(id=>({id}));
 const c=(storyId,slotIds)=>({storyId,type:'G',slotIds,studentSlots:[],bindingsBySlot:Object.fromEntries(slotIds.map(id=>[id,[{}]]))});
 const casting={reservedStudentIds:[],priorityChance:0,count:()=>0,factor:()=>1,roleWeight:()=>1};
 const counts=Array(6).fill(0);
 for(let i=1;i<=100;i++)counts[drawTgTarget({integer:()=>i},true)]++;
 assert.deepEqual(counts,TG_DAILY_WEIGHTS_21D);
 const actual=planTgDraw({integer:()=>25,next:()=>0},{hasTWindow:false,
  candidates:[c('G0001',['p1','p2']),c('G0002',['early'])],slots,casting,balanced:true});
 assert.equal(actual.target,2);
 const witness=actual.selected.map(s=>[s.storyId,s.slotId]);
 assert.deepEqual(witness,[['G0001','p1']]);
 console.log(JSON.stringify({counts,witness,legalAlternative:[['G0002','early'],['G0001','p1']]}));
 process.exit(0);
}
const [difficulty,seedStr]=process.argv.slice(2),seed=Number(seedStr);
assert.ok(['easy','normal','hard'].includes(difficulty)&&Number.isSafeInteger(seed));
let world=createIntegratedDirectOpening({seed,difficulty,subject:'數學',taipeiDate:'2026-12-13',careerKey:'g4-audit-'+difficulty+'-'+seed,
 teacherName:{surname:'許',givenName:'知禾'},abilityDraft:createDirectAbilityDraft(seed,difficulty)});
preferUnusedOpeningNames(world,[]);
assert.equal(world.position.date,'2026-07-20');
const policy={enablePCareer:true,enableTGCareer:true,enableP6:true};
const q=(c,operations,kind='routine')=>({id:createId('operation',[c.identity.attemptId,'g4-audit',String(c.revision)]),
 actorId:c.identity.playerId,attemptId:c.identity.attemptId,expectedRevision:c.revision,calendarContext:{kind},preconditions:[],operations});
const dayMap=new Map(), options={},totalSpends={}, dailyUsed=new Map(), used=new Set();
const inc=(target,key)=>{target[key]=(target[key]??0)+1;};
const daily=(date)=>{if(!dayMap.has(date))dayMap.set(date,{date,ops:{},p:[],completedTG:[],zeroViews:[],routinePresses:0,progressPresses:0});return dayMap.get(date);};
const drawAudit=(w)=>{
 const {candidates,rejected,hasTWindow,day}=buildTgCareerEligibility(w,TG_CAREER_CATALOG,{usedStoryIds:[...used]});
 const lock=tgDrawRecord(w), byType=Object.groupBy(candidates,x=>x.type);
 const rej={T:{},G:{}}, carriers={}, selected=lock.selected.map(x=>({type:x.type,id:x.storyId,slot:x.slotId,
  position:x.position,eligibleSlots:candidates.find(c=>c.storyId===x.storyId).slotIds}));
 for(const r of rejected)inc(rej[r.storyId.startsWith('T')?'T':'G'],r.reason);
 for(const c of candidates)for(const slot of c.slotIds)inc(carriers,slot+':'+c.type);
 return {kind:day.kind,hasTWindow,candidates:{T:byType.T?.length??0,G:byType.G?.length??0},rejected:rej,carriers,
  target:lock.target,categories:lock.categories,selected,zero:lock.zero};
};
const paired=process.env.G4_PAIRED==='1';
const hash=data=>createHash('sha256').update(JSON.stringify(data)).digest('hex');
let steps=0, reason='completed window';
const endDate=process.env.G4_SCHOOL==='1'?'2026-09-07':'2026-08-21';
while(world.position.date<=endDate&&steps<4200){
 const date=world.position.date, row=daily(date);
 row.kind=runtimeCalendarDay(world).kind;
 const narration=pendingPhase21dNarration(world);
 let breakpoint=null, lastZero=null, took=0, halted=null;
 const choose=(id,n)=>choiceIndex(seed,0,date,id,n);
 const res=await prepareWorldSequenceWithStories(world,async c=>{
  if(c.position.date!==date)return null;
  if(narration&&took>0)return null;
  const emit=(request,source)=>{took++;steps++;for(const op of request.operations)inc(row.ops,op.type);return {request,source};};
  if(c.completed||c.failed&&!c.specialAvg&&!c.panelReceiptId){halted=c.failed?'terminal-career-failure':'career-complete';return null;}
  if(c.specialAvg){const v=c.specialAvg;return emit(q(c,[v.page===9?{type:'phase20-avg-finish',sourceId:v.id}:{type:'phase20-avg-page',sourceId:v.id,direction:'next'}]));}
  if(c.panelReceiptId)return emit(q(c,[{type:'panel-settlement-read',receiptId:c.panelReceiptId}]));
  if(c.pendingReview)return emit(q(c,[{type:'read-semester-review',reviewId:c.pendingReview}]));
  if(c.rescue?.pendingUse)return emit(q(c,[{type:'rescue-card-ack',resultId:c.rescue.pendingUse.resultId}]));
  if(c.rescue?.supply.pending)return emit(q(c,[{type:'rescue-supply-ack',resultId:c.rescue.supply.pending.resultId}]));
  if(narration)return emit(q(c,[{type:'phase21d-narration-page',sourceId:narration.sourceId,page:narration.page+1}]));
  if(c.tg?.zeroLine&&lastZero!==c.position.slotId){lastZero=c.position.slotId;if(!row.zeroViews.includes(lastZero))row.zeroViews.push(lastZero);}
  const p=c.pStory,s=c.stories.find(s=>!s.waiting||s.canResume);
  if(p&&!p.completed&&!(p.category==='P6'&&c.pendingSchool))return emit(q(c,[p.page<p.pageCount-1?
   {type:'p-page',direction:'next',occurrenceKey:p.occurrenceKey}:{type:'p-complete',occurrenceKey:p.occurrenceKey}],'formal-event'));
  if(s){const action=s.canResume?'resume':s.canNext?'next':s.confirmation?'confirm':s.choices.length?'select':s.canFinish?'finish':null;
   assert.ok(action);return emit(q(c,[{type:'story',eventId:s.eventId,action,optionId:action==='select'?s.choices[choose(s.eventId,s.choices.length)].id:null}],'formal-event'));}
  if(c.tg?.blocked){
   const r=c.reservation;assert.ok(r,'Locked T/G no longer eligible');
   const {source,claims}=await sourceFor(r), storyId=r.storyId,st=c.tgStatus;
   return emit(q(c,[!st.started?{type:'tg-career-start',storyId}:!st.confirmed?
    {type:'tg-career-confirm',storyId,optionId:'ABCD'[choose(storyId,4)],pages:claims('opening',r)}:
    {type:'tg-career-finish',storyId,pages:claims(st.confirmed.resultId,r)}],'formal-event'),source);
  }
  if(c.supplyDue)return emit(q(c,[{type:'rescue-supply-draw'}]));
  const state=chooseCard('lowest',c,dailyUsed.get(date)??0,totalSpends);
  if(state){inc(totalSpends,state);dailyUsed.set(date,(dailyUsed.get(date)??0)+1);return emit(q(c,[{type:'rescue-card-use',state}]));}
  const next=planProgression(c);assert.ok(next.request,next.status);
  const type=next.request.operations[0].type;
  if(type==='tg-career-draw'&&!row.draw){breakpoint={draw:true};return null;}
  const choices=routineChoices(next,c.position.slotId,c.tg?.zeroLine);
  if(choices.length&&!options[c.position.slotId]&&['early','private'].includes(c.position.slotId)){
   breakpoint={slot:c.position.slotId,c,choices};return null;
  }
  if(type==='school-action')row.routinePresses++;
  if(type==='advance-time')row.progressPresses++;
  return emit(next.request);
 },{headless:true,progressionOptions:policy,limit:420});
 const rows=runtimeOf(res.world).history.slice(runtimeOf(world).history.length);
 for(const h of rows){
  if(h.type==='tg-career-draw'){assert.deepEqual(h.data.selected.map(x=>x.storyId),row.draw.selected.map(x=>x.id));for(const s of h.data.selected)used.add(s.storyId);}
  if(h.type==='tg-career-finish')row.completedTG.push(h.data.storyId??h.eventId);
  if(h.type==='p-career-draw'||h.type==='p-career-complete')row.p.push({type:h.type,slot:h.at.slotId,story:h.data.storyId??null,status:h.data.status??null});
 }
 world=res.world;
 if(breakpoint?.draw)row.draw=drawAudit(world);
 if(breakpoint?.slot){
  const {slot,c,choices}=breakpoint,n=world.numeric.evolution.world;
  const diffs=(a,b)=>Object.fromEntries(Object.keys(a).filter(k=>JSON.stringify(a[k])!==JSON.stringify(b[k])).map(k=>[k,[a[k],b[k]]]));
  options[slot]={date,baseRevision:runtimeOf(world).revision,tgZero:tgCareerProgress(world,true).zeroLine,
   sameBase:choices.map(([activity,label])=>{
    const result=prepareWorldOperation(world,planProgression(c,{activity}).request);
    const nn=result.world.numeric.evolution.world;
    return {activity,label,...(paired?{numericWorldSha256:hash(nn),randomSha256:hash(result.world.random),campusChanges:runtimeOf(result.world).history.findLast(h=>h.type==='campus').data.operations.at(-1).effects[0].operation.changes.map(({target,code,delta})=>({kind:target.kind,code,delta}))}:{}),revision:runtimeOf(result.world).revision,abilities:diffs(n.player.abilities,nn.player.abilities),states:diffs(n.teacherStates,nn.teacherStates),personIds:Object.keys(diffs(n.people,nn.people)),relationshipIds:Object.keys(diffs(n.relationships,nn.relationships)),classroom:diffs(n.classroom.values,nn.classroom.values),
     randomChanged:Object.keys(diffs(world.random,result.world.random)),
     journal:runtimeOf(result.world).history.slice(runtimeOf(world).history.length).map(x=>x.type)};
   })};
 }
 if(paired&&options.early&&options.private){reason='paired fork complete';break;}
 if(halted){reason=halted;break;}
 assert.ok(took||breakpoint,'no legal progress');
 if(world.position.date!==date)console.error(difficulty,seed,date,row.kind,row.draw?.selected.length??'-');
}
assert.ok(steps<4200,'Study command cap');
const supply=Object.fromEntries(['T','G'].map(type=>{const all=TG_CAREER_CATALOG.filter(s=>s.type===type),active=all.filter(s=>TG_ACTIVE_QUALIFICATIONS[s.id]?.sha256===s.sha256);
 return [type,{catalog:all.length,sourceMatchedActive:active.length,summerKind:active.filter(s=>TG_ACTIVE_QUALIFICATIONS[s.id].dayKinds.includes('summer-camp')).length}];}));
console.log(JSON.stringify({difficulty,seed,steps,end:world.position.date,reason,supply,options,days:[...dayMap.values()]}));
