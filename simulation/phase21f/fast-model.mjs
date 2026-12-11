/** Reproduce and extend the historical 21-D model only in a temporary tree.
 * Requires an unchanged checkout of the pinned baseline with the study Git objects.
 */
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {readFileSync,writeFileSync,mkdirSync,mkdtempSync,symlinkSync,rmSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {tmpdir} from 'node:os';
import {pathToFileURL} from 'node:url';
const path='simulation/phase21d-round79-search';
const split='79-15-52-summer-first-day-split-card-test';
export const historic='0d0d3b715d19e51b4bf7b38dab84d61768502b00';
const read=(root,file)=>execFileSync('git',['show',historic+':'+path+'/'+file],{cwd:root,encoding:'utf8'});
export async function buildFast(root,{extend=true}={}){
 root=resolve(root);
 const tmp=mkdtempSync(join(tmpdir(),'21f-fast-'));
 try{
  const sources=join(tmp,'historic');mkdirSync(join(sources,split),{recursive:true});
  for(const f of ['engine.mjs',...['variant.mjs','policy.mjs'].map(f=>split+'/'+f)])
   writeFileSync(join(sources,f),read(root,f));
  const setup=await import(pathToFileURL(join(sources,'engine.mjs')));
  const {experimentModel}=await import(pathToFileURL(join(sources,split,'variant.mjs')));
  const old=JSON.parse(read(root,split+'/result-r1.json'));
  const m=experimentModel(setup.build(root,tmp));
  assert.equal(m.activeModelSha,old.controls.baselineModel);
  assert.equal(m.experimentSha,old.controls.variantModel);
  if(extend){
   let code=readFileSync(m.path,'utf8');
   const replace=(from,to)=>{assert.equal(code.split(from).length,2,from);code=code.replace(from,to);};
   const core=new URL('./fast-cast.mjs',import.meta.url).href;
   code=`import {CompactCast,official,gate} from ${JSON.stringify(core)};
`+code;
   replace('const covered=coverage.reduce',`const excluded={};
 for(const d of dates){
  d.fastPool=d.candidates.flatMap(c=>{
   const story=official.get(catalog[c.si].id);
   assert.equal(story?.sha256,catalog[c.si].sha256,'Historical and formal story content differ');
   const reason=gate(story,d.date);
   if(reason){excluded[reason]=(excluded[reason]??0)+1;return [];}
   return [{...c,story}];
  });
 }
 export const proxyCoverage={excludedStoryDays:excluded,availableStories:new Set(dates.flatMap(d=>d.fastPool.map(c=>c.story.id))).size};
 const covered=coverage.reduce`);
   replace('paired=false,strategy=rescueStrategy,probe,trace,experiment','paired=false,strategy=rescueStrategy,probe,trace,experiment,roster,moves=[]');
   replace('rosterIds:roster,','rosterIds:pRoster,');
   replace('const roster=Array.from','const pRoster=Array.from');
   replace(' const studentCodes=NUMERIC_ACTOR_CODES.student,caregiverCodes=NUMERIC_ACTOR_CODES.caregiver;', ' const compact=new CompactCast(roster,\'teacher\',moves);');
   const left=code.indexOf(' const students=Array.from'),right=code.indexOf(' const usedP=[],counts=');
   assert(left>=0&&right>left);code=code.slice(0,left)+code.slice(right);
   replace('  students:students.map(x=>x.slice()),caregivers:caregivers.map(x=>x.slice()),','  compact:compact.snapshot(),');
   replace('  for(let i=0;i<40;i++){students[i].set(checkpoint.students[i]);caregivers[i].set(checkpoint.caregivers[i]);}','  compact.restore(checkpoint.compact);');
   replace('  if(d.eligible){\n   const daily=',`  compact.begin(d.date,d.calendar.kind);
  if(d.eligible){
   const daily=`);
   const start=code.indexOf('   let next=0,nightUsed=false,picked=0;'), stop=code.indexOf('    const pick=paired?');
   assert(start>=0&&stop>start);
   code=code.slice(0,start)+`   let next=0,nightUsed=false,picked=0;
   const dayPlan=[], locked=new Set();
   const available=d.fastPool.flatMap(c=>{
    if(usedTg[c.si])return [];
    const cast=compact.compile(c.story,true);
    if(!cast)return [];
    let storyWeight=1;
    for(const id of cast.allStudents)storyWeight=Math.max(storyWeight,compact.exposureFactors.get(id));
    return [{...c,cast,storyWeight}];
   });
   for(const [position,type] of categories.entries()){
    const pool=available.filter(c=>!locked.has(c.si)&&c.story.type===type&&
     c.slotIndices.some(idx=>idx>=next&&(!nightUsed||!d.numericSlots[idx].nightStudy)));
    const chosen=compact.select(pool,paired?stream(d.date,'tg-story',position):r);
    if(!chosen)continue;
    const slotIndex=chosen.slotIndices.find(idx=>idx>=next&&(!nightUsed||!d.numericSlots[idx].nightStudy));
    next=slotIndex+1;nightUsed||=d.numericSlots[slotIndex].nightStudy;locked.add(chosen.si);
    dayPlan.push({position,chosen});
   }
   for(const {position,chosen} of dayPlan){
    const {si,story}=chosen,data=stories.get(story.id);
    picked++;
`+code.slice(stop);
   const begin=code.indexOf('    const actorBindings=pickTargets'),finish=code.indexOf('    counts[story.type]++');
   assert(begin>=0&&finish>begin);
   code=code.slice(0,begin)+`    compact.apply(effect.effects,chosen.bindings);
    compact.exposed(chosen);
`+code.slice(finish);
   replace('  counts,flags,actorEffects:{student:studentEffects,caregiver:caregiverEffects,unmapped:unmappedEffects},','  rawRating:status===\'COMPLETED\'?compact.measures(abilities,states):null,\n  counts,flags,');
   writeFileSync(join(m.temp,'simulation','phase21f-fast.mjs'),code);
   m.path=join(m.temp,'simulation','phase21f-fast.mjs');m.activeFastSha=setup.sha(code.replaceAll(core,'fast-cast.mjs'));
  }
  const api=await import(pathToFileURL(m.path));
  return {...api,reference:{commit:historic,baseline:setup.baseline,originalSha:m.originalSha,variantSha:m.experimentSha,fastSha:m.activeFastSha??null},
   seedFor:setup.seedFor,parameters:old.parameters,cleanup:()=>rmSync(tmp,{force:true,recursive:true})};
 }catch(e){rmSync(tmp,{force:true,recursive:true});throw e;}
}
