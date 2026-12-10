/** Read all pinned authored effects without opening a world or choosing outcomes. */
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFile, readdir, writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {STATE_NAMES} from '../src/player/panel.js';
import {validatePTeacherDelta,validateTgTeacherDelta,zeroPOffset} from '../src/player/p-state.js';
import {TG_CAREER_CATALOG,loadTGCareerManuscript} from '../src/runtime/tg-career-catalog.js';
import {readStoryMetadata,parseReaderStory} from '../src/runtime/story-manuscript.js';
import {P_CAREER_STORIES} from '../src/runtime/p-career-catalog.generated.js';
import {P6_CAREER_STORIES} from '../src/runtime/p6-career-catalog.generated.js';

const root=new URL('../',import.meta.url);
const bytes=path=>readFile(new URL(path,root));
const hash=buf=>createHash('sha256').update(buf).digest('hex');
const sum=values=>values.reduce((a,b)=>a+b,0);
const round=v=>Number(v.toFixed(10));
const same=(a,b)=>assert.deepEqual(a,b);

export async function loadMentalTgStory(meta){
 const source=await loadTGCareerManuscript(meta.id,{readBytes:bytes,sha256:hash});
 const info=readStoryMetadata(source,meta.id,meta.sourcePath);
 same([info.declaredId,info.type,info.seedId],[meta.id,meta.type,meta.seedId]);
 const story=parseReaderStory(source,info);
 same(story.fourCodes,meta.fourCodes);
 const outcomes=story.results.map(result=>{
  const parts=result.playerStates.split(/[,，]/).map(v=>v.replaceAll(String.fromCharCode(96),'').trim());
  assert.ok(parts.length===4&&parts.every(v=>/^[+-]?\d+$/.test(v)),'Bad state field '+meta.id+'/'+result.id);
  const raw=Object.fromEntries(STATE_NAMES.map((name,i)=>[name,Number(parts[i])]));
  validateTgTeacherDelta(meta.type,raw);
  return {id:result.id,raw};
 });
 const options=Object.fromEntries(story.options.map(({id},i)=>{
  const weights=story.matrix?.[id]??outcomes.map((_,j)=>Number(i===j));
  const total=sum(weights);
  assert.ok(total>0);
  return [id,weights.map(w=>w/total)];
 }));
 return {id:meta.id,type:meta.type,outcomes,options};
}

function add(groups,key,raw,w=1){
 if(w===0)return;
 const g=groups[key]??={rows:0,mass:0,fourStateTotalHistogram:{},states:Object.fromEntries(STATE_NAMES.map(k=>[k,{sum:0,positiveMass:0,negativeMass:0,positiveSum:0,negativeMagnitude:0,histogram:{}}]))};
 g.rows++;g.mass+=w;
 const total=sum(STATE_NAMES.map(k=>raw[k]));
 g.fourStateTotalHistogram[total]=(g.fourStateTotalHistogram[total]??0)+w;
 for(const k of STATE_NAMES){
  const s=g.states[k],v=raw[k];
  s.sum+=v*w;
  s.histogram[v]=(s.histogram[v]??0)+w;
  if(v>0){s.positiveMass+=w;s.positiveSum+=v*w;}
  if(v<0){s.negativeMass+=w;s.negativeMagnitude-=v*w;}
 }
}
function finish(groups){
 const hist=h=>Object.fromEntries(Object.entries(h).map(([k,v])=>[k,round(v)]));
 for(const g of Object.values(groups)){
  const {mass}=g;
  g.mass=round(mass);
  g.fourStateTotalHistogram=hist(g.fourStateTotalHistogram);
  for(const s of Object.values(g.states)){
   s.sum=round(s.sum);
   s.mean=round(s.sum/mass);
   s.positiveRate=round(s.positiveMass/mass);s.zeroRate=round((s.histogram[0]??0)/mass);s.negativeRate=round(s.negativeMass/mass);
   s.positiveMean=round(s.positiveMass?s.positiveSum/s.positiveMass:0);
   s.negativeMeanMagnitude=round(s.negativeMass?s.negativeMagnitude/s.negativeMass:0);
   s.positiveMass=round(s.positiveMass);s.negativeMass=round(s.negativeMass);
   s.positiveSum=round(s.positiveSum);s.negativeMagnitude=round(s.negativeMagnitude);
   s.histogram=hist(s.histogram);
  }
 }
 return groups;
}

