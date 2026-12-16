import test from 'node:test';
import assert from 'node:assert/strict';
import {allowsRoutineButton,visibleRoutineChoices} from '../web/ordinary-progression.js';

const request=(activity)=>({operations:[{type:'school-action',activity}]});
test('P-01 hides ordinary routine choices and never offers or runs class-talk',()=>{
 const choices=[['routine','維持日常'],['class-talk','與全班交流'],['rest','休息'],['private-life','私人生活']];
 for(const kind of ['school','summer-camp','winter-camp','weekend','holiday']){
  const day={kind};
  assert.deepEqual(visibleRoutineChoices(day,choices),[]);
  for(const activity of ['routine','rest','automatic','supervise'])assert.equal(allowsRoutineButton(day,request(activity)),true);
  for(const activity of ['classwork','class-talk','private-life','prepare'])assert.equal(allowsRoutineButton(day,request(activity)),false);
 }
 assert.deepEqual(visibleRoutineChoices({kind:'spring-festival'},choices),choices.filter(([id])=>id!=='class-talk'));
 assert.equal(allowsRoutineButton({kind:'grade3-saturday'},request('class-talk')),false);
 assert.equal(allowsRoutineButton({kind:'school'},{operations:[{type:'read-semester-review'}]}),true);
});

import {zeroDayCard,beforeZeroDay} from '../web/ordinary-progression.js';
test('P-04 uses the same saved line after reload and defers to formal story and calendar stops',()=>{
 const position={date:'2026-07-24',slotId:'private'};
 const day={kind:'summer-camp',exam:false,holiday:[],activities:[],slots:[{id:'early'},{id:'private'}]};
 const next={status:'action',request:{id:'same-revision',operations:[{type:'advance-time',steps:1}]}};
 const input={day,position,next,zeroLine:'原文',rows:[{type:'campus'},{type:'time'},{type:'tg-career-draw'}]};
 assert.deepEqual(zeroDayCard(input),zeroDayCard(structuredClone(input)));
 assert.deepEqual(zeroDayCard(input),{date:position.date,line:'原文',request:next.request});
 for(const type of ['tg-career-start','p-career-complete','story','phase20-avg-finish'])assert.equal(zeroDayCard({...input,rows:[...input.rows,{type}]}),null);
 assert.equal(zeroDayCard({...input,rows:[{type:'stage',data:{calendarAdmission:true,definitionId:'formal:real'}}]}),null);
 assert.ok(zeroDayCard({...input,rows:[{type:'stage',data:{definitionId:'procedure:campus'}}]}));
 for(const kind of ['weekend','long-vacation','spring-festival','grade3-saturday','holiday','aftercare'])assert.equal(zeroDayCard({...input,day:{...day,kind}}),null);
 assert.equal(zeroDayCard({...input,next:{status:'review-required'}}),null);
 assert.equal(zeroDayCard({...input,position:{...position,slotId:'early'}}),null);
 assert.equal(zeroDayCard({...input,zeroLine:null}),null);
});

import {ordinaryPool,ordinaryJournal,narrationRequestId,narrationDuration,narrationLine,narrationCounts} from '../web/ordinary-progression.js';
import {readFileSync} from 'node:fs';
test('P-03 exact duration, all four independent cycles and calendar fences',()=>{
 for(const [n,ms] of [[11,null],[12,2000],[15,2000],[16,2500],[20,2500],[21,3000],[25,3000],[26,3500],[30,3500],[31,null]])
  assert.equal(narrationDuration('字'.repeat(n)+'　，！'),ms);
 for(const [id,count] of Object.entries(narrationCounts)){
  const {lines}=JSON.parse(readFileSync(new URL('../content/narration/transitions/'+id+'.json',import.meta.url)));
  assert.equal(lines.length,count);
  assert.equal(narrationLine(id,count-1,lines),lines.at(-1));
  assert.equal(narrationLine(id,count,lines),lines[0]);
  assert.ok(lines.every(l=>narrationDuration(l)!==null));
 }
 const day={activities:[],exam:null,holiday:[],slots:[{id:'morning',activityIds:[]}]};
 for(const kind of ['weekend','holiday'])assert.equal(ordinaryPool({...day,kind},'morning'),'holiday-morning');
 for(const kind of ['school','summer-camp','winter-camp'])assert.equal(ordinaryPool({...day,kind},'morning'),'weekday');
 for(const kind of ['spring-festival','long-vacation','grade3-saturday','aftercare'])assert.equal(ordinaryPool({...day,kind},'morning'),null);
 assert.equal(ordinaryPool({...day,kind:'school',slots:[{id:'morning',protected:true,activityIds:['assembly']}]},'morning'),null);
});
test('P-03 sequence uses only completed, committed and owned slot markers; cold read agrees',()=>{
 const runtime={history:[],commits:[]};
 const world={identity:{attemptId:'slot-one'},extensions:{'teacher-hell/world':runtime}};
 const accept=(pool,activity,cursor,{finished=true,bind=true}={})=>{
  const attemptId='slot-one',expectedRevision=runtime.commits.length,id=narrationRequestId(attemptId,expectedRevision,pool),hid='h'+cursor;
  const request={id,expectedRevision,operations:[{type:'school-action',activity}],calendarContext:{kind:'routine'}};
  runtime.commits.push({id,attemptId,revision:expectedRevision+1,request:JSON.stringify(request),historyIds:bind?[hid]:[]});
  if(finished)runtime.history.push({id:hid,attemptId,cursor,type:'slot-complete',operationId:id});
 };
 accept('weekday','routine',0);const prior=ordinaryJournal(world);
 accept('holiday-morning','rest',1);accept('holiday-evening','class-talk',2);
 accept('holiday-afternoon','rest',3,{finished:false});
 accept('weekday','automatic',4,{bind:false});accept('weekday','automatic',5);
 const now=ordinaryJournal(world,prior);
 assert.deepEqual(now,ordinaryJournal(structuredClone(world)));
 assert.deepEqual(now.counts,{weekday:2,'holiday-morning':1,'holiday-afternoon':0,'holiday-evening':0});
 assert.equal(now.index,1);
 const other=structuredClone(world);other.identity.attemptId='slot-two';
 assert.deepEqual(Object.values(ordinaryJournal(other,now).counts),[0,0,0,0]);
});

test('P-04 splits the last school-action before confirmation without creating an advance',()=>{
 const request={id:'slot',operations:[{type:'school-action',activity:'rest'}]};
 const result=beforeZeroDay(request,{kind:'idle',activityIds:[]});
 assert.deepEqual(result.operations,[{type:'campus',activity:'rest'},{type:'finish-slot',completedActivityIds:[]}]);
 assert.equal(result.id,request.id);
 assert.deepEqual(beforeZeroDay(request,{kind:'period',activityIds:[]}).operations,[{type:'finish-slot',completedActivityIds:[]}]);
});
