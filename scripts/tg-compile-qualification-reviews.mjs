/** Repeatable 19-B review packets: only explicit source-reviewed profiles become eligible. */
import {readFile,readdir} from 'node:fs/promises';
import {historicalGSource} from './tg-historical-source.mjs';
import {createHash} from 'node:crypto';
import {basename,dirname,join,resolve,relative} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {numericEvidencePath,numericSourcePins} from './tg-numeric-source-pins.mjs';
import {ownerQualificationPins} from './tg-qualification-owner-pins.mjs';
import {restoreOwnerQualificationSource} from './tg-owner-qualification-source-sync.js';
import {restorePreCleanupSource} from './tg-contextual-numeric-migration.js';
import {syncTGCareerCatalog} from './tg-career-catalog.mjs';
import {inventoryRows} from './tg-qualification-inventory.mjs';
import {CALENDAR,calendarDay,gradeAt,SENIOR_CALENDAR_VERSION} from '../src/calendar/calendar.js';
import {TG_BASE_QUALIFICATIONS} from '../src/runtime/tg-eligibility.js';
import {TG_DAY_CONDITIONS,TG_SLOT_CONDITIONS,isTgPeerMinimum} from '../src/runtime/tg-qualification-context.js';
import {ACADEMIC_RECORD_QUERIES,ENTRANCE_RECORD_QUERIES,ENTRANCE_PEER_QUERIES} from '../src/runtime/record-qualifications.js';

import {tgCareerStory} from '../src/runtime/tg-career-catalog.js';
import {SCHOOL_SUBJECTS} from '../src/world/school-subjects.js';