export async function auditMentalCorpus(){
 const raw={},optionWeighted={},counts={},gMentalOptionCeilings={};
 const tgIds=new Set(),pIds=new Set();
 const pinned=[];
 for(const entry of TG_CAREER_CATALOG){
  const story=await loadMentalTgStory(entry),type=story.type;
  assert.ok(!tgIds.has(story.id));tgIds.add(story.id);pinned.push([story.id,entry.sha256]);
  counts[type]=(counts[type]??0)+1;
  if(type==='G'){
   const upperBound=Math.max(...story.outcomes.map(x=>x.raw['精神']));
   gMentalOptionCeilings[upperBound]=(gMentalOptionCeilings[upperBound]??0)+1;
  }
  for(const result of story.outcomes){
   for(const key of [type,type+':'+result.id])add(raw,key,result.raw);
  }
  for(const [option,probabilities] of Object.entries(story.options)){
   for(const [i,result] of story.outcomes.entries()){
    const p=probabilities[i];
    add(optionWeighted,type+':uniform-options',result.raw,p/4);
    add(optionWeighted,type+':'+option,result.raw,p);
    add(optionWeighted,type+':'+option+':'+result.id,result.raw,p);
    add(optionWeighted,type+':uniform-options:'+result.id,result.raw,p/4);
   }
  }
 }
 for(const entry of [...P_CAREER_STORIES,...P6_CAREER_STORIES]){
  const category=entry.category;
  const buf=await bytes('content/events-v1/P/'+category+'/'+entry.id+'.json');
  assert.equal(hash(buf),entry.sha256,'P manuscript digest mismatch '+entry.id);
  const source=JSON.parse(buf);
  same([source.id,source.category,source.teacherDelta??null],[entry.id,category,entry.teacherDelta??null]);
  if(entry.teacherDelta)validatePTeacherDelta(category,entry.teacherDelta);
  else assert.ok(['P1','P2','P6'].includes(category),'Missing P state effects '+entry.id);
  assert.ok(!pIds.has(entry.id));pIds.add(entry.id);pinned.push([entry.id,entry.sha256]);
  counts[category]=(counts[category]??0)+1;
  add(raw,category,entry.teacherDelta??zeroPOffset());
  add(raw,'P',entry.teacherDelta??zeroPOffset());
 }
 for(const category of ['P1','P2','P3','P4','P5','P6']){
  const dirs=await readdir(new URL('content/events-v1/P/'+category+'/',root));
  for(const name of dirs.filter(f=>new RegExp('^'+category+'-\\d+\\.json$').test(f)))
   assert.ok(pIds.has(name.slice(0,-5)),'P source absent from runtime catalog: '+name);
 }
 same(counts,{T:648,G:1752,P1:243,P2:63,P3:87,P4:111,P5:102,P6:12});
 same(raw.G.fourStateTotalHistogram,{'-2':7008});
 return {
  states:STATE_NAMES,counts,pinnedSourceDigest:hash(JSON.stringify(pinned.sort(([a],[b])=>a.localeCompare(b,'en')))),
  methodology:{
   gMentalOptionCeilings:'Histogram over G stories of the highest authored mental delta among all four choices. This is an oracle bound for diagnosis only, not an alternate playable policy.',
   raw:'One count per catalog-authored unique outcome (P: one per story). Histograms use signed authored integer increments before multipliers and clamp. Missing P deltas are deliberate zero effects.',
   optionWeighted:'One count of probability mass per story and for each named option: T uses normalized matrix weights (0-weight branches excluded); G uses deterministic A→R1/B→R2/C→R3/D→R4. uniform-options first weights A/B/C/D 1/4 each. Groups with R suffix are conditional on that outcome; mass gives total probability weight before normalization. These are equal-story references, not actual draw frequency, legal availability, measured choices, or realized outcome probabilities.',
  },
  raw:finish(raw),optionWeighted:finish(optionWeighted),
  gMentalOptionCeilings,
 };
}

if(process.argv[1]&&pathToFileURL(resolve(process.argv[1])).href===import.meta.url){
 const out=JSON.stringify(await auditMentalCorpus())+'\n';
 if(process.argv[2])await writeFile(process.argv[2],out);
 else process.stdout.write(out);
}
