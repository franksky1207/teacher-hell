/** Read-only audit: calendar + active catalogue + previously verified natural archive.
 * Usage: node scripts/research-g4-all-camps-20261216.mjs [previous-audit.json]
 * The optional previous receipt adds six first-summer G4 runs, not new careers. */
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {createIntegratedDirectOpening} from '../src/runtime/opening.js';
import {createDirectAbilityDraft} from '../src/player/direct-ability-draft.js';
import {tgCastingContext} from '../src/runtime/tg-career-casting.js';
import {buildTgCareerEligibility} from '../src/runtime/tg-eligibility.js';
import {planTgDraw} from '../src/runtime/tg-draw.js';
import {createRandom} from '../src/numeric/random.js';
import {createHash} from 'node:crypto';
import {calendarDay,gradeAt,yearData,careerRange,THREE_YEAR,SENIOR_CALENDAR_VERSION} from '../src/calendar/calendar.js';
import {addDays} from '../src/calendar/civil.js';
import {pDay} from '../src/runtime/p-career.js';
import {TG_CAREER_CATALOG as catalog,TG_CAREER_CATALOG_VERSION as catalogueVersion} from '../src/runtime/tg-career-catalog.js';
import {TG_ACTIVE_QUALIFICATIONS as quals,TG_REVIEWED_QUALIFICATIONS as legacy} from '../src/runtime/tg-eligibility.js';
import {allowsTgReviewDay,allowsTgReviewSlot,tgSlotReservedForSchool,allowsTgStoryPeriod} from '../src/runtime/tg-qualification-context.js';
const sha=b=>createHash('sha256').update(b).digest('hex');
const V=SENIOR_CALENDAR_VERSION, range=careerRange(2026,THREE_YEAR),g=catalog.filter(r=>r.type==='G'),t=catalog.filter(r=>r.type==='T');
const ga=g.filter(r=>quals[r.id]?.sha256===r.sha256);
assert.equal(ga.length,1752);
const counts=(rows,key)=>Object.fromEntries(Object.entries(Object.groupBy(rows,key)).map(([k,v])=>[k,v.length]));
const gDayKinds=counts(ga,x=>quals[x.id].dayKinds.join(','));
const [receipt]=process.argv.slice(2);
const prior=receipt?JSON.parse(readFileSync(receipt,'utf8')):null;
if(prior){assert.equal(prior.source,'61bea556ed10b4bd2a6fdc972a0edd365c3b0b6a');assert.equal(prior.runs.length,6);}
const file='test/fixtures/teacher-hell-natural-complete-seed25025-r18701.v3.json.gz';
const b=gunzipSync(readFileSync(file));
const checksum=sha(b);
assert.equal(b.length,223196151);
assert.equal(checksum,'2ba3f0efdce7eb796da5aca6728156b509b45260b499adabda05d5eed5df8e41');
const {world,opening,postGraduation,version}=JSON.parse(b);
const rt=world.extensions['teacher-hell/world'],history=rt.history;
assert.equal(version,3);assert.equal(rt.revision,18701);assert.equal(history.length,59040);
const rows=Object.groupBy(history,h=>h.at.date), pick=(date,type)=>(rows[date]??[]).filter(h=>h.type===type);
const allDraws=history.filter(h=>h.type==='tg-career-draw');
const byAttempt=new Map(),used=new Set(),preUsed=new Map(),preUsedDigest=new Map();
for(const h of allDraws){
 const prev=byAttempt.get(h.attemptId);
 if(prev)assert.deepEqual(prev,h.data.randomBefore,'stored RNG chain');
 byAttempt.set(h.attemptId,h.data.randomAfter);
 assert.ok(!preUsed.has(h.at.date),'duplicate effective date');
 preUsed.set(h.at.date,used.size);
 preUsedDigest.set(h.at.date,sha([...used].sort().join('\n')));
 for(const s of h.data.selected){
  assert.ok(!used.has(s.storyId),'duplicate effective story');
  used.add(s.storyId);
 }
}
const no=(x)=>!x.T&&!x.G;
const longest=(xs,f)=>xs.reduce(([max,n],x)=>f(x)?[Math.max(max,n+1),n+1]:[max,0],[0,0])[0];
const round=(num,den)=>den?Number((num/den).toFixed(3)):null;
const summaries=(d,nWeeks)=>{
 const have=d.filter(x=>x.target!==null);
 const sum=(k,a=d)=>a.reduce((n,x)=>n+(x[k]??0),0);
 return {days:d.length,drawDays:have.length,T:sum('T'),G:sum('G'),P:sum('P'),zeroTg:d.filter(no).length,
  zeroFormal:d.filter(x=>no(x)&&!x.P).length,maxConsecutiveTgZeroCampDays:longest(d,no),maxConsecutiveFormalZeroCampDays:longest(d,x=>no(x)&&!x.P),
  zeroTgRatio:round(d.filter(no).length,d.length),targetMeanPerDrawDay:round(sum('target',have),have.length),
  meanTgPerCampDay:round(sum('T')+sum('G'),d.length),meanAllPerWeek:round(sum('T')+sum('G')+sum('P'),nWeeks)};
};
const tSlot=(s,day)=>{
 const q=quals[s.id],w=s.window;
 if(!q||q.sha256!==s.sha256||!w?.dates.includes(day.date)||w.grade!==day.grade||!q.dayKinds.includes(day.kind)||
    !w.phaseConfirmed&&!q.phaseReviewed||q.grades&&!q.grades.includes(day.grade)||q.dates&&!q.dates.includes(day.date)||
    !allowsTgReviewDay(day,q.dayRequirements))return false;
 return day.slots.some(slot=>q.periods?allowsTgStoryPeriod(slot,q.periods):
  !tgSlotReservedForSchool(slot)&&q.slotIds.includes(slot.id)&&allowsTgReviewSlot(day,slot,q.slotRequirements));
};
const stages=[];
for(let grade=1;grade<=3;grade++)for(const kind of ['summer-camp','winter-camp']){
 const y=yearData(2026+grade-1+(kind==='winter-camp'?1:0),V);
 const start=kind==='summer-camp'?y.summerCamp:y.winterCamp;
 const end=kind==='summer-camp'?y.summerCampEnd:addDays(start,4);
 const dateRows=[];
 for(let date=start;date<=end;date=addDays(date,1)){
  assert.equal(gradeAt(date,2026),grade);
  const day=calendarDay(date,grade,V), p=pDay(date), tg=day.kind===kind&&p.category==='TG'&&!day.exam&&!day.holiday.length&&!day.activities.length;
  const tOpen=tg?t.filter(s=>tSlot(s,day)).map(s=>s.id):[];
  const d=pick(date,'tg-career-draw')[0]?.data;
  const done=pick(date,'tg-career-finish'),completed=done.map(h=>h.data.storyId);
  const P=pick(date,'p-career-complete').map(h=>h.data.storyId);
  assert.ok(!d||tg,'historical day lock on current excluded date requires classification');
  assert.ok(!d||d.selected.every(x=>x.type==='T'),'historic G needs separate analysis');
  assert.deepEqual(completed.sort(),(d?.selected.map(s=>s.storyId)??[]).sort());
  assert.ok(!tg||d,'no historical lock for a current eligible date');
  const target=d?.target??null;
  dateRows.push({date,kind:day.kind,pOwner:p.category,activities:day.activities.map(x=>x.kind),tg,
   slotIds:day.slots.filter(s=>!tgSlotReservedForSchool(s)).map(s=>s.id),
   gDayKind:ga.filter(s=>quals[s.id].dayKinds.includes(kind)).length,gActuallyEligible:tg?0:null,
   tBeforeCastAndUsed:tOpen.length,historical:{target,T:done.length,G:0,P:P.length,completed,PIds:P,classes:d?.categories??null,usedBefore:preUsed.get(date)??null,
    unfilledG:d?.categories.filter(x=>x==='G').length??null,unfilledT:d?d.categories.filter(x=>x==='T').length-done.length:null,
    zeroReason:!tg?'no-TG-date':target===0?'target-zero':done.length?'not-zero':!tOpen.length?'no-T-date/slot-upper-bound-and-no-G-day-kind':'T-present-before-role/used-filters; inspect categories'}});
 }
 const camp=dateRows.filter(d=>d.kind===kind),eligible=dateRows.filter(d=>d.tg),weeks=kind==='summer-camp'?4:1;
 const summary=summaries(camp.map(d=>d.historical),weeks);
 const daysWithT=eligible.filter(x=>x.tBeforeCastAndUsed).length;
 const gChain={catalog:g.length,activeDigestMatched:ga.length,dayKind:0,grade:0,date:0,slot:0,bindings:0,unused:0,eligibleDates:eligible.length};
 assert.equal(dateRows.reduce((n,d)=>n+d.gDayKind,0),0);
 const stats=prior&&grade===1&&kind==='summer-camp'?prior.runs.map(run=>({
  seed:run.seed,difficulty:run.difficulty,
  stats:summaries(run.days.filter(x=>x.kind===kind).map(x=>({target:x.draw?.target??null,T:x.draw?.selected.filter(s=>s.type==='T').length??0,G:x.draw?.selected.filter(s=>s.type==='G').length??0,P:x.p.filter(s=>s.type==='p-career-complete').length})),weeks)
 })):null;
 stages.push({grade,kind,anchorRange:[start,end],campRange:camp.length?[camp[0].date,camp.at(-1).date]:null,campDates:camp.length,
  eligibleDates:eligible.length,daysWithTBeforeCastAndUsed:daysWithT,
  distinctTBeforeCastAndUsed:t.filter(s=>eligible.some(x=>tSlot(s,calendarDay(x.date,grade,V)))).length,
  gChain,historicalSummary:camp.length?summary:null,historicalPreUsedDigest:preUsedDigest.get(eligible[0]?.date)??null,
  historicalMaxZeroCivilDays:longest(dateRows,x=>no(x.historical)&&!x.historical.P),
  historicalWeeks:Array.from({length:weeks},(_,i)=>{const from=addDays(start,7*i),to=addDays(from,6);return {from,to,...summaries(camp.filter(x=>x.date>=from&&x.date<=to).map(x=>x.historical),1)};}),historicalWithinAnchorP:dateRows.reduce((n,x)=>n+x.historical.P,0),
  staticZeroTgCampDayLowerBound:longest(camp,x=>!x.tBeforeCastAndUsed),g4Runs:stats,days:dateRows});
}
assert.equal(stages.filter(s=>s.campDates).length,5);
const replayEvidence={fixture:file,jsonBytes:b.length,sha256:checksum,revision:rt.revision,journalRows:history.length,
 attemptChains:byAttempt.size,catalogueVersions:[...new Set(allDraws.map(h=>h.data.catalogueVersion))],
 drawVersions:[...new Set(allDraws.map(h=>h.data.version))],
 calendarInSave:rt.plan.calendarVersion,difficulty:rt.plan.career.difficulty,seed:25025,openingPosition:opening.position,
 endPosition:world.position,sealStage:postGraduation?.stage??null,
 transitions:history.filter(h=>['year-transition','annual-success','semester-review-read'].includes(h.type)).map(h=>[h.type,h.at.date]),
 limits:'Exact historical archive, prior strict restore evidence; read-only hash/ledger checks here; no reconstructed checkpoint, current-version mid-career forward replay, or fresh restoreSave.'};
