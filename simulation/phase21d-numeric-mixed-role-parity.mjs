import assert from 'node:assert/strict';
import {createRandom} from '../src/numeric/random.js';
import {planTgDraw} from '../src/runtime/tg-draw.js';
import {tgExposureFactor,tgStudentCastWeight} from '../src/runtime/tg-exposure-selection.js';
import {planNumericSingleStudentTg} from './phase21d-numeric-single-role-draw.mjs';
const slots=['early','p1','p2','noon','p5','study1','study2','study3'].map(id=>({id,nightStudy:id.startsWith('study')}));
const ids=Array.from({length:40},(_,i)=>'student-'+String(i).padStart(2,'0'));
const singleStudentCasts=ids.map(student_a=>({student_a}));
const source=createRandom(12102026);
let cases=0,selections=0,npcSelections=0;
for(let n=0;n<2500;n++){
 const exposure=new Uint16Array(40);
 for(let i=0;i<40;i++)exposure[i]=n%4===0?0:source.integer(0,10);
 const pending=n%3===0?[source.integer(0,39)]:[];
 const candidateCount=source.integer(0,11),official=[],numeric=[];
 for(let i=0;i<candidateCount;i++){
  const type=i%3===0?'T':'G',roleKind=['student','npc','player'][source.integer(0,2)],
   id=type==='T'?'T1-'+String(i+1).padStart(3,'0'):'G'+String(i+1).padStart(4,'0');
  const slotIndices=slots.map((_,j)=>j).filter(()=>source.chance(.6));
  if(!slotIndices.length)continue;
  const key=roleKind==='student'?'student_a':roleKind==='npc'?'npc_a':'teacher',
   fixed=roleKind==='npc'?'tg-local:'+id+':npc_a':'teacher',
   casts=roleKind==='student'?singleStudentCasts:[{[key]:fixed}],slotIds=slotIndices.map(j=>slots[j].id);
  official.push({storyId:id,type,slotIds,studentSlots:roleKind==='student'?[key]:[],
   bindingsBySlot:Object.fromEntries(slotIds.map(slot=>[slot,casts]))});
  numeric.push({storyId:id,type,slotIndices,roleKind,fullRoster:roleKind==='student'});
 }
 official.sort((a,b)=>a.storyId.localeCompare(b.storyId));
 numeric.sort((a,b)=>a.storyId.localeCompare(b.storyId));
 const maximum=exposure.reduce((a,b)=>Math.max(a,b),0),factor=id=>tgExposureFactor(maximum,exposure[ids.indexOf(id)]);
 const priorityChance=[0,.5,1][n%3],hasTWindow=n%2===0;
 const seed=source.nextUint32(),a=createRandom(seed),b=createRandom(seed);
 const formal=planTgDraw(a,{hasTWindow,candidates:official,slots,casting:{
  reservedStudentIds:pending.map(i=>ids[i]),priorityChance,
  count:id=>exposure[ids.indexOf(id)],factor,
  roleWeight:(candidate,key,id)=>key==='student_a'?tgStudentCastWeight(50,factor(id)):1
 }});
 const fast=planNumericSingleStudentTg(b,{hasTWindow,candidates:numeric,slots,exposure,priorityChance,reservedStudentIndices:pending});
 assert.equal(fast.target,formal.target);
 assert.deepEqual(fast.categories,formal.categories);
 const normalized=fast.selected.map(x=>({storyId:x.storyId,slotId:slots[x.slotIndex].id,
  bound:x.roleKind==='student'?ids[x.studentIndex]:x.roleKind==='npc'?'tg-local:'+x.storyId+':npc_a':'teacher',
  priorityChecked:x.priorityChecked,priorityStudent:x.priorityStudent===null?null:ids[x.priorityStudent]}));
 const expected=formal.selected.map(x=>({storyId:x.storyId,slotId:x.slotId,bound:Object.values(x.bindings)[0],
  priorityChecked:x.priorityChecked,priorityStudent:x.priorityStudent}));
 assert.deepEqual(normalized,expected,'Mixed-role selection mismatch case '+n);
 assert.deepEqual(b.snapshot(),a.snapshot(),'Mixed-role RNG mismatch case '+n);
 selections+=fast.selected.length;
 npcSelections+=fast.selected.filter(x=>x.roleKind!=='student').length;
 cases++;
}
console.log('NUMERIC_TG_MIXED_ROLE_PARITY '+JSON.stringify({status:'PASS',cases,selections,npcPlayerSelections:npcSelections,
 limits:['One role only; all 40 students eligible; NPC is source-certified scene-local, player is teacher',
 'No historical checks, caregiver bindings, transfer/gender filters, or actual personal four-code direction included']}));
