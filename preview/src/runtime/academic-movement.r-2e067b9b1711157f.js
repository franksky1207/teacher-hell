/** Boundary-only transfer policy. The canonical enrollment and school history
 * own the identities and FIFO pairing; a dated decision only fences replays. */
import {yearData,SENIOR_CALENDAR_VERSION} from "../calendar/calendar.r-2e067b9b1711157f.js";
import {createRandom} from '../numeric/random.js';
import {homeroomMovementBudget} from "../world/registry.r-5dc4b494a07ab653.js";
import {COMPLETE_RECORDS,COMPLETE_RECORDS_KEY} from "../academics/complete-records.r-5dc4b494a07ab653.js";
import {createId} from "../contracts/foundation.r-3167398ef2bdbf6b.js";

const dates=(from,to)=>Array.from({length:to-from+1},(_,i)=>yearData(from+i));
const winters=dates(2027,2029);
const outDates=new Set([...winters.map(y=>y.winterFinal),...dates(2027,2028).map(y=>y.springFinal)]);
export const TRANSFER_ACADEMIC_POLICY='phase25-transfer-academics-v1';
const seniorWinter=yearData(2029,SENIOR_CALENDAR_VERSION);
const inDates=new Set([...winters.map(y=>y.winterCamp),...dates(2027,2028).map(y=>y.summerCamp)]);
export const isSeniorTransferStart=date=>date===seniorWinter.springStart;
export const transferPolicyBoundary=date=>inDates.has(date)||isSeniorTransferStart(date);
export function movementAt(date,boundary,{historical=false,seniorWinterAlreadyChecked=false}={}){
 if(boundary==='review')return outDates.has(date)?'out':null;
 if(boundary!=='enter')return null;
 if(!historical&&date===seniorWinter.winterCamp)return null;
 if(!historical&&date===seniorWinter.springStart)return seniorWinterAlreadyChecked?null:'in';
 return inDates.has(date)?'in':null;
}
export const legacySeniorTransferChecked=history=>history.some(h=>h.type==='school-movement-check'&&
 h.at.date===seniorWinter.winterCamp&&h.data.direction==='in');
export function pendingMovementGenders(rows){
 let queue=[];
 for(const row of rows){
  if(queue.length&&queue[0].direction!==row.direction){if(queue[0].gender!==row.gender)throw new RangeError('Invalid FIFO transfer pairing');queue.shift();}
  else queue.push(row);
 }
 return queue.map(x=>({...x}));
}
function movementSeed(attempt,date,direction){
 let h=2166136261;
 for(const c of JSON.stringify(['phase20-movement-v1',attempt,date,direction]))h=Math.imul(h^c.charCodeAt(0),16777619);
 return h>>>0;
}
export function planAcademicMovement(w,n,direction){
 if(!['in','out'].includes(direction))throw new RangeError('Unknown movement direction');
 const r=w.extensions['teacher-hell/world'],date=w.position.date;
 if(r.history.some(h=>h.type==='school-movement-check'&&h.at.date===date&&h.data.direction===direction))throw new RangeError('Repeated boundary movement check');
 const budget=homeroomMovementBudget(n);
 const pair=pendingMovementGenders(r.history.filter(h=>h.type==='school-movement-check'&&h.data.gender!==null)
  .map(h=>({direction:h.data.direction,gender:h.data.gender})))[0];
 const rng=createRandom(movementSeed(w.identity.attemptId,direction==='in'&&date===seniorWinter.springStart?seniorWinter.winterCamp:date,direction));
 const limited=(direction==='in'?budget.joined:budget.left)>=2,forced=direction==='in'&&!limited&&n.classroom.studentIds.length===38;
 const roll=limited||forced?null:rng.integer(0,9);
 let personId=null,gender=null;
 if(forced||roll===0){
  if(direction==='out'){
   const pool=n.classroom.studentIds.filter(id=>budget.originals.has(id)&&(!pair||pair.direction===direction||pair.gender===n.registry.profiles[id].gender));
   if(!pool.length)throw new RangeError('No eligible original student for departure');
   personId=pool[rng.integer(0,pool.length-1)];gender=n.registry.profiles[personId].gender;
  }else gender=pair&&pair.direction!==direction?pair.gender:rng.integer(0,1)===0?'male':'female';
 }
 return {direction,roll,forced,personId,gender};
}
export function academicMovementOperations(w,n,decision){
 if(!decision.gender)return [];
 const make=kind=>createId(kind,[w.identity.attemptId,'phase20-movement',w.position.date,decision.direction]);
 const eventId=make('event'),stageId=make('stage'),factId=make('fact'),teacher=w.identity.playerId;
 const participants=decision.personId?[teacher,decision.personId]:[teacher],out=decision.direction==='out';
 return [
  {type:'open-event',event:{schemaVersion:1,id:eventId,stageId,definitionId:'procedure:school-affiliation',contentVersion:'phase20-v1',type:'direct',participantIds:participants,choice:null,facts:[],knowledge:[],results:[]}},
  {type:'fact',id:factId,eventId,stageId,subjectIds:participants,witnessIds:[teacher],
   description:out?'期末已完成，本班有一位學生向大家道別，轉往其他學校。':w.position.date===seniorWinter.springStart?'高三下學期開學，老師向本班介紹從外校轉來的新同學。':'寒暑輔開始，老師向本班介紹從外校轉來的新同學。',
   data:{type:'phase20-movement',direction:decision.direction,otherSchool:'外校'},categoryCodes:[],causeIds:[]},
  {type:'school',basisFactId:factId,change:out?
   {type:'school-leave',personId:decision.personId,status:'transferred-out',reason:factId}:
   {type:'school-enroll',personId:null,classId:n.registry.homeClassId,action:'transfer-in',source:factId,gender:decision.gender}}
 ];
}

