/** Fixed-seed parity against the formal T/G selector, including RNG state.
 * Exact ONLY where the official eligibility engine has already admitted the
 * whole 40-person roster for exactly one student role per candidate.
 */
import assert from 'node:assert/strict';
import {createRandom} from '../src/numeric/random.js';
import {planTgDraw} from '../src/runtime/tg-draw.js';
import {tgExposureFactor,tgStudentCastWeight} from '../src/runtime/tg-exposure-selection.js';
import {planNumericSingleStudentTg} from './phase21d-numeric-single-role-draw.mjs';

const slots=['early','p1','p2','noon','p5','study1','study2','study3']
 .map(id=>({id,nightStudy:id.startsWith('study')}));
const ids=Array.from({length:40},(_,i)=>'student-'+String(i).padStart(2,'0'));
const casts=ids.map(student_a=>({student_a}));
const source=createRandom(22112026);
let checked=0,totalSelections=0;
for(let iteration=0;iteration<2000;iteration++){
 const exposure=new Uint16Array(40);
 for(let i=0;i<40;i++)exposure[i]=source.integer(0,12);
 if(iteration%3===0)exposure.fill(0);
 if(iteration%5===0)exposure[0]=source.integer(1,8);
 const pending=iteration%4===0?[source.integer(0,39)]:[];
 const candidateCount=source.integer(0,9),candidates=[],numeric=[];
 for(let i=0;i<candidateCount;i++){
  const type=i%3===0?'T':'G',storyId=type==='G'?'G'+String(1+i).padStart(4,'0'):'T1-'+String(1+i).padStart(3,'0');
  const slotIndices=slots.map((_,k)=>k).filter(()=>source.chance(.65));
  if(!slotIndices.length)continue;
  const slotIds=slotIndices.map(j=>slots[j].id);
  candidates.push({storyId,type,slotIds,studentSlots:['student_a'],bindingsBySlot:Object.fromEntries(slotIds.map(slot=>[slot,casts]))});
  numeric.push({storyId,type,slotIndices,fullRoster:true});
 }
 candidates.sort((a,b)=>a.storyId.localeCompare(b.storyId));
 numeric.sort((a,b)=>a.storyId.localeCompare(b.storyId));
 const maximum=exposure.reduce((x,y)=>Math.max(x,y),0);
 const factor=id=>tgExposureFactor(maximum,exposure[ids.indexOf(id)]);
 const priorityChance=[0,.5,1][iteration%3];
 const hasTWindow=iteration%2===0;
 const seed=source.nextUint32(),a=createRandom(seed),b=createRandom(seed);
 const formal=planTgDraw(a,{hasTWindow,candidates,slots,casting:{
  reservedStudentIds:pending.map(i=>ids[i]),priorityChance,
  count:id=>exposure[ids.indexOf(id)],factor,
  roleWeight:(_,key,id)=>tgStudentCastWeight(50,factor(id))}});
 const fast=planNumericSingleStudentTg(b,{hasTWindow,candidates:numeric,slots,exposure,priorityChance,reservedStudentIndices:pending});
 assert.equal(fast.target,formal.target,'Target parity '+iteration);
 assert.deepEqual(fast.categories,formal.categories,'Category parity '+iteration);
 assert.deepEqual(fast.selected.map(x=>({storyId:x.storyId,slotId:slots[x.slotIndex].id,studentId:ids[x.studentIndex],position:x.position,priorityChecked:x.priorityChecked,priorityStudent:x.priorityStudent===null?null:ids[x.priorityStudent]})),
  formal.selected.map(x=>({storyId:x.storyId,slotId:x.slotId,studentId:x.bindings.student_a,position:x.position,priorityChecked:x.priorityChecked,priorityStudent:x.priorityStudent})), 'Selection parity '+iteration);
 assert.deepEqual(b.snapshot(),a.snapshot(),'RNG state parity '+iteration);
 checked++;totalSelections+=fast.selected.length;
}
console.log('NUMERIC_TG_SINGLE_ROLE_PARITY '+JSON.stringify({status:'PASS',cases:checked,selections:totalSelections,rngStateMismatches:0,
 limitation:'Strict one-onsite-student, all-40-eligible, neutral direction-score subset; not general dynamic qualification parity'}));
