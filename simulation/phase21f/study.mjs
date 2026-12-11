/** 21-F isolated recommendation. Nothing here is loaded by formal policy. */
import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
import {ABILITY_NAMES,STATE_NAMES} from '../../src/player/panel.js';
import {restoreSave} from '../../src/storage/format.js';
import {hasBalance21D} from '../../src/player/phase21d-balance.js';
import {careerResult} from '../../src/runtime/career.js';
import {runtimeOf} from '../../src/runtime/model.js';
import {PHASE20_RATING_KEY,CLASS_RATING_CODES,RELATION_RATING_CODES,REVERSED_RELATION_RATING_CODES,validatePhase20RatingData} from '../../src/runtime/phase20-rating-data.js';
import {PHASE20_RATING_POLICY,PHASE20_RATING_WEIGHTS,scorePhase20RatingCandidate} from '../../src/runtime/phase20-rating.js';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
export const recommended=Object.freeze({k3:4,k4:4,gradeThresholds:Object.freeze([
 {grade:'A',min:80},{grade:'B',min:70},{grade:'C',min:60},{grade:'D',min:50},{grade:'E',min:0}
].map(Object.freeze))});
const uniform=(keys,x)=>Object.fromEntries(keys.map(k=>[k,x]));
const rel=x=>Object.fromEntries(RELATION_RATING_CODES.map(k=>[k,REVERSED_RELATION_RATING_CODES.includes(k)?100-x:x]));
/** These inputs are exclusively for checking formulas, not truly completed lives. */
export function synthetic({s1=50,s2=50,d3=0,student=0,caregiver=0,extra={}}={}){
 const t={careerId:'fixture:career',classId:'fixture:class'};
 return {version:1,opening:{...t,date:'2026-07-20',studentCount:40,caregiverCount:76,value:50},terminal:{
  ...t,date:'2029-06-29',abilities:uniform(ABILITY_NAMES,s1),states:uniform(STATE_NAMES,s2),
  classStudents:{'fixture:student':uniform(CLASS_RATING_CODES,50+d3)},
  relationshipStudents:{'fixture:student':rel(50+student)},
  relationshipCaregivers:{'fixture:caregiver':rel(50+caregiver)},...extra
 }};
}
/** A user-authorized save import must independently pass the game's full save,
 * identity, evidence and terminal gates. A report or asserted score is not a save. */
