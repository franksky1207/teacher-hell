import assert from 'node:assert/strict';
import test from 'node:test';
import {createCandidate} from '../src/player/creation.js';
import {createCareerOpening} from '../src/runtime/opening.js';
import {runtimeOf} from '../src/runtime/model.js';
import {tgCareerEventIdentity,tgCareerProgress,tgCareerStatus,tgDrawRecord,enableTgCareerHistoryIndex} from '../src/runtime/tg-career-state.js';

const reservation={date:'2026-07-20',slotId:'example',storyId:'G0001'};
const extension='teacher-hell/world';

test('owned journal keeps the first lifecycle row, follows append and replacement, and does not carry over to clones',()=>{
 const w={identity:{attemptId:'attempt:example'},extensions:{[extension]:{history:[]}}};
 const r=w.extensions[extension];
 const {eventId}=tgCareerEventIdentity(w,reservation);
 const row=(phase,data={})=>({type:'tg-career-'+phase,eventId,data});
 const update=(expected)=>{
  assert.deepEqual(tgCareerStatus(w,reservation),tgCareerStatus(structuredClone(w),reservation));
  const {started,confirmed,finished}=tgCareerStatus(w,reservation);
  assert.deepEqual({started,confirmed,finished},expected);
 };
 enableTgCareerHistoryIndex(w);
 update({started:false,confirmed:null,finished:false});
 r.history.push(row('start'),row('confirm',{resultId:'R1'}),row('confirm',{resultId:'R2'}));
 update({started:true,confirmed:{resultId:'R1'},finished:false});
 r.history.push(row('finish'));
 update({started:true,confirmed:{resultId:'R1'},finished:true});
 r.history.length=1;
 update({started:true,confirmed:null,finished:false});
 r.history=[row('confirm',{resultId:'R4'})];
 update({started:false,confirmed:{resultId:'R4'},finished:false});
});

test('indexed locks keep formal proposal, current slot and RNG replay identical to ordinary history scans',()=>{
 const w=createCareerOpening({candidate:createCandidate({seed:74,playerId:'teacher',schoolId:'school'}),
  seed:75,taipeiDate:'2026-11-06',difficulty:'normal',subject:'國文',careerKey:'19B-fixed-2'});
 const clone=()=>structuredClone(w);
 const r=runtimeOf(w);
 enableTgCareerHistoryIndex(w);
 const d=tgDrawRecord(w);
 assert.deepEqual(d,tgDrawRecord(clone()));
 assert.deepEqual(tgCareerProgress(w,true),tgCareerProgress(clone(),true));
 const at={...w.position};
 r.history.push({type:'tg-career-draw',at,attemptId:w.identity.attemptId,data:d});
 assert.deepEqual(tgCareerProgress(w,true),tgCareerProgress(clone(),true));
 assert.throws(()=>tgDrawRecord(w),/不重新抽選/);
 const next=tgCareerEventIdentity(w,{...d.selected[0],date:at.date});
 r.history.push({type:'tg-career-finish',eventId:next.eventId});
 assert.deepEqual(tgCareerProgress(w,true),tgCareerProgress(clone(),true));
 r.history.pop();
 r.history.pop();
 assert.deepEqual(tgDrawRecord(w),d);
});
