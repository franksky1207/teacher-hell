/** 21-E final approved AST scores. Actual registration, attendance, dates and
 * publication belong to the official admissions journal. */
import {need} from './rules.js';

export const AST_POLICY='ceec-ast-approved-v1';
export const AST_SUBJECTS=Object.freeze({
 '數學甲':'數學A','數學乙':'數學B','歷史':'歷史','地理':'地理',
 '公民與社會':'公民','物理':'物理','化學':'化學','生物':'生物',
});
const widths=Object.freeze({'數學甲':1.4885425,'數學乙':1.66667,歷史:1.493,地理:1.52096,
 '公民與社會':1.45583,物理:1.5271225,化學:1.5724175,生物:1.536835});
const valid=(n,min=0,max=100)=>Number.isFinite(n)&&min<=n&&n<=max;
const cents=n=>Math.floor(n*100+.5+1e-9);
const mean=xs=>xs.reduce((a,b)=>a+b,0)/xs.length;
export function astGrade60(subject,raw){
 need(Object.hasOwn(widths,subject)&&valid(raw),'invalid AST raw score or subject');
 const points=cents(raw);
 if(!points)return 0;
 for(let k=1;k<60;k++)if(points<=cents(widths[subject]*k))return k;
 return 60;
}

export function scoreAstSubject(subject,ability,epsilon){
 need(valid(ability)&&valid(epsilon,-5,5),'invalid AST ability or noise');
 const raw=cents(Math.min(100,Math.max(0,55+1.2*(ability-75)+epsilon)))/100;
 return {raw,grade:astGrade60(subject,raw),status:'present'};
}

/** Only explicit preparations and observed sitting statuses are eligible.
 * No registration/attendance is inferred from interests or from the clock. */
export function scoreAstSitting(learner,preparation,attendance,rng){
 need(valid(preparation),'invalid AST preparation');
 const overall=mean(Object.values(learner.subjects).map(row=>{
  need([row.state,row.participation,row.attendance].every(v=>valid(v)),'invalid AST learning state');
  return mean([row.state,row.participation,row.attendance]);
 }));
 need(valid(overall),'invalid AST overall learning state');
 return Object.fromEntries(Object.entries(attendance).map(([s,status])=>{
  need(Object.hasOwn(AST_SUBJECTS,s)&&['present','absent','not-registered'].includes(status),'invalid AST sitting status or subject');
  if(status==='not-registered')return [s,{raw:null,grade:null,status}];
  if(status==='absent')return [s,{raw:0,grade:0,status}];
  const master=learner.subjects[AST_SUBJECTS[s]]?.mastery;
  need(valid(master),'invalid AST mastery');
  return [s,scoreAstSubject(s,.65*master+.2*preparation+.15*overall,rng.uniform(-5,5))];
 }));
}