/** Verify decisions against the pre-movement roster reconstructed from enrolled
 * identities and the same owning commands, never a second population ledger. */
export function validateAcademicMovements(w){
 const r=w.extensions['teacher-hell/world'];
 const history=r.history.filter(h=>h.type==='school-movement-check');
 if(!history.length&&!w.extensions['teacher-hell/annual-observations'])return;
 if(w.versions.rules!=='phase20-direct-v1'){
  if(history.length)throw new RangeError('Movement policy belongs to the direct rule generation');
  return;
 }
 if(!w.extensions['teacher-hell/annual-observations']){
  if(history.length)throw new RangeError('Movement requires a formal career');
  return;
 }
 const registry=w.numeric.evolution.world.registry,original=new Set(registry.cohorts[0].initialStudentIds);
 const active=new Set(original),checked=[],adjusted=new Map();
 const roster=()=>registry.enrollments.filter(e=>original.has(e.personId)||adjusted.has(e.personId))
  .map(e=>original.has(e.personId)?{...e,until:adjusted.get(e.personId)??null}:e);
 const expect=[],modern=new Set(),legacyJanuary=legacySeniorTransferChecked(history);
 let priorDate='2026-07-20';
 for(const h of r.history){
  const boundary=h.type==='semester-review-read'?'review':h.type==='time'&&priorDate!==h.at.date?'enter':null;
  if(h.type==='time')priorDate=h.at.date;
  const policy=h.type==='time'?h.data.transferAcademicPolicy:undefined;
  if(policy!==undefined&&(policy!==TRANSFER_ACADEMIC_POLICY||w.extensions[COMPLETE_RECORDS_KEY]!==COMPLETE_RECORDS||boundary!=='enter'||!transferPolicyBoundary(h.at.date)))
   throw new RangeError('Invalid transfer academic policy boundary');
  const direction=movementAt(h.at.date,boundary,{historical:policy===undefined,
   seniorWinterAlreadyChecked:legacyJanuary});
  if(policy&&direction==='in')modern.add(h.operationId);
  if(direction)expect.push([h.operationId,h.at.date,direction]);
 }
 if(JSON.stringify(expect)!==JSON.stringify(history.map(h=>[h.operationId,h.at.date,h.data.direction])))throw new RangeError('Missing or misplaced academic movement check');
 for(const h of history){
  const {direction}=h.data;
  const pre={...w,identity:{...w.identity,attemptId:h.attemptId},position:{...w.position,...h.at},
   extensions:{...w.extensions,'teacher-hell/world':{history:checked}}};
  const n={classroom:{studentIds:[...active]},registry:{...registry,enrollments:roster()}};
  const calculated=planAcademicMovement(pre,n,direction);
  if(Object.keys(h.data).length!==5||Object.keys(calculated).some(k=>calculated[k]!==h.data[k]))throw new RangeError('Academic movement decision differs from its roster or lock');
  const completion=r.history.find(x=>x.type==='phase20-avg-finish'&&x.data.sourceId===h.id);
  const owner=direction==='out'?completion:h;
  const matching=owner?r.history.filter(x=>x.operationId===owner.operationId&&x.order>owner.order&&x.type==='school'&&['school-leave','school-enroll'].includes(x.data.change.type)):[];
  if(matching.length!==Number(!!calculated.gender&&!!owner))throw new RangeError('Academic movement decision has no unique school receipt');
  if(matching.length){
   const school=matching[0],op=school.data.change,fact=r.facts.find(f=>f.id===school.data.basisFactId);
   if(fact?.data.type!=='phase20-movement'||fact.data.direction!==direction)throw new RangeError('Missing academic movement fact');
   if(direction==='out'){
    if(op.type!=='school-leave'||op.personId!==calculated.personId||op.status!=='transferred-out'||
     !registry.enrollments.some(e=>e.personId===op.personId&&e.until===h.at.date&&e.status===op.status))throw new RangeError('Departure differs from registry');
    active.delete(op.personId);adjusted.set(op.personId,h.at.date);
   }else{
    const enrolled=registry.enrollments.find(e=>e.reason===fact.id&&e.from===h.at.date&&e.classId===registry.homeClassId&&!original.has(e.personId));
    if(op.type!=='school-enroll'||op.gender!==calculated.gender||!enrolled||registry.profiles[enrolled.personId]?.gender!==op.gender||
     ![41,42,43,44].includes(registry.profiles[enrolled.personId].appearance.portraitIndex))throw new RangeError('Arrival differs from registry');
    if(modern.has(h.operationId)){
     const reviews=r.history.filter(x=>x.operationId===h.operationId&&x.type==='academic'&&
      x.data.input.action==='recognize'&&x.data.input.transferReceiptId===school.id);
     if(reviews.length!==1||reviews[0].order<=school.order||reviews[0].data.input.personId!==enrolled.personId)
      throw new RangeError('Transfer lacks its unique academic receipt');
    }
    active.add(enrolled.personId);adjusted.set(enrolled.personId,h.at.date);
   }
  }
  checked.push(h);
 }
}
