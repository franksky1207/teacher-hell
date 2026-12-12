/** Project only reviewed, source-pinned B8 packets. The draft inventory alone
 * does not qualify a story. All rules are detached from precise timetable slots. */
import {createHash} from 'node:crypto';
import {readFile,readdir,writeFile} from 'node:fs/promises';
import {dirname,join,resolve} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {TG_CAREER_CATALOG} from '../src/runtime/tg-career-catalog.js';
import {TG_BROAD_PILOT} from '../src/runtime/tg-broad-pilot.js';
import {TG_STORY_PERIODS,TG_DAY_CONDITIONS,allowsTgStoryPeriod,allowsTgReviewDay,} from '../src/runtime/tg-qualification-context.js';
import {verifyG1752BalanceMigration} from './g1752-balance-migration.js';
import {numericEvidencePath,numericSourcePins} from './tg-numeric-source-pins.mjs';
import {tgCareerDay} from '../src/runtime/tg-eligibility.js';
import {addDays} from '../src/calendar/civil.js';
import {SENIOR_CALENDAR_VERSION} from '../src/calendar/calendar.js';

const root=fileURLToPath(new URL('../',import.meta.url));
const sha=s=>createHash('sha256').update(s).digest('hex');
const map=new Map(TG_CAREER_CATALOG.map(s=>[s.id,s]));
const validChecks=new Set(['entrance','academic','interview-compatible','application-interview-phase','relationship','household-contacts','linked-present-child','other-present-home-student','shared-first-stage-pass','other-present-home-first-stage-pass-shared','other-present-transfer','linked-child-previous-term','home-enrollment-at-activity','former-home-student-at-activity','registered-caregiver-for-opening','home-roster-size','home-roster-shared-surname','other-enrolled-home-student','linked-additional-caregiver','exam-rank-improved','gsat-published-levels-match']);
const retiredDays=new Set(['tomorrow-class-meeting','school-night-study','school-without-night-study']);
const validRoles={
 player:['onsite'],student:['onsite','opening-contact','story-participant'],
 caregiver:['opening-contact','opening-onsite','opening-child-relay','opening-record','story-participant'],npc:['onsite'],
};
const anyCaregiverIds=new Set(['T6-013','T6-035','T6-039','T6-101','T6-105','T6-144']);
const days=['school','summer-camp','winter-camp'];
function need(ok,id,message){if(!ok)throw Error(`19-B8 ${id}: ${message}`);}
const distinct=(a,f)=>Array.isArray(a)&&a.length>0&&new Set(a).size===a.length&&a.every(f);
const published='src/runtime/tg-broad-promoted.generated.js';

