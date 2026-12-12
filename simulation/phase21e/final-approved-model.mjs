/** 21-E isolated reference. Never imported by formal game. */
import {readFileSync} from 'node:fs';
const json=p=>JSON.parse(readFileSync(new URL(p,import.meta.url),'utf8'));
const ast=json('./ceec-ast-111-115.json'), gsat=json('./ceec-gsat-distribution-111-115.json');
export const SEEDS=Object.freeze([2400189059,3768721844,3948848584,4036858004]);
export const GSAT=Object.freeze({
 國文:Object.freeze([44.49,2.19]),英文:Object.freeze([35.9572,3.30]),數學A:Object.freeze([45.4400,2.07]),
 數學B:Object.freeze([36.18,3.00]),社會:Object.freeze([42.10,3.00]),自然:Object.freeze([55.7287,3.15])
});
export const SUBJECT=Object.freeze({center:55,slope:1.2,reference:75,noise:[-5,5],precision:2,weights:[.65,.20,.15]});
const mean=x=>x.reduce((a,b)=>a+b,0)/x.length;
const band=(x,lo,hi)=>Number.isFinite(x)&&x>=lo&&x<=hi;
const cents=x=>Math.floor(x*100+.5+1e-9);
export function scoreGsat(subject,B,epsilon){
 if(!Object.hasOwn(GSAT,subject)||!band(B,0,100)||!band(epsilon,-5,5))throw Error('unverified GSAT input');
 const [c,a]=GSAT[subject];return Math.max(0,Math.min(100,c+a*(B-75)+epsilon));
}
export function gradeFromPercent(score,width,rawMax,maxGrade){
 if(!band(score,0,100)||!(width>0)||!(rawMax>0)||![15,60].includes(maxGrade))return null;
 const toRaw=s=>cents(s*rawMax/100);
 const raw=toRaw(score);if(raw===0)return 0;
 for(let k=1;k<maxGrade;k++)if(raw<=toRaw(k*width))return k;
 return maxGrade;
}
export const astScale=Object.fromEntries(ast.subjects.map((s,i)=>{
 const rows=ast.years.filter(y=>y.width[i]!=null&&(y.year<115||y.verification?.width==='official-direct'));
 return [s,{years:rows.map(y=>y.year),width:mean(rows.map(y=>y.width[i]*100/y.rawMax[i])),rawMax:100}];
}));
export const gsatScale=Object.fromEntries(gsat.subjects.map((s,i)=>[s,{
 years:gsat.years.map(y=>y.year), rawMax:gsat.years[0].rawMax[i], width15:mean(gsat.years.map(y=>y.width[i]*100/y.rawMax[i])),width60:gsat.normalizedMean60[i]
}]));
export function subjectGrade(score,s){
 const t=astScale[s];return t?gradeFromPercent(score,t.width,t.rawMax,60):null;
}
export function gsatGrade(score,s,scale=15){
 const t=gsatScale[s];return t?gradeFromPercent(score,scale===60?t.width60:t.width15,t.rawMax,scale):null;
}
// Minimum evidence gates for future standalone backup route contract; no offer is invented.
export function backupState(e){
 if(!e||!e.acceptedPath||!e.routeVerified||e.employment||e.confirmedOther)return 'ineligible';
 if(!e.registration)return 'planned';
 if(!e.registration.inTime||!e.registration.validChoice)return 'invalid-registration';
 if(!e.documents)return 'registered';
 const d=e.documents;
 if(!(d.verified&&d.routeAccepts&&((d.diploma===true)||(d.equivalenceVerified&&d.supportingEvidence))))return 'documents-not-approved';
 if(!e.selection)return 'documents-approved';
 const s=e.selection;
 if(!s.completed||!s.published)return 'review-pending';
 if(!s.meetsMinimum||s.decision==='rejected')return 'rejected';
 if(s.decision==='waitlist'&&!s.promoted)return 'waitlist';
 if(!s.withinCapacity||!(s.decision==='regular'||s.decision==='waitlist'&&s.promoted))return 'unconfirmed';
 return e.confirmed?.inTime&&e.confirmed?.receipt?'confirmed':'admitted-pending';
}
