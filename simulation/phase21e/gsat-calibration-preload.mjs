// Research-only hooks: no game or save changes. Run with PHASE21E_ADOPTED=1.
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
import {registerHooks} from 'node:module';
const mode=process.env.GSAT_MODE??'live';
const profiles=mode==='live'?null:JSON.parse(readFileSync(process.env.GSAT_PROFILES,'utf8'));
const official=JSON.parse(readFileSync(new URL('./ceec-111-115.json',import.meta.url)));
const captured=[];
const width=Object.fromEntries(official.subjects.map((s,i)=>[s,official.normalizedMean[i]]));
assert.equal(process.env.PHASE21E_ADOPTED,'1');
assert(['live','A','B','C'].includes(mode));
globalThis.__gsatResearch=(personId,subject,B,noise)=>{
  assert(B>=0&&B<=100&&noise>=-5&&noise<=5);
  const par=profiles?.[subject];
  const raw=(mode==='B'?B+par.offset:mode==='C'?par.center+par.slope*(B-75):B)+noise;
  const S=Math.max(0,Math.min(100,raw));
  captured.push({seed:globalThis.__phase21eSeed,personId,subject,B,noise,S});
  return mode==='live'?Math.round(S):S;
};
process.on('exit',code=>{if(!code)writeFileSync(process.env.GSAT_CAPTURE,JSON.stringify(captured)+'\n');});
globalThis.__gsatResearchGrade=(s,v)=>mode==='live'?Math.round(v*15/100):v===0?0:Math.min(15,Math.ceil(v/width[s]));
const once=(s,a,b)=>{assert.equal(s.split(a).length,2,'Pinned source anchor changed: '+a);return s.replace(a,b);};
registerHooks({load(url,context,next){
  const result=next(url,context);
  if(url.endsWith('/src/academics/learning.js')){
    const s=String(result.source);
    const old='rng.uniform(35,85)+rng.uniform(35,85)+rng.uniform(35,85)';
    const approved='rng.uniform(45,95)+rng.uniform(45,95)+rng.uniform(45,95)';
    return {...result,source:s.includes(approved)?s:once(s,old,approved)};
  }
  if(!url.endsWith('/src/academics/admissions.js'))return result;
  let s=once(String(result.source),'clamp(mastery*.65+p.preparation*.2+readiness(l)*.15+rng.uniform(-5,5))','globalThis.__gsatResearch(p.personId,subject,mastery*.65+p.preparation*.2+readiness(l)*.15,rng.uniform(-5,5))');
  s=once(s,'[k,Math.round(v*15/100)]','[k,globalThis.__gsatResearchGrade(k,v)]');
  return {...result,source:s};
}});