export async function compileB8Promotions(repo=root,{check=true}={}){
 const path=join(repo,'scripts/tg-b8-reviewed'), files=(await readdir(path)).filter(f=>/^[A-D][1-9]\d*\.jsonl$/.test(f)).sort();
 const pin=numericSourcePins(repo);
 const active={},seen=new Set(Object.keys(TG_BROAD_PILOT)),batches={};
 const calendar=[];
 for(let date='2026-07-20';date<='2029-06-29';date=addDays(date,1)){
  const d=tgCareerDay({position:{date},extensions:{'teacher-hell/world':{history:[],plan:{validation:'fixed-calendar-v2',startYear:2026,calendarVersion:SENIOR_CALENDAR_VERSION,career:{mode:'three-year',version:2,difficulty:'normal',backgroundSeed:0}}}}});
  if(d.eligible)calendar.push(d);
 }
 need(calendar.length===550,'calendar','official 550 T/G dates changed');
 for(const f of files){
  const batch=JSON.parse('['+(await readFile(join(path,f),'utf8')).trim().split('\n').filter(Boolean).join(',')+']');
  batches[f]=batch.length;
  for(const {id,rule,evidence} of batch){
   const story=map.get(id);
   need(story&&!seen.has(id),id,'unknown or duplicate ID');
   seen.add(id);
   const raw=await readFile(join(repo,story.sourcePath),'utf8');
   const currentEvidence=story.type==='G'?JSON.parse(await readFile(join(repo,numericEvidencePath(story)),'utf8')):null;
   const balance=verifyG1752BalanceMigration(raw,currentEvidence,story.sourcePath)?.proof;
   const cleanup=!balance&&rule?.sha256!==story.sha256?await pin(story):null;
   need(rule&&(rule.sha256===story.sha256||cleanup?.beforeSHA256===rule.sha256||balance?.qualificationSourceSHA256===rule.sha256)&&
    sha(raw)===story.sha256,id,'source hash mismatch');
   const pref=story.sourcePath.split('/').slice(0,3).join('/')+'/';
   const safe=evidence?.path&&!evidence.path.startsWith('/')&&!evidence.path.split('/').includes('..')&&
     (evidence.path.startsWith(pref)&&evidence.path.includes('/驗收紀錄/')||
      story.type==='T'&&evidence.path==='docs/t648-owner-acceptance-20261129.json');
   const evidenceSha=safe?sha(await readFile(join(repo,evidence.path))):null;
   need(safe&&(evidenceSha===evidence.sha256||
    cleanup&&story.type==='G'&&evidence.path===numericEvidencePath(story)&&
    cleanup.previousEvidenceSHA256===evidence.sha256||
    balance&&evidence.path===numericEvidencePath(story)&&balance.qualificationEvidenceSHA256===evidence.sha256)&&evidence.basis?.length>12,id,'evidence invalid or drifted');
   need(Object.keys(rule).every(k=>['sha256','dayKinds','periods','roles','grades','dates','dayRequirements','checks','phaseReviewed','participantInformedByOpening'].includes(k)),id,'retired or unknown rule');
   need(distinct(rule.dayKinds,x=>days.includes(x))&&distinct(rule.periods,x=>TG_STORY_PERIODS.includes(x)),id,'invalid broad band/day');
   need(!rule.grades||distinct(rule.grades,g=>[1,2,3].includes(g)),id,'invalid grade');
   need(!rule.dates||distinct(rule.dates,date=>/^20\d\d-\d\d-\d\d$/.test(date)&&(!story.window||story.window.dates.includes(date))),id,'invalid story dates');
   need(!rule.dayRequirements||distinct(rule.dayRequirements,x=>TG_DAY_CONDITIONS.includes(x)&&!retiredDays.has(x)),id,'invalid or retired day guard');
   need(Array.isArray(rule.roles)&&rule.roles.map(r=>r.key).sort().join('|')===story.roleSlots.map(r=>r.key).sort().join('|'),id,'role keys differ');
   need(rule.roles.every(r=>validRoles[r.kind]?.includes(r.mode)&&Object.keys(r).every(k=>['key','kind','mode','label','familyRole','completedTransfer','contactPriority','gender'].includes(k))&&
     (r.contactPriority!=='any-legal'||anyCaregiverIds.has(id)&&r.kind==='caregiver'&&
       ['opening-contact','opening-onsite'].includes(r.mode))&&
     (r.familyRole===undefined||r.kind==='caregiver'&&['father','mother','guardian'].includes(r.familyRole))&&
     (r.gender===undefined||r.kind==='student'&&['male','female'].includes(r.gender))),id,'retired or invalid role');
   const keys=new Set(rule.roles.map(r=>r.key));
   need(!rule.checks||Array.isArray(rule.checks)&&rule.checks.every(c=>validChecks.has(c.kind)&&(!c.role||keys.has(c.role))&&(!c.other||keys.has(c.other))),id,'retired or invalid proof');
   need(!rule.checks?.some(c=>c.kind==='home-roster-size'&&
    ((!Number.isInteger(c.exact)||c.exact<1||c.exact>42)||Object.keys(c).some(k=>!['kind','exact'].includes(k)))||
    c.kind==='home-roster-shared-surname'&&Object.keys(c).length!==1||
    c.kind==='other-enrolled-home-student'&&(!rule.roles.some(r=>r.key===c.role&&r.kind==='student')||
     Object.keys(c).some(k=>!['kind','role'].includes(k)))),id,'invalid authoritative roster proof');
   need(!rule.checks?.some(c=>c.kind==='exam-rank-improved'&&(!Number.isInteger(c.minimum)||c.minimum<1||
     !rule.roles.some(r=>r.key===c.role&&r.kind==='student'&&r.mode==='onsite')||
     c.comparison!==undefined&&!(id==='G0904'&&c.comparison==='either'&&c.minimum===5))),id,'invalid rank comparison');
   need(!rule.checks?.some(c=>c.kind==='gsat-published-levels-match'&&(c.role===c.other||
    ![c.role,c.other].every(key=>rule.roles.some(r=>r.key===key&&r.kind==='student'&&r.mode==='onsite'))||
    Object.keys(c).some(k=>!['kind','role','other','maximumDifference'].includes(k))||
    c.maximumDifference!==undefined&&!(id==='T6-015'&&c.maximumDifference===2))),id,'invalid GSAT comparison');
   need(!rule.checks?.some(c=>c.kind==='application-interview-phase'&&(
    c.phase!==({'T6-101':'before','T6-105':'after-unpublished'}[id])||!['before','after-unpublished'].includes(c.phase)||
    c.subject!=='caregiver-student'||!rule.roles.some(r=>r.key===c.role&&r.kind==='caregiver')||
    Object.keys(c).some(k=>!['kind','role','subject','phase'].includes(k)))),id,'invalid individual interview scene phase');
   need(!story.window?.prerequisites.includes('results-published')||rule.checks?.some(c=>c.kind==='entrance'),id,'formal release not guarded');
   need(!story.window?.prerequisites.includes('participant-informed')||rule.participantInformedByOpening===true,id,'missing source knowledge');
   need(!story.window||story.window.phaseConfirmed||rule.phaseReviewed===true,id,'unresolved T phase');
   need(calendar.some(d=>rule.dayKinds.includes(d.kind)&&(!rule.grades||rule.grades.includes(d.grade))&&(!rule.dates||rule.dates.includes(d.date))&&
    (!story.window||story.window.grade===d.grade&&story.window.dates.includes(d.date))&&
    allowsTgReviewDay(d,rule.dayRequirements)&&d.slots.some(s=>allowsTgStoryPeriod(s,rule.periods))),id,'no lawful date/band');
   active[id]=(cleanup||balance)?{...rule,sha256:story.sha256}:rule;
  }
 }
 const lines=Object.entries(active).sort(([a],[b])=>a.localeCompare(b)).map(([k,v])=>' '+JSON.stringify(k)+':'+JSON.stringify(v));
 const generated='/* Generated only from individually reviewed 19-B8 packets. */\nexport const TG_BROAD_PROMOTED={\n'+lines.join(',\n')+'\n};\n';
 if(check)need(await readFile(join(repo,published),'utf8')===generated,'generated','stale; regenerate with --write');
 else await writeFile(join(repo,published),generated);
 return {revised:seen.size,batches};
}
if(process.argv[1]&&pathToFileURL(resolve(process.argv[1])).href===import.meta.url)
 console.log(JSON.stringify(await compileB8Promotions(root,{check:!process.argv.includes('--write')})));