const repo=fileURLToPath(new URL('../',import.meta.url));
const input='scripts/tg-qualification-reviews';
const generated='src/runtime/tg-qualification-reviews.generated.js';
const progress='docs/19-B-資格續工進度.json';
const hash=s=>createHash('sha256').update(s).digest('hex');
const order=(a,b)=>a<b?-1:a>b?1:0;
const need=(ok,label,msg)=>{if(!ok)throw Error(`19-B ${label}: ${msg}`);};
const str=(s,min=3)=>typeof s==='string'&&s.trim().length>=min;
const distinct=a=>Array.isArray(a)&&a.length>0&&new Set(a).size===a.length;
const keys=(o,allowed,label)=>need(o&&Object.getPrototypeOf(o)===Object.prototype&&Object.keys(o).every(k=>allowed.includes(k)),label,'unexpected fields');
const ts=['school','summer-camp','winter-camp'];
// Presets are shorthand for a reviewer's explicit decision, never derived
// from T/G, tags, titles or manuscript keywords.
const timePresets={
 'school-noon':{dayKinds:['school'],slotIds:['noon']},
 'school-lunch':{dayKinds:['school'],slotIds:['lunch']},
 'school-private':{dayKinds:['school'],slotIds:['private']},
 'school-early':{dayKinds:['school'],slotIds:['early']},
 'camp-noon':{dayKinds:['summer-camp','winter-camp'],slotIds:['noon']},
};
const roles={player:['onsite'],student:['onsite','opening-contact','contact'],staff:['onsite','opening-contact','contact'],caregiver:['opening-contact','contact','opening-onsite','opening-child-relay','opening-record']};
const spec={
 'on-campus':cast=>cast.some(r=>['onsite','opening-onsite'].includes(r.mode)),
 'off-campus':cast=>cast.some(r=>r.mode==='onsite'||r.kind==='caregiver'&&r.mode==='opening-onsite'),
 'opening-contact':cast=>cast.some(r=>r.mode==='opening-contact'),
};
export function reviewSections(raw){
 const section=n=>raw.split(new RegExp('^## '+n+'｜[^\\r\\n]*$','m'))[1]??'';
 return {
  condition:section(1).split(/^## 2｜/m)[0],
  cast:section(3).split(/^## 4｜/m)[0],
  opening:(section(4).split(/^### 四個最終教師選項/m)[0].split(/^## 5｜/m)[0]).replace(/^```[^\n]*\n[\s\S]*?^```[ \t]*$/gm,'')
 };
}
const T1_LEGACY_REPORTS=Object.freeze([
 {topic:'T1-3-高一上家長日',file:'活動前-061-072-內容修正與分層驗收-20261122.md',
  digest:'75eddd52a183e68337eb4a0b6ca166a768e7ea45baa0bf58384fc558ce5a1f4e',min:61,max:72,pool:'T1-3:before',
  section:'## 逐篇原稿／AVG核對',columns:5,match:r=>r[1]==='8/8一致'&&r[2]==='合格',ownerAdditional:true},
 {topic:'T1-3-高一上家長日',file:'活動後-073-084-正式驗收報告-20261122.md',
  digest:'447ec93382bfe7bf0195694e504de788469f0fd048d81280081f606353b749ae',min:73,max:84,pool:'T1-3:after',
  section:'### 2. 正文長度、AVG 分頁與後段趨勢統計',columns:8,match:(r,s)=>r[1]===s.seedId&&r[2]===s.quotaDate},
 {topic:'T1-5-首次校慶擺攤',file:'活動前-T1-127-150-全批正式驗收報告-20261123.md',
  digest:'1a900767bf691db9f14c43deddbb9cd921af5a79aeca4a080ea54f5f79e92c99',min:127,max:150,pool:'T1-5:before',
  section:'## 2. 24 篇完整清單及逐篇驗收狀態',columns:6,match:(r,s)=>r[1]===s.seedId&&r[3]===s.quotaDate&&r[5]==='已修正並重新驗收'},
]);
// The original report predates a prose revision; use the post-edit signed
// per-story rows, scoped to their exact archived file, seed and window.
const T1_FESTIVAL_AFTER='content/events-v1/T/T1-高一上/T1-5-首次校慶擺攤/活動後/驗收紀錄';
const T1_FESTIVAL_AFTER_APPROVALS=[
 [151,158,'4ca5951ff9dfaac086725aab72a6f62532bf5b04989607861b1c9fc0492c3ebf'],
 [159,166,'3d912de9f652fd6e24b2972657a47a6a98d85c1771c9059f98c9930ee13e6acd'],
 [167,174,'b779b26b55b58172d04a681e6035964f94d116ddf670c381ecb28845d7a181a4'],
];
const T6_SIGNED_BATCHES=[
 ['T6-001-048-',1,48,'T6-1:after','302bbc9a444eba35e4d0d86ca9c983d62a7a028c'],
 ['T6-049-072-',49,72,'T6-2:after','bbf55dc76123a48bead3efb0357d7458eda67ccb'],
 ['T6-109-111-',109,111,'T6-4:before','4823b2c6cedee0d5db10833042818f69e1f2dd7f'],
 ['T6-112-150-',112,150,'T6-5:before','4823b2c6cedee0d5db10833042818f69e1f2dd7f'],
];
const T1_VISIT='content/events-v1/T/T1-高一上/T1-4-日本學校參訪前後/驗收紀錄';
async function evidenceFor(root,story,review,cleanup=null,ownerRevision=null){
 const expected=join(dirname(story.sourcePath),'驗收紀錄','evidence',story.id+'.json');
 const alignedT=join(dirname(story.sourcePath),'驗收紀錄','正式審查證據',story.id+'.json');
 const file=review.evidencePath??expected;
 const normalized=relative(root,resolve(root,file));
 const scope=story.sourcePath.split('/').slice(0,4).join('/')+'/';
 // One archived signed report intentionally covers both adjacent topics;
 // only its pinned bytes and exact T5-3:before rows may cross directories.
 const crossTopic=story.type==='T'&&story.poolId==='T5-3:before'&&
   file==='content/events-v1/T/T5-高三上/T5-2-最後一次運動會/活動前/驗收紀錄/T5-013-042-獨立驗收報告-20261124.md';
 const legacyT1=story.type==='T'&&T1_LEGACY_REPORTS.find(b=>file===join('content/events-v1/T/T1-高一上',b.topic,'驗收紀錄',b.file));
 const md=story.type==='T'&&(dirname(file)===join(dirname(story.sourcePath),'驗收紀錄')||crossTopic)&&/^T[1-6]-\d{3}-\d{3}-獨立驗收報告-\d{8}\.md$/.test(basename(file));
 need(normalized===file&&file.startsWith(scope)&&file.includes('/驗收紀錄/')&&(file.endsWith('.json')||md||legacyT1),story.id,'out of scope evidence path');
 const raw=await readFile(join(root,file),'utf8').catch(e=>{if(e.code==='ENOENT')throw Error(`19-B ${story.id}: add a scoped evidencePath; no evidence at ${file}`);throw e;});
 if(legacyT1){
  const b=legacyT1,n=Number(story.id.slice(3));
  const part=raw.split(b.section+'\n');
  const rows=part[1]?.split(/^#{1,6} /m)[0].split(/\r?\n/).filter(l=>l.startsWith('|'))
    .map(l=>l.split('|').slice(1,-1).map(v=>v.trim())).filter(r=>r[0]===story.id)??[];
  need(hash(raw)===b.digest&&story.poolId===b.pool&&/^T1-\d{3}$/.test(story.id)&&
    n>=b.min&&n<=b.max&&part.length===2&&rows.length===1&&rows[0].length===b.columns&&b.match(rows[0],story),
    story.id,'T1 archived report does not cover the exact approved row and pool');
  if(b.ownerAdditional){
   // The older report records only partial historical validation. Eligibility
   // requires the separate version-bound owner approval used by this catalogue.
   const owner=await readFile(join(root,'docs/t648-owner-acceptance-20261129.json'),'utf8');
   need(hash(owner)==='77925295ff3b20b04d3455096f6901da143f3f3c77470f08f6b6b7f3bc8c5f18',story.id,'T1 supplemental owner acceptance changed');
  }
  return {path:file,sha256:hash(raw)};
 }
 if(md){
  if(crossTopic)need(hash(raw)==='c48818e3f3912b80f8a2bc7441d481bcd2a844b182bc743ea9ba1457b5dec32d',story.id,'T cross-topic approved report digest mismatch');
  const [_,n1,n2]=basename(file).match(/^T[1-6]-(\d{3})-(\d{3})-/);
  const n=Number(story.id.slice(3));
  const section=raw.split(/^## 四、[^\r\n]*逐篇驗收結果[^\r\n]*$/m);
  const expectedHeader=['ID','池別','種子','配額日','配樂','標籤','開場字數','R 最短～最長 (均)','V3 組別','七項與 AVG 狀態','最終判定'];
  const cols=section[1]?.split(/^## /m)[0].split(/\r?\n/).filter(line=>line.startsWith('|'))
    .map(line=>line.split('|').slice(1,-1).map(cell=>cell.trim()))??[];
  const rows=cols.filter(c=>c[0]===story.id);
  const r=rows[0];
  need(basename(file).startsWith(story.id.slice(0,3))&&n>=Number(n1)&&n<=Number(n2)&&section.length===2&&
    cols.some(c=>c.join('|')===expectedHeader.join('|'))&&rows.length===1&&r.length===11&&
    r[1]===story.poolId&&r[2]===story.seedId&&r[3]===story.quotaDate&&['**PASS**','**PASS (已修正)**'].includes(r[10]),
    story.id,'T independent table must approve exact ID, pool, seed and quota');
  return {path:file,sha256:hash(raw)};
 }
 const data=JSON.parse(raw);
 if(story.type==='G'){
  const current=tgCareerStory(story.id);
  const snapshot=await historicalGSource(root,current,story.sha256);
  need(snapshot.evidence.stages?.stage3?.sourceVersion===story.sha256&&snapshot.evidence.stages.stage3.semanticApproved===true&&snapshot.evidence.stages.stage3.avgValidated===true,story.id,'G historical evidence mismatch');
  need(file===expected&&data.storyId===story.id&&data.seedId===story.seedId&&data.status==='stage3-passed',story.id,'G evidence mismatch');
  return {path:file,sha256:snapshot.evidenceSHA256};
 }else{
  // This archived independent approval used an ID map at the topic root.
  // Its recorded Git blobs are historical; current bytes are pinned and
  // sections are revalidated by the per-story packet, never silently equated.
  const t55='content/events-v1/T/T5-高三上/T5-5-學測前最後階段特殊安排/驗收紀錄/T5-049-138-Codex獨立驗收證據.json';
  const signedFestival=T1_FESTIVAL_AFTER_APPROVALS.find(([lo,hi])=>file===join(T1_FESTIVAL_AFTER,'活動後-'+lo+'-'+hi+'-數值與32格初審.json'));
  const signedT6=T6_SIGNED_BATCHES.find(([batch])=>{
    const phase=Number(story.id.slice(3))>=109?dirname(story.sourcePath):dirname(dirname(story.sourcePath));
    return file===join(phase,'驗收紀錄',batch+'第二階段獨立驗收證據',story.id+'.json');
  });
  if(signedFestival){
   const [lo,hi,digest]=signedFestival,n=Number(story.id.slice(3));
   const rows=Array.isArray(data.stories)?data.stories.filter(row=>row.storyId===story.id):[];
   const r=rows[0];
   need(hash(raw)===digest&&story.poolId==='T1-5:after'&&/^T1-\d{3}$/.test(story.id)&&n>=lo&&n<=hi&&
     data.phase==='formal-review-rechecked-after-prose-edit'&&rows.length===1&&r.verdict==='approved'&&
     r.timeAndLaw?.startsWith(story.id+' 嚴格限定於 T1-5:after（配額日 '+story.quotaDate+'，')&&
     r.fourCodes?.includes('種子 '+story.seedId+' 原四碼')&&r.causal32Evidence?.length===32&&
     Object.keys(r.resultAudit??{}).length===8,story.id,'T1 signed after-festival approval must match the post-edit story, seed, quota and phase');
  }else if(file===join(T1_VISIT,'活動前-085-114-逐格因果核對.json')){
   const n=Number(story.id.slice(3)),r=Object.hasOwn(data,story.id)?data[story.id]:null;
   need(hash(raw)==='2d315dee7733fdb3b80027e7fd3b15ffbf2ce0901cff2578d985cd24d795cb0c'&&
     /^T1-\d{3}$/.test(story.id)&&n>=85&&n<=114&&story.poolId==='T1-4:before'&&r?.verdict==='approved'&&
     r.storyId===story.id&&r.seedId===story.seedId&&r.quotaDate===story.quotaDate&&
     r.timeAndLaw?.includes('T1-4:before')&&r.timeAndLaw.includes(story.quotaDate)&&
     r.causal32Evidence?.length===32&&Object.keys(r.avgParity??{}).length===8&&
     Array.from({length:8},(_,i)=>r.avgParity?.['R'+(i+1)]).every(cell=>cell?.pages===4&&cell.textMatchesSection5===true),story.id,'T1 visit-before evidence must match the signed row, seed, quota, pool and full parity');
  }else if(file===join(T1_VISIT,'正式審查證據',story.id+'.json')){
   const n=Number(story.id.slice(3));
   need(/^T1-\d{3}$/.test(story.id)&&n>=115&&n<=126&&story.poolId==='T1-4:after'&&data.storyId===story.id&&data.verdict==='approved'&&
     story.window?.dates.join('|')==='2026-11-12|2026-11-13'&&story.window.dates.includes(story.quotaDate)&&
     data.timeAndLaw?.startsWith(story.id+' 屬於 T1-4:after（11/12、11/13 共用池）'),
     story.id,'T1 visit-after evidence does not match the signed ID and legal dates');
  }else if(file===t55){
   const rec=Object.hasOwn(data.stories??{},story.id)?data.stories[story.id]:null;
   need(hash(raw)==='68f87e6dae2a0ed602f2adb9077534beda1f03fe3dc65296816ef828be177798'&&
     story.poolId==='T5-5:before'&&data.window===story.poolId&&
     Array.isArray(data.legalDates)&&data.legalDates.join('|')===story.window?.dates.join('|')&&
     data.storyCount===Object.keys(data.stories??{}).length&&rec?.storyId===story.id&&
     rec.verdict==='approved'&&/^[a-f0-9]{40}$/.test(rec.sourceBlobSha),
     story.id,'T archived ID map must approve the exact story and official window');
  }else if(signedT6){
   // Start commit identifies the review interval, not necessarily the
   // accepted story blob. Validate provenance and the complete date window.
   const [,lo,hi,pool,start]=signedT6;
   const n=Number(story.id.slice(3));
   need(story.poolId===pool&&/^T6-\d{3}$/.test(story.id)&&n>=lo&&n<=hi&&
     data.storyId===story.id&&data.poolId===pool&&data.seedId===story.seedId&&
     data.stage==='stage2-independent-acceptance'&&data.verdict==='approved'&&
     data.sourceCommitAtStart===start&&/^[a-f0-9]{40}$/.test(data.sourceBlobSha)&&
     Array.isArray(data.legalDatesChecked)&&data.legalDatesChecked.join('|')===story.window?.dates.join('|'),
     story.id,'signed '+pool.split(':')[0]+' acceptance must cover the exact ID, seed, pool and official dates');
  // Some T evidence is signed for a small batch instead of a per-story filename.
  }else if(Array.isArray(data.records)){
   const records=data.records.filter(r=>r.story_id===story.id);
   need(records.length===1&&records[0].review?.verdict==='approved',story.id,'T aggregate evidence must approve this exact ID');
  }else{
   // A historical T audit can be filed under the other phase of the same
   // topic. The file location is not authority for either identity or phase.
   const originPhase=dirname(story.sourcePath);
   const topic=dirname(originPhase);
   const phaseDirs=['活動前','活動後'];
   const sibling=phaseDirs.some(phase=>join(topic,phase)!==originPhase&&
     file===join(topic,phase,'驗收紀錄','evidence',story.id+'.json'))&&
     phaseDirs.some(phase=>join(topic,phase)===originPhase);
   const signedSibling=sibling&&(data.storyId===undefined||data.storyId===story.id)&&
     typeof data.storyAndRoles==='string'&&
     data.storyAndRoles.startsWith(story.id+'（'+story.id+'｜')&&
     data.storyAndRoles.includes('）屬'+story.poolId+'（'+story.quotaDate+'）')&&
     typeof data.fourCodes==='string'&&data.fourCodes.startsWith(story.id+' 使用種子 '+story.seedId+'，')&&
     typeof data.timeAndLaw==='string'&&data.timeAndLaw.startsWith(story.id+' 的required_window（'+story.poolId+'）、quota_date（'+story.quotaDate+'）');
   need((file===expected||file===alignedT&&data.storyId===story.id||signedSibling)&&data.verdict==='approved',story.id,'T per-story evidence is not approved');
  }
 }
 return {path:file,sha256:(cleanup||ownerRevision)&&story.type==='G'&&file===numericEvidencePath(story)?(cleanup??ownerRevision).previousEvidenceSHA256:hash(raw)};
}
function reviewChecks(checks,cast,id){
 need(Array.isArray(checks),id,'checks must be an array');
 const actors=new Set(['teacher',...cast.map(r=>r.key)]);
 for(const c of checks){
  need(c&&typeof c==='object',id,'invalid check');
  if(c.role!==undefined)need(actors.has(c.role),id,'check actor not in cast');
  if(c.subjectRoles!==undefined)need(distinct(c.subjectRoles)&&c.subjectRoles.every(r=>actors.has(r)),id,'unknown evidence subject');
  if(c.kind==='entrance'||c.kind==='academic'){
   keys(c,['kind','role','query'],id);need(actors.has(c.role)&&!!c.query,id,'missing academic/admissions subject');
   if(c.kind==='entrance'&&c.query.kind==='gsat-published'){keys(c.query,['kind'],id);continue;}
   keys(c.query,['kind','query','subject'],id);
   const queries=c.kind==='entrance'?ENTRANCE_RECORD_QUERIES:ACADEMIC_RECORD_QUERIES;
   need(c.query.kind==='record-v1'&&queries.includes(c.query.query)&&['participant','caregiver-student'].includes(c.query.subject),id,'unsupported record query');
  }else if(c.kind==='household-contacts'){
   keys(c,['kind','role','other','scope'],id);
   const a=cast.find(r=>r.key===c.role),b=cast.find(r=>r.key===c.other);
   need(a!==b&&a?.kind==='caregiver'&&b?.kind==='caregiver'&&
    (c.scope==='different-household'&&a.mode==='opening-contact'&&['opening-contact','opening-record'].includes(b.mode)||
     c.scope==='same-child'&&a.mode==='opening-contact'&&b.mode==='opening-contact'&&a.contactPriority==='primary'&&b.contactPriority==='additional'),
    id,'household contacts require distinct paired cast and exact contact modes');
  }else if(c.kind==='relationship'){
   keys(c,['kind','role','other','relation'],id);
   need(c.relation==='careLink'&&cast.some(r=>r.key===c.role&&r.kind==='caregiver')&&cast.some(r=>r.key===c.other&&r.kind==='student'),id,'unsupported relationship');
  }else if(['home-enrollment-at-activity','former-home-student-at-activity'].includes(c.kind)){
   keys(c,['kind','role','date','activityId'],id);
   need(cast.some(r=>r.key===c.role&&r.kind==='student')&&typeof c.date==='string'&&
     c.date>=CALENDAR.range[0]&&c.date<=CALENDAR.range[1]&&
     calendarDay(c.date,gradeAt(c.date,2026),SENIOR_CALENDAR_VERSION).activities.some(a=>a.id===c.activityId),
     id,'prior homeroom requires a student and a real fixed activity on the exact date');
  }else if(['player-teaching-language','has-active-home-subject-teacher'].includes(c.kind)){
   keys(c,['kind'],id);
  }else if(['has-school-subject-teacher','player-teaching-subject'].includes(c.kind)){
   keys(c,['kind','subject'],id);
   need(SCHOOL_SUBJECTS.includes(c.subject),id,'subject must be a formal school subject');
  }else if(c.kind==='without-active-office'){
   keys(c,['kind','role'],id);
   need(cast.some(r=>r.key===c.role&&r.kind==='staff'&&r.mode==='onsite'&&r.teachesHome===true&&r.alsoOfficeRole===undefined),
    id,'non-office guard requires a real on-site subject teacher');
  }else if(c.kind==='registered-caregiver-for-opening'){
   keys(c,['kind','role','contactMode','familyRole'],id);
   need(cast.some(r=>r.key===c.role&&r.kind==='student'&&r.mode==='onsite')&&
     ['onsite','remote'].includes(c.contactMode)&&(c.familyRole===undefined||['father','mother'].includes(c.familyRole)),
     id,'reviewed caregiver opening requires a present student, explicit contact mode and optional confirmed parent identity');
  }else if(c.kind==='active-home-class-officer'){
   keys(c,['kind','role'],id);
   need(cast.some(r=>r.key===c.role&&r.kind==='student'&&r.mode==='onsite'),
     id,'a class office requires an actual on-site student');
  }else if(c.kind==='linked-present-child'){
   keys(c,['kind','role'],id);
   need(cast.some(r=>r.key===c.role&&r.kind==='caregiver'&&['opening-onsite','opening-contact'].includes(r.mode)),id,'on-site child requires a reviewed caregiver opening');
  }else if(c.kind==='linked-child-previous-term'){
   keys(c,['kind','role','gender'],id);
   need(cast.some(r=>r.key===c.role&&r.kind==='caregiver'&&r.mode==='opening-onsite')&&
     (c.gender===undefined||['male','female'].includes(c.gender)),id,'a previous-term child requires actual onsite caregiver and supported student identity');
  }else if(c.kind==='new-home-teacher-this-academic-year'){
   keys(c,['kind','role'],id);
   need(cast.some(r=>r.key===c.role&&r.kind==='staff'&&r.mode==='onsite'&&r.teachesHome===true),id,'new homeroom teacher requires an on-site appointment');
  }else if(['shared-first-stage-pass','other-present-home-first-stage-pass-shared'].includes(c.kind)){
   const both=c.kind==='shared-first-stage-pass';
   keys(c,both?['kind','role','other']:['kind','role'],id);
   const onSite=key=>cast.some(r=>r.key===key&&r.kind==='student'&&r.mode==='onsite');
   need(onSite(c.role)&&(!both||c.role!==c.other&&onSite(c.other)),id,'shared first-stage programme requires distinct present students');
  }else if(c.kind==='other-present-home-student'){
   keys(c,['kind','role','minimum','entranceQuery'],id);
   need(c.minimum===undefined||isTgPeerMinimum(c.minimum),id,'peer minimum must be an integer between one and 41');
   const reporting=cast.find(r=>r.key===c.role);
   need(c.entranceQuery===undefined||reporting?.kind==='student'&&ENTRANCE_PEER_QUERIES.includes(c.entranceQuery),
     id,'unbound admissions check needs a reviewed on-site student and approved query');
   need(['student','staff'].includes(reporting?.kind)&&reporting.mode==='onsite'||
     reporting?.kind==='caregiver'&&reporting.mode==='opening-onsite'&&checks.some(x=>x.kind==='linked-present-child'&&x.role===c.role),
     id,'an unbound peer requires an on-site student, assigned staff or present child of an on-site caregiver');
  }else if(c.kind==='other-present-transfer'){
   keys(c,['kind','role','maxEntryGrade','minDaysAfterTransfer','maxDaysAfterTransfer','minimumOtherPeers'],id);
   need(cast.some(r=>r.key===c.role&&['student','staff'].includes(r.kind)&&r.mode==='onsite')&&
     [1,2,3].includes(c.maxEntryGrade),id,'transfer peer requires an actual on-site role and bounded entry grade');
   if(c.minDaysAfterTransfer!==undefined||c.maxDaysAfterTransfer!==undefined){
    const min=c.minDaysAfterTransfer??0,max=c.maxDaysAfterTransfer;
    need(Number.isInteger(min)&&Number.isInteger(max)&&min>=0&&max<=30&&min<=max,id,'transfer recency requires an explicit bounded civil-day range');
   }
   if(c.minimumOtherPeers!==undefined)need(isTgPeerMinimum(c.minimumOtherPeers),id,'additional transfer peers require a bounded count');
  }else if(c.kind==='history'){
   keys(c,['kind','historyType','historyId','subjectRoles'],id);
   need(str(c.historyType)&&str(c.historyId)&&distinct(c.subjectRoles),id,'history requires an exact instance and scoped participants');
  }else if(c.kind==='known-fact'||c.kind==='publication'){
   keys(c,['kind','role','factType','subjectRoles','dataKey','dataValue'],id);
   need(str(c.factType)&&distinct(c.subjectRoles)&&str(c.dataKey)&&Object.hasOwn(c,'dataValue')&&
      (c.kind==='publication'||actors.has(c.role)),id,'fact needs a scoped witness and discriminator');
  }else throw Error(`19-B ${id}: unsupported qualifier ${c.kind}`);
 }
}
export async function compileReviewRecord(root,story,entry,cleanup=null,ownerRevision=null){
 const id=story?.id??entry?.id;
 keys(entry,['id','sha256','profile','slots','dayKinds','timeProfile','dayRequirements','slotRequirements','cast','checks','participantInformedByOpening','quotes','local','external','state','reason','evidencePath','conflict'],id);
 const historical=story?.type==='G'&&entry.sha256!==story.sha256?await historicalGSource(root,story,entry.sha256):null;
 need(story&&entry.id===id&&(historical||entry.sha256===story.sha256||
  (cleanup??ownerRevision)?.beforeSHA256===entry.sha256&&(cleanup??ownerRevision)?.afterSHA256===story.sha256),id,'unrecognized ID or pinned source mismatch');
 const currentRaw=await readFile(join(root,story.sourcePath),'utf8');
 const raw=historical?.raw??(cleanup?restorePreCleanupSource(currentRaw,cleanup):ownerRevision?restoreOwnerQualificationSource(currentRaw,ownerRevision):currentRaw);
 need(hash(raw)===entry.sha256,id,'source bytes changed');
 const sections=reviewSections(raw);
 keys(entry.quotes,Object.keys(sections),id);
 for(const [k,s] of Object.entries(sections))need(str(entry.quotes[k])&&s.includes(entry.quotes[k]),id,`quote is not in the approved ${k} section`);
 need(str(entry.local,6)&&str(entry.external,6),id,'separate opening and external reasoning required');
 const evidence=await evidenceFor(root,historical||cleanup||ownerRevision?{...story,sha256:entry.sha256}:story,entry,cleanup,ownerRevision);
 if(entry.state==='engineering'||entry.state==='conflict'){
  need(str(entry.reason,6)&&!['profile','slots','dayKinds','timeProfile','dayRequirements','slotRequirements','cast','checks','participantInformedByOpening'].some(k=>Object.hasOwn(entry,k)),id,'unresolved entry cannot emit a rule');
  if(entry.state==='conflict'){
   keys(entry.conflict,['path','quote'],id);
   const file=entry.conflict.path;
   need(typeof file==='string'&&file.startsWith('docs/')&&relative(root,resolve(root,file))===file&&str(entry.conflict.quote,6),id,'a contradiction needs an exact formal rule source');
   const policy=await readFile(join(root,file),'utf8');
   need(policy.includes(entry.conflict.quote),id,'conflict authority quote not verified');
  }else need(entry.conflict===undefined,id,'engineering is not a formal conflict');
  return {evidence,unresolved:entry.state,reason:entry.reason,...(entry.conflict?{conflict:entry.conflict}:{})};
 }
 need(entry.state===undefined&&entry.reason===undefined&&entry.conflict===undefined&&Object.hasOwn(spec,entry.profile),id,'missing approved profile');
 const time=entry.timeProfile===undefined?{dayKinds:entry.dayKinds,slotIds:entry.slots}:
  Object.hasOwn(timePresets,entry.timeProfile)?timePresets[entry.timeProfile]:null;
 need(entry.timeProfile===undefined||entry.dayKinds===undefined&&entry.slots===undefined,id,'do not combine preset and explicit time');
 need(time&&distinct(time.dayKinds)&&time.dayKinds.every(x=>ts.includes(x))&&distinct(time.slotIds),id,'explicit calendar and slots required');
 if(entry.profile==='off-campus')need(time.dayKinds.length===1&&time.dayKinds[0]==='school'&&time.slotIds.length===1&&time.slotIds[0]==='private',id,'off-campus profile requires a legal private slot');
 need(Array.isArray(entry.cast)&&entry.cast.map(r=>r.key).sort().join('|')===story.roleSlots.map(r=>r.key).sort().join('|'),id,'cast keys differ from the original');
 for(const r of entry.cast){
  keys(r,['key','kind','mode','roleId','teachesHome','teachesSameGrade','administrativeOffice','alsoOfficeRole','completedTransfer','familyRole','teachingSubject','contactPriority'],id);
  need(roles[r.kind]?.includes(r.mode),id,'unknown cast kind or interaction mode');
  if(r.kind==='player')need(/^teacher_/.test(r.key)||['player','player_teacher'].includes(r.key)&&story.roleSlots.some(s=>s.key===r.key&&s.qualification.includes('玩家導師本人')),id,'only the original player role can represent the player');
  if(r.completedTransfer!==undefined)need(r.kind==='student'&&r.completedTransfer===true,id,'invalid transfer guard');
  if(r.contactPriority!==undefined)need(r.kind==='caregiver'&&r.mode==='opening-contact'&&
   ['primary','additional'].includes(r.contactPriority),id,'contact priority requires reviewed caregiver contact');
  if(r.familyRole!==undefined)need(r.kind==='caregiver'&&['father','mother','guardian'].includes(r.familyRole),id,'invalid caregiver family role');
  if(r.kind==='staff'){
   if(r.teachingSubject!==undefined)need(r.teachesHome===true&&(r.roleId===undefined||r.roleId===8)&&SCHOOL_SUBJECTS.includes(r.teachingSubject),id,'specific subject requires an actual homeroom instructor');
   if(r.alsoOfficeRole!==undefined)need(r.teachesHome===true&&r.mode==='onsite'&&[2,3,4,5,6,7].includes(r.alsoOfficeRole)&&
     (r.roleId===undefined||r.roleId===8),id,'dual appointment needs a real homeroom teaching and office role for the same staff member');
   if(r.administrativeOffice!==undefined)need(r.administrativeOffice===true&&r.mode==='onsite'&&
     r.roleId===undefined&&r.teachesHome===undefined&&r.teachesSameGrade===undefined,id,'administrative office needs an explicit on-site office appointment');
   if(r.teachesSameGrade!==undefined)need(r.teachesSameGrade===true&&r.teachesHome===undefined&&(r.roleId===undefined||r.roleId===8),id,'same-grade instructor needs a subject-teacher appointment');
   need((Number.isInteger(r.roleId)&&r.roleId>=1&&r.roleId<=10)||r.teachesHome===true||r.teachesSameGrade===true||r.administrativeOffice===true,id,'staff position must be assigned');
  }else need(r.roleId===undefined&&r.teachesHome===undefined&&r.teachesSameGrade===undefined&&r.administrativeOffice===undefined&&r.alsoOfficeRole===undefined&&r.teachingSubject===undefined,id,'staff fields on a non-staff role');
 }
 need(spec[entry.profile](entry.cast),id,'cast does not support profile');
 if(entry.participantInformedByOpening!==undefined)need(entry.participantInformedByOpening===true&&story.window?.prerequisites.includes('participant-informed'),id,'incorrect opening-knowledge override');
 for(const [list,allowed] of [[entry.dayRequirements,TG_DAY_CONDITIONS],[entry.slotRequirements,TG_SLOT_CONDITIONS]])
  if(list!==undefined)need(distinct(list)&&list.every(x=>allowed.includes(x)),id,'unknown time context requirement');
 reviewChecks(entry.checks??[],entry.cast,id);
 for(const r of entry.cast.filter(r=>r.mode==='opening-record'||r.contactPriority==='additional')){
   const scope=r.mode==='opening-record'?'different-household':'same-child';
   need(entry.profile==='opening-contact'&&(entry.checks??[]).some(c=>c.kind==='household-contacts'&&c.other===r.key&&c.scope===scope),
     id,'attributed records and additional contacts require a verified household pairing');
 }
 for(const r of entry.cast.filter(r=>r.mode==='opening-child-relay')){
  const rel=(entry.checks??[]).filter(c=>c.kind==='relationship'&&c.role===r.key&&c.relation==='careLink');
  need(entry.profile==='on-campus'&&rel.length===1&&entry.cast.some(a=>a.key===rel[0].other&&a.kind==='student'&&a.mode==='onsite'),
    id,'a relayed caregiver message needs one exact linked on-site child');
 }
 return {evidence,rule:{sha256:entry.sha256,...time,roles:entry.cast,
  ...(entry.dayRequirements?{dayRequirements:entry.dayRequirements}:{}),
  ...(entry.slotRequirements?{slotRequirements:entry.slotRequirements}:{}),
  ...(entry.checks?.length?{checks:entry.checks}:{}),
  ...(entry.participantInformedByOpening?{participantInformedByOpening:true}:{}),
  evidence:`§1／§3／§4 已查核；開場：${entry.local}；外部：${entry.external}`}};
}
export async function compileQualificationReviews(root=repo){
 const catalogue=await syncTGCareerCatalog({repoRoot:root});
 const byId=new Map(catalogue.map(s=>[s.id,s]));
 const files=(await readdir(join(root,input))).filter(f=>f.endsWith('.jsonl')).sort(order);
 need(files.length>0,'packets','no review packets');
 // Old unresolved decisions remain reproducible after a scoped manuscript
 // replacement. The archive contains hashes and references only, never rules.
 const pin=numericSourcePins(root),ownerPin=ownerQualificationPins(root);
 const archive=JSON.parse(await readFile(join(root,'docs/19-B8-G七篇歷史資格封存.json'),'utf8'));
 const accepted={},engineering={},conflicts={},checked={};
 for(const file of files){
  const path=join(input,file),lines=(await readFile(join(root,path),'utf8')).split(/\r?\n/);
  for(const [i,line] of lines.entries()){
   if(!line.trim())continue;
   const row=JSON.parse(line);
   need(!Object.hasOwn(TG_BASE_QUALIFICATIONS,row.id)&&!Object.hasOwn(checked,row.id),`${path}:${i+1}`,`duplicate or already accepted ID ${row.id}`);
   const id=row.id, story=byId.get(id), old=archive.rows[id];
   let result;
   const replacement=old&&story?.type==='G'&&old.newSourceSha256!==story.sha256?await historicalGSource(root,story,old.newSourceSha256):null;
   if(old&&story?.sha256!==row.sha256){
    need(row.state==='engineering'&&old.packet===path&&old.line===i+1&&old.rowSha256===hash(line)&&
     old.oldSourceSha256===row.sha256&&(old.newSourceSha256===story?.sha256||replacement?.sha256===old.newSourceSha256)&&
     old.oldEvidence?.path===(row.evidencePath??join(dirname(story.sourcePath),'驗收紀錄','evidence',id+'.json'))&&/^[a-f0-9]{64}$/.test(old.oldEvidence?.sha256),
     id,'historical unresolved packet does not match the authorized replacement');
    // Do not apply the old conditions to a new manuscript or newly emit an
    // executable rule. The new manuscript is checked by the B8 compiler.
    result={evidence:old.oldEvidence,unresolved:'engineering',reason:row.reason};
   }else{
    const ownerRevision=story?.type!=='G'&&story?.sha256!==row.sha256?await ownerPin(story):null;
    const cleanup=story?.type!=='G'&&!ownerRevision&&story?.sha256!==row.sha256?await pin(story):null;
    result=await compileReviewRecord(root,story,row,cleanup,ownerRevision);
   }
   checked[row.id]={packet:path,line:i+1,evidence:result.evidence};
   if(result.rule)accepted[row.id]=result.rule;
   else (result.unresolved==='conflict'?conflicts:engineering)[row.id]={...checked[row.id],reason:result.reason,...(result.conflict?{conflict:result.conflict}:{})};
  }
 }
 // Old qualification packets remain read-only history. Their SHA remains
 // the source actually reviewed, while the B8 compiler emits the current SHA.
 const historicalCatalogue=await Promise.all(catalogue.map(async s=>{
  const rule=accepted[s.id]??TG_BASE_QUALIFICATIONS[s.id];
  if(rule&&s.type==='G'&&rule.sha256!==s.sha256)await historicalGSource(root,s,rule.sha256);
  return rule?{...s,sha256:rule.sha256}:s;
 }));
 inventoryRows(historicalCatalogue,{...TG_BASE_QUALIFICATIONS,...accepted});
 const sorted=o=>Object.fromEntries(Object.entries(o).sort(([a],[b])=>order(a,b)));
 const pending=catalogue.map(s=>s.id).filter(id=>!Object.hasOwn(checked,id)&&!Object.hasOwn(TG_BASE_QUALIFICATIONS,id));
 const summary={total:catalogue.length,baseline:Object.keys(TG_BASE_QUALIFICATIONS).length,added:Object.keys(accepted).length,
  executable:Object.keys(TG_BASE_QUALIFICATIONS).length+Object.keys(accepted).length,engineering:Object.keys(engineering).length,conflicts:Object.keys(conflicts).length,pending:pending.length};
 return {summary,next:pending,engineering:sorted(engineering),conflicts:sorted(conflicts),
  reviewed:sorted(Object.fromEntries(Object.keys(accepted).map(id=>[id,checked[id]]))),rules:sorted(accepted),byId};
}
export async function syncReviewPackets({root=repo,check=true}={}){
 if(!check)throw Error('Historical narrow-qualification writes are retired; check archived evidence only.');
 const {rules,byId,...manifest}=await compileQualificationReviews(root);
 const module='/* Generated by scripts/tg-compile-qualification-reviews.mjs. */\nexport const TG_REVIEW_PACKETS={\n'+
  Object.entries(rules).map(([id,r])=>' '+JSON.stringify(id)+':'+JSON.stringify(r)).join(',\n')+'\n};\n';
 for(const [path,s] of [[generated,module],[progress,JSON.stringify(manifest,null,2)+'\n']]){
  const target=join(root,path);
  need(await readFile(target,'utf8')===s,path,'historical generated data drift; do not overwrite current policy; review the authenticated historical source chain');
 }
 return manifest;
}
if(process.argv[1]&&pathToFileURL(resolve(process.argv[1])).href===import.meta.url){
 if(process.argv.includes('--write'))throw Error('Historical narrow-qualification write is retired. Use node scripts/verify-current-story-content.mjs for current policy; --check only reproduces archived evidence.');
 const args=process.argv.slice(2),next=args.find(a=>a.startsWith('--next')||a.startsWith('--engineering')),inspect=args.find(a=>a.startsWith('--inspect='));
 if(next||inspect){
  const r=await compileQualificationReviews();
  if(next){
   const prefix=next.split('=')[1]??'';
   need(['','T','G'].includes(prefix),'--next','use --next=T or --next=G');
   const limit=Number(args.find(a=>a.startsWith('--limit='))?.split('=')[1]??24);
   need(Number.isSafeInteger(limit)&&limit>0,'--limit','positive integer required');
   console.log((next.startsWith('--engineering')?Object.keys(r.engineering):r.next).filter(id=>id.startsWith(prefix)).slice(0,limit).map(id=>JSON.stringify({...r.byId.get(id),...(r.engineering[id]?{engineering:r.engineering[id]}:{})})).join('\n'));
  }else{
   const s=r.byId.get(inspect.slice(10));
   need(s,'--inspect','unknown story ID');
   console.log(JSON.stringify({story:s,sections:reviewSections(await readFile(join(repo,s.sourcePath),'utf8')),
    adjacentEvidence:join(dirname(s.sourcePath),'驗收紀錄','evidence',s.id+'.json')},null,2));
  }
 }else console.log(JSON.stringify({mode:'historical-narrow-qualification-check',replacement:'scripts/verify-current-story-content.mjs',...(await syncReviewPackets()).summary}));
}