export function qualifySavedTerminal(encoded){
 assert.equal(typeof encoded,'string','Pass a serialized game save');
 const payload=restoreSave(encoded), w=payload.world, r=runtimeOf(w), done=careerResult(w);
 assert.ok(hasBalance21D(w),'requires approved 79-15-52 opening contract');
 assert.ok(done?.type==='career-completion'&&done.at.date==='2029-06-29'&&w.position.date==='2029-06-29','requires the formal 2029-06-29 completion receipt');
 assert.equal(r.history.filter(h=>h.type==='p-career-complete'&&h.data.storyId?.startsWith('P6-')).length,4);
 const data=w.extensions[PHASE20_RATING_KEY];
 assert.ok(data?.terminal,'requires validated pre-archive rating records');
 validatePhase20RatingData(data,w.identity.careerId,data.opening.classId,w);
 return {kind:'formal-save-terminal',careerId:w.identity.careerId,classId:data.opening.classId,
  date:done.at.date,completionId:done.id,versions:w.versions,policy:'79-15-52',difficulty:r.plan.career?.difficulty??null,
  saveSha256:createHash('sha256').update(encoded).digest('hex'),data};
}
const clampBounds=[-50,-20,-12.5,-10,-5,-1,0,1,5,10,12.5,20,50];
const results=(x,calibration=recommended)=>scorePhase20RatingCandidate(synthetic(x),calibration);
const rounded=x=>Math.round(x*1e8)/1e8;
function one(k,delta,axis){
 const x=axis==='s3'?{d3:delta}:{student:delta,caregiver:delta};
 const p=results(x,{...recommended,k3:k,k4:k});
 return {delta,component:p.components[axis],score:rounded(p.score),grade:p.grade};
}
export function sensitivity(){
 assert.deepEqual(PHASE20_RATING_POLICY,{k3:null,k4:null,gradeThresholds:null});
 const K=[2,3,4,5,6,8];
 return {type:'mathematical-sensitivity-not-empirical',policyUnchanged:PHASE20_RATING_POLICY,
  weights:PHASE20_RATING_WEIGHTS,recommended,
  selectionRule:{designAnchorDelta:10,designAnchorS3S4:90,headroomBeforeCap:2.5,
   rationale:'Positive/negative symmetry; leave headroom beyond ±10 without erasing a one-point change. Both deltas use the same 0–100 scale.'},
  comparison:K.map(k=>({k,capAtAbsDelta:50/k,totalSlopeBeforeClamp:{delta3:.30*k,delta4:.25*k,student:.2*k,caregiver:.05*k},
   s3:clampBounds.map(d=>one(k,d,'s3')),s4:clampBounds.map(d=>one(k,d,'s4')),
   designGridSaturated:clampBounds.filter(d=>Math.abs(d)>=50/k).length})),
  cases:Object.fromEntries(Object.entries({neutral:{},studentGain:{student:10},caregiverGain:{caregiver:10},mixed:{student:10,caregiver:-10},
   equalGradeAnchor70:{s1:70,s2:70,d3:5,student:5,caregiver:5},
   highAll:{s1:100,s2:100,d3:50,student:50,caregiver:50},lowAll:{s1:0,s2:0,d3:-50,student:-50,caregiver:-50}
  }).map(([label,input])=>{const r=results(input);return [label,{input,components:r.components,score:rounded(r.score),grade:r.grade}];})),
  rankingCounterexample:{profiles:{teacherHeavy:{s1:75,s2:75},relationHeavy:{s1:60,s2:60,d3:5,student:6,caregiver:1}},
   ordered:K.map(k=>({k,teacherHeavy:rounded(results({s1:75,s2:75},{...recommended,k3:k,k4:k}).score),
    relationHeavy:rounded(results({s1:60,s2:60,d3:5,student:6,caregiver:1},{...recommended,k3:k,k4:k}).score)}))},
  neutralSensitivity:{S3:50,S4:50,T:'27.5+0.35S1+0.10S2',range:[27.5,72.5]},
  empirical:{status:'not evaluated in this mathematical artifact',source:'formal-pair-results.json'}};
}
const qs=(a,p)=>{const v=[...a].sort((x,y)=>x-y),i=p*(v.length-1),lo=Math.floor(i);return v[lo]+(v[Math.ceil(i)]-v[lo])*(i-lo);};
export function analyzeSavedTerminals(encodedSaves){
 const rows=encodedSaves.map(qualifySavedTerminal);
 assert.equal(new Set(rows.map(r=>r.careerId)).size,rows.length,'duplicate career cannot enter calibration');
 assert.ok(rows.every(r=>['easy','normal','hard'].includes(r.difficulty)),'verified matching difficulty required');
 assert.ok(new Set(rows.map(r=>JSON.stringify(r.versions))).size<=1,'mixed game contract versions');
 const cases=[];
 for(const [k3,k4] of [[3,3],[4,4],[5,5],[4,5],[5,4]]){
  const p={...recommended,k3,k4},scored=rows.map(r=>({d:r.difficulty,out:scorePhase20RatingCandidate(r.data,p)}));
  const groups={};
  const base=rows.map(r=>scorePhase20RatingCandidate(r.data,recommended).score);
  for(const group of ['easy','normal','hard','all']){
   const xs=scored.filter(r=>group==='all'||r.d===group);
   const stats=a=>a.length?{mean:a.reduce((x,y)=>x+y,0)/a.length,p10:qs(a,.1),p50:qs(a,.5),p90:qs(a,.9),zero:a.filter(v=>v===0).length,hundred:a.filter(v=>v===100).length}:null;
   groups[group]={n:xs.length,total:stats(xs.map(x=>x.out.score)),components:Object.fromEntries(['s1','s2','s3','s4'].map(s=>[s,stats(xs.map(x=>x.out.components[s]))])),
    grades:Object.fromEntries(recommended.gradeThresholds.map(({grade})=>[grade,xs.filter(x=>x.out.grade===grade).length]))};
  }
  let strictRankSwaps=0;
  scored.forEach((x,i)=>scored.slice(i+1).forEach((y,j)=>{if((x.out.score-y.out.score)*(base[i]-base[i+1+j])<0)strictRankSwaps++;}));
  cases.push({k3,k4,groups,strictRankSwapsAgainstRecommended:strictRankSwaps});
 }
 return {type:'verified-saves-only',caveat:'Caller must independently establish the same engine and content revision, seed ledger and card strategy; saves alone do not attest those metadata.',provenance:rows.map(({data,...other})=>other),cases};
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
 const [, ,mode,...paths]=process.argv;
 const result=mode==='--saves'?analyzeSavedTerminals(paths.map(p=>readFileSync(p,'utf8'))):sensitivity();
 console.log(JSON.stringify(result,null,2));
}