const shortlist=['G0036','G0063','G0194','G0201','G0003','G0008','G0197','G0264','G1532'].map(id=>{
 const row=g.find(s=>s.id===id);const source=readFileSync(row.sourcePath);assert.equal(sha(source),row.sha256);
 return {id,title:row.title,path:row.sourcePath,sha256:row.sha256,active:quals[id],formalConditions:row.requiredConditions};
});
// A vs B technical stress, not permissions, gameplay or post-window forecast.
const legal=createIntegratedDirectOpening({seed:25025,difficulty:'normal',subject:'數學',taipeiDate:'2026-12-13',
 careerKey:'g4-camp-readonly-counterfactual',teacherName:{surname:'許',givenName:'知禾'},abilityDraft:createDirectAbilityDraft(25025,'normal')});
const ids=shortlist.slice(0,4).map(x=>x.id);
const trial={...quals,...Object.fromEntries(ids.map(id=>[id,{...quals[id],dayKinds:['school','summer-camp']}]))};
const small=g.filter(row=>ids.includes(row.id));
const existing=buildTgCareerEligibility(legal,small), proposed=buildTgCareerEligibility(legal,small,{qualifications:trial});
assert.ok(existing.day.eligible); assert.equal(existing.candidates.length,0);assert.equal(proposed.candidates.length,4);
const slots=proposed.day.slots;
function upperBound(candidates,target){
 const fit=(i,mask,placed,nightUsed)=>{
  if(placed===target||i===candidates.length)return placed;
  let best=fit(i+1,mask,placed,nightUsed);
  slots.forEach((slot,j)=>{
   const night=/^study[123]$/.test(slot.id);
   if(mask&(1<<j)||night&&nightUsed||!candidates[i].bindingsBySlot[slot.id]?.length)return;
   best=Math.max(best,fit(i+1,mask|(1<<j),placed+1,nightUsed||night));
  });
  return best;
 };
 return fit(0,0,0,false);
}
const totals={target:0,existing:0,slotOnlyUpper:0,qualificationOnly:0,qualificationAndBestSlotUpper:0,fillLossUnderGreedy:0};
for(let seed=1;seed<=100;seed++){
 const run=candidates=>planTgDraw(createRandom(seed),{hasTWindow:false,candidates,slots,casting:tgCastingContext(legal),balanced:true});
 const base=run(existing.candidates), changed=run(proposed.candidates);
 const best=upperBound(proposed.candidates,changed.target);
 totals.target+=changed.target;totals.existing+=base.selected.length;totals.slotOnlyUpper+=upperBound(existing.candidates,base.target);
 totals.qualificationOnly+=changed.selected.length;totals.qualificationAndBestSlotUpper+=best;
 totals.fillLossUnderGreedy+=best-changed.selected.length;
}
const counterfactual={scope:'Read-only real G4 July 20 roster and slots, four provisional rules (not authorized); 100 deterministic draw streams, forcing no-T to study G-only capacity; each run resets the day and used IDs; best-slot is a graph upper bound, not a new weighted selector or a forecast.',
 current:existing.candidates.length,withTrial:proposed.candidates.map(c=>({id:c.storyId,slots:c.slotIds,bindings:c.bindingsBySlot[c.slotIds[0]].length})),totals};
