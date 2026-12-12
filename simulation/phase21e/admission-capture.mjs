// Extract only entrance-stage academic inputs from the existing no-story research runner.
import assert from 'node:assert/strict';
import {registerHooks} from 'node:module';
import {writeFileSync} from 'node:fs';
const cohorts={};
const termProjection=s=>Object.fromEntries(Object.entries(s.terms).map(([key,t])=>[key,{
 termId:t.termId,year:t.year,grade:t.grade,closed:t.closed??false,assessmentPolicy:t.assessmentPolicy,
 publishedAt:t.publishedAt,studyCompletedAt:t.studyCompletedAt,
 results:t.results?.map(r=>({id:r.id,average:r.average,...(r.courses?.length?{courses:[true]}:{})}))
}]));
const record=()=>cohorts[globalThis.__phase21eSeed]??={steps:[]};
globalThis.__entranceCapture=(s,i,o)=>{
 if(i.action!=='entrance')return;
 const r=record();
 if(i.node==='gsat-release')r.start=structuredClone(s.entrance);
 else if(r.start)r.steps.push({i,students:structuredClone(s.students),terms:termProjection(s)});
};
globalThis.__entranceCaptureEnd=(s,ids,reviewed)=>{
 Object.assign(record(),{ids,reviewed,endTerms:termProjection(s)});
};
process.on('exit',code=>{if(code===0){assert.equal(Object.keys(cohorts).length,4);writeFileSync(process.env.ENTRANCE_CAPTURE,JSON.stringify(cohorts));}});
function once(source,a,b){assert.equal(source.split(a).length,2);return source.replace(a,b);}
registerHooks({load(url,context,next){
 const r=next(url,context);
 if(!url.endsWith('/simulation/phase21e/academic.mjs'))return r;
 let s=once(String(r.source),'const apply=(i)=>applyAcademic(s,i,rng,2);','const apply=(i)=>{const o=applyAcademic(s,i,rng,2);globalThis.__entranceCapture(s,i,o);return o;};');
 s=once(s,"const graduateIds=reviewed.filter","globalThis.__entranceCaptureEnd(s,ids,reviewed);\n const graduateIds=reviewed.filter");
 return {...r,source:s};
}});
