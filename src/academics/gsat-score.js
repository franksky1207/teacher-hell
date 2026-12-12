// 21-E FINAL-APPROVED-SPEC: ratios sourced from the 111–115 CEEC tables.
// Used as a scoring primitive, not authority to hold or publish an examination.
import {need} from './rules.js';

export const GSAT_CALIBRATED_V1='ceec-111-115-calibrated-v1';
export const GSAT_SUBJECTS=Object.freeze(['國文','英文','數學A','數學B','社會','自然']);
const PARAMETERS=Object.freeze({
 國文:[44.49,2.19],英文:[35.9572,3.30],數學A:[45.44,2.07],
 數學B:[36.18,3],社會:[42.10,3],自然:[55.7287,3.15],
});
const COMPONENTS={社會:['歷史','地理','公民'],自然:['物理','化學','生物','地球科學']};
const mean=xs=>xs.reduce((a,b)=>a+b,0)/xs.length;
const inRange=(x,low,high)=>Number.isFinite(x)&&x>=low&&x<=high;
const cents=x=>Math.floor(x*100+.5+1e-9);

const SCALE={
 國文:{rawMax:100,width15:5.249065999999999,width60:1.312266},
 英文:{rawMax:100,width15:6.1576,width60:1.5394},
 數學A:{rawMax:100,width15:5.990666,width60:1.497666},
 數學B:{rawMax:100,width15:6.326668,width60:1.581668},
 社會:{rawMax:144,width15:5.518425000000001,width60:1.379605555556},
 自然:{rawMax:128,width15:6.162915625,width60:1.540728125},
};

function rowForRaw(subject,rawCents,status){
 const scale=SCALE[subject];
 need(scale&&Number.isInteger(rawCents)&&rawCents>=0&&rawCents<=scale.rawMax*100,'invalid GSAT subject/raw score');
 const grade=(width,ceiling)=>{
  if(!rawCents)return 0;
  for(let k=1;k<ceiling;k++)if(rawCents<=cents(k*width*scale.rawMax/100))return k;
  return ceiling;
 };
 return {status,raw:rawCents/100,rawMax:scale.rawMax,grade15:grade(scale.width15,15),grade60:grade(scale.width60,60)};
}

export function gsatSubjectResult(subject,ability,epsilon){
 need(Object.hasOwn(PARAMETERS,subject)&&inRange(ability,0,100)&&inRange(epsilon,-5,5),'invalid GSAT ability/noise');
 const [centre,slope]=PARAMETERS[subject];
 const percent=Math.max(0,Math.min(100,centre+slope*(ability-75)+epsilon));
 return rowForRaw(subject,cents(percent*SCALE[subject].rawMax/100),'present');
}

/** This function never infers registration, attendance or dates. The caller
 * must prove them. Distinguish a missing qualification from a recorded zero. */
export function scoreGsatSitting(learner,preparation,attendance,rng){
 const overall=mean(Object.values(learner.subjects).map(row=>mean([row.state,row.participation,row.attendance])));
 need(inRange(preparation,0,100)&&inRange(overall,0,100),'invalid GSAT preparation or learning state');
 return Object.fromEntries(GSAT_SUBJECTS.map(subject=>{
  const status=attendance[subject];
  need(['present','absent','not-registered'].includes(status),'GSAT sitting status required');
  if(status==='not-registered')return [subject,{status,raw:null,rawMax:SCALE[subject].rawMax,grade15:null,grade60:null}];
  if(status==='absent')return [subject,rowForRaw(subject,0,status)];
  const mastery=mean((COMPONENTS[subject]??[subject]).map(key=>{
   const value=learner.subjects[key]?.mastery;
   need(inRange(value,0,100),'invalid GSAT subject mastery');
   return value;
  }));
  return [subject,gsatSubjectResult(subject,.65*mastery+.20*preparation+.15*overall,rng.uniform(-5,5))];
 }));
}

export function validGsatMark(subject,row){
 if(!row||row.status!=='present'||!SCALE[subject]||row.rawMax!==SCALE[subject].rawMax||!inRange(row.raw,0,row.rawMax))return false;
 const expected=rowForRaw(subject,cents(row.raw),'present');
 return expected.raw===row.raw&&expected.grade15===row.grade15&&expected.grade60===row.grade60;
}
