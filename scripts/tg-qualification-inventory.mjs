/** Audit the scope of the rules, without turning extracted manuscript fields into approval. */
import {readFile,writeFile} from 'node:fs/promises';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
import {allowsTgReviewDay,allowsTgReviewSlot,tgSlotReservedForSchool} from '../src/runtime/tg-qualification-context.js';
import {addDays} from '../src/calendar/civil.js';
import {SENIOR_CALENDAR_VERSION} from '../src/calendar/calendar.js';
import {tgCareerDay,TG_BASE_QUALIFICATIONS,TG_REVIEWED_QUALIFICATIONS} from '../src/runtime/tg-eligibility.js';
import {syncTGCareerCatalog} from './tg-career-catalog.mjs';

const root=fileURLToPath(new URL('../',import.meta.url));
const names={T:'19-B-補強批-TG2400逐篇資格結果-T.jsonl',G:'19-B-補強批-TG2400逐篇資格結果-G.jsonl'};
const kinds=new Set(['school','summer-camp','winter-camp']);
const checks=new Set(['entrance','academic','relationship','history','known-fact','publication','interview-compatible','other-present-transfer','other-present-home-student','shared-first-stage-pass','other-present-home-first-stage-pass-shared','new-home-teacher-this-academic-year','linked-present-child','linked-child-previous-term','active-home-class-officer','registered-caregiver-for-opening','player-teaching-language','has-active-home-subject-teacher','has-school-subject-teacher','player-teaching-subject','without-active-office','household-contacts','home-enrollment-at-activity','former-home-student-at-activity']);
// Identified engineering gaps, not declarations that design must change.
const pendingReasons={
 'G0030':'§1 排除升學考前節點；仍需區分正式考前窗口和其餘普通上課日。',
 'G0825':'§1 指明校內既定親師電話時段；不可用一般晚間／午休替代，需核實正式來源。',
 'G0839':'§4 指定父親與導師原有的特定聯絡，不能用任一主要照顧者代替。',
 'G0960':'§1 要求當天合法晚自習、退出及夜間交通校務界線；只有晚間時段不足以證明。',
};
const modes={player:['onsite'],student:['onsite','contact','opening-contact'],caregiver:['contact','opening-contact','opening-onsite','opening-child-relay','opening-record'],staff:['onsite','contact','opening-contact']};
function need(v,id,m){if(!v)throw Error(`T/G qualification ${id}: ${m}`);}
const days=[];
for(let date='2026-07-20';date<='2029-06-29';date=addDays(date,1)){
 const w={position:{date},extensions:{'teacher-hell/world':{history:[],plan:{validation:'fixed-calendar-v2',startYear:2026,
  calendarVersion:SENIOR_CALENDAR_VERSION,career:{mode:'three-year',version:2,difficulty:'normal',backgroundSeed:0}}}}};
 const d=tgCareerDay(w);
 if(d.eligible)days.push(d);
}
const allSlots=new Set(days.flatMap(d=>d.slots.map(s=>s.id)));
const unique=arr=>Array.isArray(arr)&&arr.length>0&&new Set(arr).size===arr.length;
export function inventoryRows(catalog,rules=TG_REVIEWED_QUALIFICATIONS,{historical=false}={}){
 const ids=new Set(catalog.map(s=>s.id));
 for(const id of Object.keys(rules))need(ids.has(id),id,'unknown formal ID');
 need(days.length===550,'calendar','legal day count changed');
 return catalog.map(s=>{
   const id=s.id,rule=Object.hasOwn(rules,id)?rules[id]:null;
   const source={id,source:s.sourcePath,sha256:s.sha256};
   if(!rule)return {...source,state:'source-verified-rule-uncompiled',reason:'requires-semantic-compilation',...(pendingReasons[id]?{reviewNote:pendingReasons[id]}:{})};
   need(rule.sha256===s.sha256,id,'rule is not pinned to the formal source');
   need(typeof rule.evidence==='string'&&rule.evidence.trim(),id,'no review rationale');
   need(unique(rule.dayKinds)&&rule.dayKinds.every(x=>kinds.has(x)),id,'invalid calendar kind');
   need(unique(rule.slotIds)&&rule.slotIds.every(x=>allSlots.has(x)),id,'invalid runtime slot');
   need(rule.roles.map(r=>r.key).sort().join('|')===s.roleSlots.map(r=>r.key).sort().join('|'),id,'role slots differ from approved source');
   need(rule.roles.every(r=>modes[r.kind]?.includes(r.mode)&&(r.kind!=='staff'||Number.isInteger(r.roleId)||r.teachesHome===true||r.teachesSameGrade===true||r.administrativeOffice===true)),id,'unsupported cast rule');
   const legalRoles=new Set(['teacher',...rule.roles.map(r=>r.key)]);
   need((rule.checks??[]).every(c=>checks.has(c.kind)&&[c.role,c.other,...(c.subjectRoles??[])].every(k=>k===undefined||legalRoles.has(k))),id,'unsupported external condition');
   if(s.type==='T'){
     need(s.window.phaseConfirmed||rule.phaseReviewed===true,id,'unresolved phase');
     need(!rule.dates||rule.dates.every(d=>s.window.dates.includes(d)),id,'outside T20 authority');
     if(s.window.prerequisites.includes('results-published'))need(rule.checks?.some(c=>['entrance','publication'].includes(c.kind)),id,'missing publication guard');
     if(s.window.prerequisites.includes('participant-informed'))need(rule.participantInformedByOpening===true||rule.checks?.some(c=>c.kind==='known-fact'),id,'missing knowledge evidence');
   }
   const temporal=days.filter(d=>allowsTgReviewDay(d,rule.dayRequirements)&&rule.dayKinds.includes(d.kind)&&(!rule.dates||rule.dates.includes(d.date))&&
     (s.type==='G'||d.grade===s.window.grade&&s.window.dates.includes(d.date))&&
     d.slots.some(x=>!(historical?x.protected:tgSlotReservedForSchool(x))&&rule.slotIds.includes(x.id)&&allowsTgReviewSlot(d,x,rule.slotRequirements)));
   need(temporal.length,id,'no legal static date/slot');
   const {sha256,evidence,...external}=rule;
   return {...source,state:'executable',temporalDays:temporal.length,external,evidence};
 });
}
export async function syncQualificationInventory({check=true,repoRoot=root}={}){
 const rows=inventoryRows(await syncTGCareerCatalog({repoRoot,check:true}),TG_BASE_QUALIFICATIONS,{historical:true});
 for(const type of ['T','G']){
  const file=resolve(repoRoot,'docs',names[type]);
  const result=rows.filter(r=>r.id.startsWith(type)).map(r=>JSON.stringify(r)).join('\n')+'\n';
  if(check){if(await readFile(file,'utf8')!==result)throw Error('Stale qualification inventory: '+names[type]);}
  else await writeFile(file,result);
 }
 return rows;
}
if(process.argv[1]&&pathToFileURL(resolve(process.argv[1])).href===import.meta.url){
 const rows=await syncQualificationInventory({check:!process.argv.includes('--write')});
 for(const type of ['T','G']){const rs=rows.filter(r=>r.id.startsWith(type));console.log(`${type}: ${rs.length} unique verified sources; ${rs.filter(r=>r.state==='executable').length} executable rule descriptors`);}
}