const historicByKind=Object.groupBy(allDraws,h=>calendarDay(h.at.date,gradeAt(h.at.date,2026),V).kind);
const ledgerByDayKind=Object.fromEntries(Object.entries(historicByKind).map(([kind,arr])=>[kind,
 {draws:arr.length,target:arr.reduce((n,x)=>n+x.data.target,0),T:arr.flatMap(x=>x.data.selected).filter(s=>s.type==='T').length,
 G:arr.flatMap(x=>x.data.selected).filter(s=>s.type==='G').length}]));
for(const record of shortlist){
 const text=readFileSync(record.path,'utf8');record.openingLine=text.split(String.fromCharCode(10)).findIndex(l=>l==='### 開場')+1;
 const table={
  G0036:{disposition:'review-first',conditionalKinds:['summer-camp','winter-camp'],needs:'non-assessed, genuine oral reading practice with willing in-class student, no compelled disclosure'},
  G0063:{disposition:'review-if-lunch',conditionalKinds:['summer-camp','winter-camp'],needs:'non-assessed peer feedback before an actual upcoming lunch; retain work consent and teacher grading authority'},
  G0194:{disposition:'review-first',conditionalKinds:['summer-camp','winter-camp'],needs:'lawful in-person break; off-campus transaction context only; no teacher adjudication, campus trade or forced compensation'},
  G0201:{disposition:'review-first',conditionalKinds:['summer-camp','winter-camp'],needs:'legitimate break, on-site student author, existing permitted adult referral; no fabricated authority or conclusion'},
  G0003:{disposition:'hold-explicit-normal-school',needs:'ordinary-school wording and a real site-reporting channel'},
  G0008:{disposition:'hold-lunch-services',needs:'real noon/lunch and food-service availability in all branches'},
  G0197:{disposition:'exclude-without-PE',needs:'actual regular PE and authorized activity'},
  G0264:{disposition:'hold-assignment',needs:'ordinary assignment and legitimate voice-use context'},
  G1532:{disposition:'exclude-fixed-class-meeting',needs:'real alternate-week Friday period 7 class meeting and existing safeguards'}
 };record.review=table[record.id];
}
const versionPins={mainAtStart:'9de9eb5e4cabd692a712cf9478f0a1060d4fc0f1',source:'61bea556ed10b4bd2a6fdc972a0edd365c3b0b6a',
 ghPages:'cff50acc35f97441c0006285bea6e93784eed3d3',release:'f501ebde25a1752928e5c45e38cab22b8424a48cfeea58fc5235886fd22ceb9f'};
console.log(JSON.stringify({versionPins,ledgerByDayKind,calendar:V,catalogueVersion,range,gDayKinds,gLegacyDayKinds:counts(g.filter(s=>legacy[s.id]),s=>legacy[s.id].dayKinds.join(',')),
 gCatalogConditionsExplicitCamp:g.filter(s=>/暑輔|寒輔|暑期輔導|寒假輔導/.test(s.requiredConditions)).map(s=>s.id),
 replayEvidence,stages,shortlist,counterfactual}).replaceAll('},{"date"','},\n{"date"'));
