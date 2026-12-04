#!/usr/bin/env node
/** HISTORICAL AUTHORING ONLY. Existing G AVG repairs use g1752-apply-stage3-avg.mjs --repair; never regenerate from heuristics. */
/**
 * G1752 Stage3 SOP V2: source-reviewed AVG presentation authoring for Batch 2.
 * Requires all 348 unfinished stories to have source-specific scene / agency
 * review metadata (including the documented G0616-G0720 supplement).
 * Validates source-result ownership of each extracted quotation before writing.
 * Adds only exact, individually selected, source-backed character quotations.
 * This remains a structured authoring pass, not proof of manual semantic approval.
 * Never generates unsupported dialogue or changes source prose.
 */
import {readFile,writeFile,mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {execFileSync} from 'node:child_process';
import {gBatchInfo} from './story-catalog.js';

const root=resolve(import.meta.dirname,'..');
const plans=JSON.parse(await readFile(join(root,'data/g1752-batch2-sopv2-authored-plan.json'),'utf8')).entries;
const supplement=JSON.parse(await readFile(join(root,'data/g1752-batch2-sopv2-reviewed-supplement-0616-0720.json'),'utf8')).entries;
let supplementUsed=0, supplementOverlapped=0;
for(const [rawId,plan] of Object.entries(supplement)){
 const num=Number(rawId.slice(1));
 const id='G'+String(num).padStart(4,'0');
 if(!/^G\d+$/.test(rawId)||!Number.isInteger(num)||num<616||num>720)throw Error('Invalid supplement story ID: '+rawId);
 if(plans[id]){ supplementOverlapped++; continue; }
 plans[id]=plan; supplementUsed++;
}
const expectedIds=Array.from({length:358},(_,i)=>'G'+String(i+363).padStart(4,'0'))
 .filter(id=>Number(id.slice(1))<366||Number(id.slice(1))>375);
const missing=expectedIds.filter(id=>!plans[id]);
if(expectedIds.length!==348||missing.length||Object.keys(plans).length!==348)
 throw Error('SOP V2 348篇設計清單不完整：'+JSON.stringify({expected:expectedIds.length,have:Object.keys(plans).length,missing}));
const stories={},reports=[];
const legalScenes=new Set(['school:counselling-corner','school:classroom','school:teachers-office','school:corridor','school:counseling','school:administration','school:gate','school:courtyard','school:field','school:stairwell','school:auditorium','school:health-room','school:meeting-room','home:living-room','home:bedroom','outside:street','outside:cafe','outside:hospital','outside:neutral','fieldtrip:grade1-fall','fieldtrip:grade1-spring','fieldtrip:grade2-fall','graduation:rest-stop','graduation:creative-park','graduation:hotel-lounge','graduation:amusement-park','graduation:old-street','graduation:evening-party']);
const legalMusic=new Set(['school','conflict','serious','home','playful','touching','absurd']);
function sourceSections(md,id){
 const opening=md.match(/^### 開場\r?\n- \*\*P01[^\r\n]*?：[ \t]*([^\r\n]+)/m)?.[1];
 const results=[...md.matchAll(/^### (R[1-4])｜[^\r\n]+\r?\n- \*\*對應選項\*\*：[^\r\n]+\r?\n- \*\*玩家可見結果\*\*：([^\r\n]+)/gm)];
 if(!opening||results.length!==4)throw Error(id+': P01/R1-R4全文無法核對');
 return {opening,results:Object.fromEntries(results.map(x=>[x[1],x[2]]))};
}
function sentences(text){
 const s=[];let cur='',depth=0;
 for(const c of text){
  cur+=c;
  if(c==='「'||c==='『')depth++;
  if(c==='」'||c==='』')depth=Math.max(0,depth-1);
  if(depth===0&&'。！？；'.includes(c)){s.push(cur);cur='';}
 }
 if(cur)s.push(cur);
 return s.filter(Boolean);
}
function narrativePages(text,limit=108){
 const segs=sentences(text),parts=[];let cur='';
 for(const chunk of segs){
  if(cur.length&&cur.length+chunk.length>limit){parts.push(cur);cur='';}
  cur+=chunk;
 }
 if(cur)parts.push(cur);
 return parts.map(text=>({presentation:'narration',speaker:null,text}));
}
function dialoguePages(original,id,rid,plan,actor){
 const quoteSpecs=plan.quotes?.[rid]??[];
 const candidates=[];
 let remaining=original;
 for(const value of quoteSpecs){
  if(typeof value!=='string'||!value.trim())throw Error(id+rid+': 空引用');
  const token='「'+value+'」',idx=remaining.indexOf(token);
  // If an exact quote is not present, skip it rather than invent or corrupt source text.
  if(idx<0){reports.push({id,rid,kind:'quote_not_found',value});continue;}
  const speaker=plan.quoteSpeakers?.[rid]??actor;
  if(!speaker){reports.push({id,rid,kind:'missing_speaker',value});continue;}
  candidates.push({quote:value,token,speaker,pos:idx});
  // Reserve matched occurrence by masking to prevent duplicate assignment.
  remaining=remaining.slice(0,idx)+' '.repeat(token.length)+remaining.slice(idx+token.length);
 }
 candidates.sort((a,b)=>a.pos-b.pos);
 const ret=[];let cursor=0;
 for(const {quote,token,speaker,pos} of candidates){
  if(pos<cursor)continue;
  ret.push(...narrativePages(original.slice(cursor,pos)));
  ret.push({presentation:plan.remote?'phone':'dialogue',speaker,text:quote});
  cursor=pos+token.length;
 }
 ret.push(...narrativePages(original.slice(cursor)));
 // Dialogue pages remove corner quote marks only; require character-perfect restoration.
 const reconstructed=ret.map(x=>x.presentation==='dialogue'||x.presentation==='phone'?'「'+x.text+'」':x.text).join('');
 if(reconstructed!==original)throw Error(id+rid+': 編排丟失原文');
 return ret;
}
function pickEmotion(text,initial){
 if(/哭|落淚|難過|失望|沮喪|疲倦|不安|心酸/.test(text.slice(0,110)))return 'sad';
 if(/氣|怒|爭|抗議|不滿/.test(text.slice(0,100)))return 'angry';
 if(/笑|高興|開心|輕鬆|笑出聲/.test(text.slice(0,110)))return 'happy';
 if(/愣|沒想到|驚訝|出乎意料/.test(text.slice(0,110)))return 'surprised';
 return initial??'calm';
}
const entries=Object.entries(plans).sort(([a],[b])=>a.localeCompare(b));
for(const [id,plan] of entries){
 const num=Number(id.slice(1));
 if(num<363||num>720||num>=366&&num<=375)throw Error(id+': 非允許續作範圍');
 if(!legalScenes.has(plan.scene)||!legalMusic.has(plan.music))throw Error(id+': 場景音樂不合法');
 const batch=gBatchInfo(id),p=join(root,'content/events-v1/G',batch.folder,id+'.md');
 const md=await readFile(p,'utf8'),source=sourceSections(md,id);
 const actor=plan.actor??null;
 const roles=new Set([...(md.match(/^\|[ \t]*(?:student|guardian|teacher|staff|parent)_[a-z0-9_]+[ \t]*\|/gm)??[]).map(x=>x.split('|')[1].trim())]);
 if(actor&&!roles.has(actor))throw Error(id+': 角色在原稿中不存在：'+actor);
 let opening={scene:plan.scene,presentation:'narration',speaker:null};
 if(actor&&!plan.remote){
  opening.enter=[actor];
  if(actor.startsWith('student_'))opening.expression={[actor]:plan.emotion??'calm'};
  else opening.pose={[actor]:'neutral'};
 }
 const avg={opening:{P01:opening},results:{}};
 let dialogueCount=0,numberOfPages=0;
 for(const [rid,text] of Object.entries(source.results)){
  const pages=dialoguePages(text,id,rid,plan,actor);
  if(!pages.length)throw Error(id+rid+' empty');
  if(actor&&!plan.remote){
   const first=pages[0];
   if(actor.startsWith('student_'))first.expression={[actor]:pickEmotion(text,plan.emotion)};
   else first.pose={[actor]:'neutral'};
  }
  dialogueCount+=pages.filter(x=>x.presentation==='dialogue'||x.presentation==='phone').length;
  numberOfPages+=pages.length;
  avg.results[rid]={pages};
 }
 stories[id]={music:plan.music,avg};
 reports.push({id,kind:'authored_from_individual_plan',scene:plan.scene,music:plan.music,dialogueCount,numberOfPages,sourceCharacters:Object.values(source.results).reduce((n,t)=>n+t.length,0)});
}
if(!entries.length)throw Error('No individually reviewed entries');
const temp=await mkdtemp(join(tmpdir(),'g1752-reviewed-stage3-'));
try{
 const payload=join(temp,'payload.json');
 await writeFile(payload,JSON.stringify(stories));
 execFileSync(process.execPath,[join(root,'scripts/g1752-apply-stage3-avg.mjs'),payload],{cwd:root,stdio:'inherit',maxBuffer:16*1024*1024});
 execFileSync(process.execPath,[join(root,'scripts/g1752-verify-stage3.mjs'),'--major-batch','2'],{cwd:root,stdio:'inherit'});
}finally{await rm(temp,{recursive:true,force:true});}
const summary={reviewedPlans:entries.length,supplementUsed,supplementOverlapped,applied:entries.length,results:entries.length*4,pages:reports.filter(x=>x.kind==='authored_from_individual_plan').reduce((n,x)=>n+x.numberOfPages,0),dialogue:reports.filter(x=>x.kind==='authored_from_individual_plan').reduce((n,x)=>n+x.dialogueCount,0),unresolvedQuotes:reports.filter(x=>x.kind==='quote_not_found'),notes:'Only explicitly individually reviewed stories changed; no semantic approval'};
console.log('G1752_SOP_V2_REVIEWED_PLAN_RESULT '+JSON.stringify(summary));
