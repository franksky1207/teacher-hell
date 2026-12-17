import {journalRows} from "./history-query.r-3167398ef2bdbf6b.js";
/** Read-only 19-B qualification of formal story IDs. No draws or writes here. */
import {SENIOR_CALENDAR_VERSION,THREE_YEAR,planMode,gradeAt,calendarDay,CALENDAR,seniorCalendar,teachingTerm,yearData,assessmentCalendar} from "../calendar/calendar.r-8865a87d3cef0033.js";
import {admissionCalendar} from "../calendar/admissions.r-8865a87d3cef0033.js";
import {freezeData,dayNumber} from '../calendar/civil.js';
import {allowsTgReviewDay,allowsTgReviewSlot,tgSlotReservedForSchool,allowsTgStoryPeriod,isTgPeerMinimum} from "./tg-qualification-context.r-8865a87d3cef0033.js";
import {pDay} from "./p-career.r-8865a87d3cef0033.js";
import {TG_BROAD_PILOT} from './tg-broad-pilot.js';
import {TG_BROAD_PROMOTED} from './tg-broad-promoted.generated.js';
import {TG_REVIEWED_T} from './tg-reviewed-t.js';
import {TG_REVIEW_PACKETS} from './tg-qualification-reviews.generated.js';
import {TG_COMPILED_G} from './tg-compiled-g.generated.js';
import {TG_COMPILED_T} from './tg-compiled-t.generated.js';
import {TG_REVIEWED_T63,interviewContextCompatible} from "./tg-reviewed-t63.r-8865a87d3cef0033.js";
import {qualificationStudent,applicationFirstStage,ENTRANCE_PEER_QUERIES} from "./record-qualifications.r-8865a87d3cef0033.js";
import {runtimeCalendarDay,retiredAftercareReservation} from "./aftercare-calendar.r-8865a87d3cef0033.js";
import {rejectedIssueReservation} from "./issue-candidates.r-3167398ef2bdbf6b.js";
import {academicState,academicEligible} from "./academics.r-8865a87d3cef0033.js";
import {entranceAbsent,entranceCondition} from "./entrance.r-8865a87d3cef0033.js";
import {SCHOOL_SUBJECTS} from '../world/school-subjects.js';
import {surnameOf} from '../world/name-catalog.js';
import {ranking} from "../academics/learning.r-5dc4b494a07ab653.js";

const localStudent=(sha256,slotIds,evidence)=>({
 sha256,dayKinds:['school'],slotIds,roles:[{key:'student_a',kind:'student',mode:'onsite'}],evidence
});

/**
 * Each rule is a reviewed interpretation tied to one original's SHA, not a
 * default interpretation of Chinese prose or of G tags. These openings
 * establish their own immediate dialogue; they require no prior story,
 * relationship, consent, or disclosure in the save.
 */
export const TG_BASE_QUALIFICATIONS=freezeData({
 ...TG_COMPILED_G,
 ...TG_COMPILED_T,
 ...TG_REVIEWED_T,
 ...TG_REVIEWED_T63,
 'T1-002': {
   sha256:'333311563d3288fdae6de8247d0c26252f153cde7d8a788629fc8dbf42173e09',
   dayKinds:['summer-camp'],slotIds:['early'],roles:[{key:'student_a',kind:'student',mode:'onsite'}],
   evidence:'§1 暑輔首週、當日在場與身分已核實；§3 當前本班學生；§4 導師於進班前核對教室及名單。'
 },
 // An encountered event may supply a new local object or a voluntary
 // conversation in its opening; it may not manufacture a preexisting
 // assignment, prior story, personal relationship, official authorization,
 // or a result. Review links back to the exact Stage 3 source digest.
 'G0011': {
   sha256:'282d790accd32b3893a4d7bcd517aafc59a1d097350fb792e8b3c0df68ef427b',
   dayKinds:['school'],slotIds:['private'],roles:[{key:'guardian_a',kind:'caregiver',mode:'opening-contact'}],
   evidence:'§1 一般上課日課後，親師自願聯絡；§3 只用建檔照顧者；P01–P07 由當局家長來電，關閉擴音、核對立即安全，不假定孩子同意或共同通話。'
 },
 'G0004':localStudent('0b28c68833b62148d129d9d35a896495171bf03aa6ea4b8c0f4c6cfdf99bda50',['noon'],
   '§1 普通課間、班務而非競賽；§3、P01–P07 當事人當場計時、展示原紀錄，器材齊全且不計分。'),
 'G0008':localStudent('346913067440fba5702f0e97d40e85f84b8b12827b417b58056d821c78f3aa1b',['noon'],
   '§1 普通上課日午休；§3 當前本班學生，親見及本人資訊；P01、P05 當場發生並檢查食物，不推定家庭失職。'),
 'G0023':localStudent('4196d896e4c2dee6bc884ed7784eb1c59c57581f8f510f7162cfc1f456d6797e',['noon'],
   '§1 稿件仍為校內可控制的草稿；§3、P01–P03 本人當面看見傳給自己的整理稿，當場停止引用、不保證消除副本。'),
 'G0047':localStudent('91dbd6deffabcb3f81df6096a094ceced25cbec2dcba63b890f76b5b8fb1b7e0',['noon'],
   '§1 安全移置且不打開私物；§3、P01–P06 水瓶已找兩節，午休已經過至少兩節；現場由移物者說明、物主認領。'),
 'G0051':localStudent('0ee42eda6c983351ab6a9ef69ff498fcab2e5d9b466d60b810eba2f13ca221ee',['noon'],
   '§1、§3、P01–P06 課外閱讀平台，當事人自願出示本人所收訊息，導師當場辨識自己未轉寄。不讀取無授權的寄件紀錄。'),
 'G0067':localStudent('85e3512a87ffa73b090818b5e0dccaaec4af9de8a554464235334dd38837e356',['p2','p3','p4','p5','p6','p7'],
   '§1 普通節次內的非競賽練習；§3、P01–P08 開場建立當次示範者本人意願與材料接觸，沒授權同學計速。'),
 'G0068':localStudent('4f6777783817d3ea79629cc337918737388e0140472e2cd91747fdef8ba916e1',['noon'],
   '§1 校內移動；§3、P01–P06 現場為帶頭的本班學生，先中止危險並確認無傷，不推定其他事故。'),
 'G0099':localStudent('2205fa988fb6eb1935d48cfff32675b2a2ae140f6e4d4cb392a72015b774fcdf',['noon'],
   '§1 依餐食及安全規定；§3、P01–P05 午餐後收拾者當場發起提案、說明家人允許提供的用品，導師先處理眼前餐食；不預設分享角已成立。'),
 'G0119':localStudent('7a4fc253834d974dbec04e42b98772d09e23cb320f6fba7c0f6f41d9582d0881',['lunch'],
   '§1 正常午餐；§3、P01–P06 當次整理午餐的本班學生發起排隊重試，非既定永久幹部職務；閱過全四結果的正常用餐／自願界線。'),
 'G0121':localStudent('c0e7dec5917c00f4c4e3ebc019c0166089511af7f9ebe1e3d864a70633760e6c',['noon'],
   '§1 午休先隔離風險；§3、P01–P08 當事人親見櫃體，成年權責依原流程；四結果不讓學生移動櫃體。'),
 'G0215':localStudent('e1119b5bd7573615d90fa79dcdee339a54fb0189d8675bee9bdff1051be9457f',['noon'],
   '§1 午休；§3、P01–P05 目擊者本人在場，成人已疏開通道，無需特殊角色、交易或先前事件。'),
 'G0244':localStudent('783726051a0b12d4e8be57c2e9e3c611030140e791d392e725faa7be72d124a9',['noon'],
   '§1 例行課間非固定活動；§3、P01–P06 本次非正式慶生布置，學生活動開始前自行拒拍，未假定公開同意。'),
 'G0284':localStudent('3ea29fd32b2c661e1215e0e457f6e7287241b20d1fa3ccef644e8a29d3196783',['noon'],
   '§1 合法課間空間；§3、P01–P04 當事學生自行邀約，故事現場先離梯與停拍，不假設影片已錄。'),
 'G0412':localStudent('78d7e33907328ff7ffa302cb2854b0bc790effa1c5244654f915dac9d541ac0d',['noon'],
   '§1 午休；§3、P01–P06 當場註明窗扣合用、阻止追紙，分支依合法教室操作與休息需求。'),
 'G0485':localStudent('f4d0e4859a30502394895b83f0929dbadeb05066636114890f6d6b1f33268764',['noon'],
   '§1 午休、不強迫閉眼；§3、P01–P06 當場發現不適並撤回嘲弄，四結果均維持安靜休息及必要協助。')
});

export const TG_REVIEWED_QUALIFICATIONS=freezeData({...TG_BASE_QUALIFICATIONS,...TG_REVIEW_PACKETS});
// Only cases verified under the current policy can enter a new draw. Legacy
// qualifications remain available solely for earlier locked receipts and audit.
export const TG_ACTIVE_QUALIFICATIONS=freezeData({...TG_BROAD_PILOT,...TG_BROAD_PROMOTED});

// One shared lookup of formal semester boundaries; camp dates are not semesters.
const chronologicalTerms=CALENDAR.years.flatMap(y=>y.terms).sort((a,b)=>a.start.localeCompare(b.start));
const previousTermFor=new Map(chronologicalTerms.slice(1).map((term,i)=>[term.id,chronologicalTerms[i]]));
const runtime=w=>w.extensions?.['teacher-hell/world'];
const active=(r,date)=>r.from<=date&&(r.until===null||date<r.until);
const night=id=>/^study[123]$/.test(id);
const activeSlot=(day,current,id)=>day.slots.findIndex(s=>s.id===id)>=current;
const sameBindings=(a,b)=>a&&b&&Object.keys(a).length===Object.keys(b).length&&Object.entries(a).every(([key,value])=>Object.hasOwn(b,key)&&b[key]===value);

export function tgCareerDay(world,{cursor=null,order=null}={}){
 const {date}=world.position,plan=runtime(world)?.plan;
 if(plan?.validation!=='fixed-calendar-v2'||plan.startYear!==2026||
    plan.calendarVersion!==SENIOR_CALENDAR_VERSION||planMode(plan)!==THREE_YEAR)return {date,grade:null,kind:null,eligible:false,slots:[]};
 const fixed=pDay(date);
 const calendar=runtimeCalendarDay(world,date,cursor,order);
 const eligible=fixed.category==='TG'&&['school','summer-camp','winter-camp'].includes(calendar.kind)&&
   !calendar.exam&&!calendar.holiday.length&&!calendar.activities.length;
 return {date,grade:fixed.grade,kind:calendar.kind,eligible,slots:eligible?calendar.slots:[]};
}

/** B1 projects this from storyPlaybackWindow() against the single T20 source. */
function inTWindow(story,day){
 const w=story.window;
 return story.type==='T'&&w?.dates.includes(day.date)&&w.grade===day.grade;
}
function temporalRule(story,day,qualification,allowGInstructionalCamps=false){
 if(!['T','G'].includes(story.type))return 'invalid-type';
 if(story.type==='T'){
   if(!inTWindow(story,day))return 'outside-t-window';
   if(!story.window.phaseConfirmed&&!qualification?.phaseReviewed)return 'phase-boundary-review';
   if(story.window.prerequisites.some(p=>!['results-published','participant-informed'].includes(p)))return 'unverified-window-prerequisite';
   if(story.window.prerequisites.includes('results-published')&&
      !qualification?.checks?.some(c=>c.kind==='entrance')&&
      !qualification?.checks?.some(c=>c.kind==='publication'))return 'results-publication-unverified';
   if(story.window.prerequisites.includes('participant-informed')&&!qualification?.participantInformedByOpening&&
      !qualification?.checks?.some(c=>c.kind==='known-fact'))return 'participant-knowledge-unverified';
 }
 if(!qualification||qualification.sha256!==story.sha256)return 'unverified-story-conditions';
 if(!qualification.dayKinds.includes(day.kind)&&!(allowGInstructionalCamps&&story.type==='G'&&qualification.dayKinds.includes('school')&&['summer-camp','winter-camp'].includes(day.kind)))return 'outside-story-day-kind';
 if(qualification.grades&&!qualification.grades.includes(day.grade))return 'outside-story-grade';
 if(qualification.dates&&!qualification.dates.includes(day.date)||!allowsTgReviewDay(day,qualification.dayRequirements))return 'outside-story-date';
 return null;
}

function buildContext(world,day,reservations,omitted){
 const rt=runtime(world),n=world.numeric.evolution.world,registry=n.registry;
 const occupied=new Set(journalRows(world,'event-selection').flatMap(h=>h.data.selected)
  .filter(r=>r.date===day.date&&!retiredAftercareReservation(world,r.eventId)&&!rejectedIssueReservation(world,r.eventId)).map(r=>r.slotId));
 for(const r of reservations)
   if(r.date===day.date&&r!==omitted&&r.storyId!==omitted?.storyId)occupied.add(r.slotId);
 // At playback, a pinned story has already won the nightly allocation.
 // Other event reservations still count, but a plain slot completion only
 // closes its own carrier. Keep draw-time occupancy and cold receipts intact.
 const reservedNight=[...occupied].some(night);
 for(const h of journalRows(world,day.date,'date'))if(h.type==='slot-complete')occupied.add(h.at.slotId);
 const nightOccupied=omitted?reservedNight:[...occupied].some(night);
 const home=[...new Set(registry.enrollments.filter(e=>e.classId===registry.homeClassId&&e.status==='enrolled'&&active(e,day.date)&&n.people[e.personId]?.kind==='student').map(e=>e.personId))].sort();
 let academics;
 const academic=()=>academics??=academicState(world);
 // The deployed world models admissions absences, not a separate daily
 // attendance ledger. Ordinary on-campus interactions can establish presence
 // in their opening unless the authoritative admissions records exclude it.
 const presentStudent=new Map(home.map(id=>[id,day.grade!==3||!entranceAbsent(world,academic(),id)]));
 const bindingCache=new Map();
 const eligibleTransfers=new Map();
 for(const t of registry.transfers??[]){
  if(t.classId!==registry.homeClassId||t.status!=='completed'||!t.completedAt||t.completedAt>day.date||!home.includes(t.personId))continue;
  if(registry.enrollments.some(e=>e.personId===t.personId&&e.classId===t.classId&&e.from===t.completedAt&&e.status==='enrolled'&&active(e,day.date)))
   eligibleTransfers.set(t.personId,{grade:gradeAt(t.completedAt,rt.plan.startYear),days:dayNumber(day.date)-dayNumber(t.completedAt)});
 }
 const staff=registry.assignments.filter(a=>a.personId!==world.identity.playerId&&active(a,day.date));
 const before=rt.history.length+1;
 const current=day.slots.findIndex(s=>s.id===world.position.slotId);
 let facts;
 // A context is local to one eligibility query. Only evidence-sensitive
 // qualifications need this exact ordered, time-bounded view.
 return {rt,n,registry,home,presentStudent,staff,academic,occupied,nightOccupied,before,world,day,bindingCache,eligibleTransfers,
  get facts(){return facts??=rt.facts.filter(f=>{
   if(f.order>=before)return false;
   if(f.occurredAt.date!==day.date)return f.occurredAt.date<day.date;
   const actual=day.slots.findIndex(s=>s.id===f.occurredAt.slotId);
   return actual>=0&&actual<=current;
  });}};
}

// The registry provisions named subject identities and their school-level
// appointments together. A later class assignment alone conveys no subject,
// and a matching nickname/ID alone is not evidence of an active appointment.
function hasSchoolSubject(ctx,id,subject){
 if(!SCHOOL_SUBJECTS.includes(subject)||ctx.n.people[id]?.kind!=='other'||!ctx.n.people[id]?.roleIds?.includes(8))return false;
 return ctx.staff.some(a=>{
  if(a.personId!==id||a.classId!==null||a.roleId!==8)return false;
  for(let i=0;i<10;i++){
   const key=`teacher:${subject}:${i}`;
   if(a.id===`appointment:${key}`&&id===`staff:${encodeURIComponent(ctx.n.school?.id)}:${key}`&&ctx.n.school?.id)return true;
  }
  return false;
 });
}
// Names/portraits are supplied from the manuscript by the story player.
// The stable token fits the existing binding journal; it is not a person ID.
export function tgSceneNpcBinding(storyId,key){
 return /^(T[1-6]-\d{3}|G\d{4})$/.test(storyId)&&/^[a-z][a-z0-9_]*$/.test(key)?
    `tg-local:${storyId}:${key}`:null;
}
function rolesFor(ctx,role,storyId){
 if(role.kind==='npc'){
   const id=tgSceneNpcBinding(storyId,role.key);
   return id?[id]:[];
 }
 const {world,home,staff,n,registry,presentStudent,facts,day}=ctx;
 const contacted=id=>facts.some(f=>f.data?.type==='contact'&&f.occurredAt.date===day.date&&f.subjectIds.includes(id)&&
   f.subjectIds.includes(world.identity.playerId)&&f.witnessIds.includes(world.identity.playerId));
 if(role.kind==='player')return role.mode==='onsite'?[world.identity.playerId]:[];
 if(role.kind==='student')return home.filter(id=>{
   if(role.completedTransfer&&!ctx.eligibleTransfers.has(id))return false;
   if(role.gender!==undefined&&(!['male','female'].includes(role.gender)||registry.profiles?.[id]?.gender!==role.gender))return false;
   if(role.mode==='onsite')return presentStudent.get(id);
   // Valid only when this exact manuscript shows the student initiating a
   // permissible conversation. An on-campus absence isn't a remote-contact ban.
   // A participant may be named in a flashback/second scene without appearing
   // at the opening, answering a call, or being presently on site.
   if(['opening-contact','story-participant'].includes(role.mode))return true;
   return role.mode==='contact'&&contacted(id);
 });
 if(role.kind==='caregiver'&&['contact','opening-contact','opening-onsite','opening-child-relay','opening-record','story-participant'].includes(role.mode)){
   const links=n.careLinks.filter(l=>home.includes(l.studentId)&&n.people[l.caregiverId]?.kind==='caregiver');
   const ids=[...new Set(links.map(l=>l.caregiverId))].filter(id=>!role.familyRole||registry.profiles?.[id]?.familyRole===role.familyRole).sort();
   if(role.mode==='contact')return ids.filter(contacted);
   if(role.mode==='story-participant')return ids.filter(id=>
     !!registeredHomeHousehold(ctx,id)&&
     (role.familyRole||registry.profiles?.[id]?.primaryContact===true));
   // Opt-in only on the reviewed openings. Never infer this from a family
   // label or treat an unidentified/foreign contact as a legal caregiver.
   if(role.contactPriority==='any-legal')
    return ['opening-contact','opening-onsite'].includes(role.mode)?ids.filter(id=>registeredHomeHousehold(ctx,id)):[];
   if(role.contactPriority!==undefined&&
      (!['primary','additional'].includes(role.contactPriority)||role.mode!=='opening-contact'))return [];
   const priority=id=>role.contactPriority==='additional'?registry.profiles?.[id]?.primaryContact===false:
     (role.familyRole&&role.contactPriority===undefined)||registry.profiles?.[id]?.primaryContact===true;
   // This represents an attributed form reviewed as part of the manuscript,
   // not direct contact. No saved history, consent, visit or new fact follows.
   if(role.mode==='opening-record')return ids.filter(id=>priority(id)&&
     new Set(links.filter(l=>l.caregiverId===id).map(l=>l.studentId)).size===1);
   // A displayed message can involve a registered caregiver through the
   // child's own opening, without recording or implying direct contact.
   if(role.mode==='opening-child-relay')
     return ids.filter(id=>role.familyRole||registry.profiles?.[id]?.primaryContact===true);
   // Only for a reviewed opening where the registered caregiver initiates
   // contact, not as a substitute for a story's prior consent/disclosures.
   return ids.filter(id=>priority(id)&&
      new Set(links.filter(l=>l.caregiverId===id).map(l=>l.studentId)).size===1);
 }
 if(role.kind==='staff'){
   if(!['onsite','contact','opening-contact'].includes(role.mode)||role.roleId===undefined&&!role.administrativeOffice&&!role.teachesHome&&!role.teachesSameGrade)return [];
   const term=role.teachesSameGrade?teachingTerm(day.date,ctx.rt.plan.calendarVersion):null;
   const idSet=new Set(staff.filter(a=>(role.roleId===undefined||a.roleId===role.roleId)&&
     (!role.administrativeOffice||a.classId===null&&[2,3,4,5,6,7].includes(a.roleId))&&
     (!role.teachesHome||a.classId===registry.homeClassId&&a.roleId===8)&&
     (role.teachingSubject===undefined||role.teachesHome===true&&hasSchoolSubject(ctx,a.personId,role.teachingSubject))&&
     (!role.teachesSameGrade||term&&a.roleId===8&&
       registry.classes?.[a.classId]?.cohortStart===term.academicYear-day.grade+1)&&
     (!role.alsoOfficeRole||staff.some(office=>office.personId===a.personId&&office.classId===null&&office.roleId===role.alsoOfficeRole))&&
     (role.mode!=='contact'||contacted(a.personId))).map(a=>a.personId));
   return [...idSet].sort();
 }
 return [];
}
// Memoize only within one read-only eligibility query. No new persisted contact.
function registeredHomeHousehold(ctx,id){
 const cache=ctx.households??=new Map();
 if(cache.has(id))return cache.get(id);
 let row=null;
 if(ctx.n.people[id]?.kind==='caregiver'&&['father','mother','guardian'].includes(ctx.registry.profiles?.[id]?.familyRole)){
  const linked=[...new Set(ctx.n.careLinks.filter(l=>l.caregiverId===id&&ctx.home.includes(l.studentId)).map(l=>l.studentId))];
  if(linked.length===1){
   const child=linked[0],family=ctx.n.people[child]?.familyId;
   if(family&&ctx.n.people[id].familyId===family&&Object.hasOwn(ctx.n.families??{},family))row={child,family};
  }
 }
 cache.set(id,row);
 return row;
}
// Read only comparable, posted, consecutive regular-exam rounds of the
// current year/class. The manuscript does not specify whether “rank” is class
// or grade, so require the stated improvement in both published views.
export function tgExamRankImproved(day,version,term,homeClass,id,minimum,enrollmentFrom,comparison='both'){
 if(!['both','either'].includes(comparison)||!term||term.grade!==day.grade||!Number.isInteger(minimum)||minimum<1)return false;
 const policy=assessmentCalendar(term.termId,day.grade,version);
 const posted=policy.exams.filter(e=>e.kind==='term-exam'&&
  policy.examPublications.find(p=>p.round===e.round)?.date<=day.date).slice(-2);
 if(posted.length!==2||typeof enrollmentFrom!=='string'||posted[0].dates[0]<enrollmentFrom)return false;
 const [before,after]=posted.map(e=>ranking(term,e.round).find(r=>r.id===id&&r.classId===homeClass));
 if(!before||!after||!before.signature||before.signature!==after.signature)return false;
 const classImproved=before.classRank-after.classRank>=minimum;
 const gradeImproved=before.gradeRank-after.gradeRank>=minimum;
 return comparison==='either'?classImproved||gradeImproved:classImproved&&gradeImproved;
}
// Only compare complete, officially published grade points. The tolerance
// is explicit and scoped in the authorized qualification packet.
export function samePublishedGsatLevels(a,b,maximumDifference=0){
 if(!Number.isInteger(maximumDifference)||maximumDifference<0||maximumDifference>15)return false;
 const keys=['國文','英文','數學A','數學B','社會','自然'];
 return a?.published===true&&b?.published===true&&keys.every(k=>{
   const score=a.subjects?.[k];
   const other=b.subjects?.[k];
   return Number.isInteger(score)&&score>=0&&score<=15&&Number.isInteger(other)&&other>=0&&other<=15&&
    Math.abs(other-score)<=maximumDifference;
 });
}
/** The official registry stores the second-stage batch close, not private
 * individual interview dates. A source-reviewed caregiver account supplies
 * the individual scene phase within the official window, only for a real
 * first-stage pass and absent contradictory committed outcomes. */
export function tgApplicationInterviewPhase(entrance,id,date,version,phase){
 if(!['before','after-unpublished'].includes(phase)||version!==SENIOR_CALENDAR_VERSION)return false;
 const person=entrance?.students?.[id];
 const interviewWindow=seniorCalendar.admissions.find(n=>n.kind==='application-interview-window');
 if(!person||!interviewWindow||date<interviewWindow.start||date>interviewWindow.end)return false;
 const nodes=admissionCalendar(entrance.cohort,version);
 const registration=nodes.find(n=>n.kind==='application-register');
 const screen=nodes.find(n=>n.kind==='application-screen');
 const release=nodes.find(n=>n.kind==='application-result');
 const committed=kind=>entrance.completed?.some(a=>nodes.some(n=>n.kind===kind&&a.id===n.id&&a.kind===n.kind&&a.date===n.date&&n.date<=date));
 if(!registration||!screen||!release||!committed('application-register')||!committed('application-screen')||
   typeof person.joinedAt!=='string'||person.joinedAt>registration.date||
   date>=release.date||committed('application-result')||
   ['special','stars','stars8'].includes(person.confirmed?.route)&&person.confirmed.date<=registration.date)return false;
 const applications=(person.applications??[]).filter(a=>a.route==='application');
 if(applications.some(a=>typeof a.programmeId!=='string'||!a.programmeId||a.screenedAt!==screen.date)||
   new Set(applications.map(a=>a.programmeId)).size!==applications.length)return false;
 const occurred=when=>typeof when==='string'&&when<=date;
 return applications.some(a=>{
  if(occurred(a.publishedAt))return false;
  const reviewed=occurred(a.reviewedAt);
  if(phase==='before')return !reviewed&&!committed('application-review')&&a.status==='screened';
  return (reviewed&&a.status==='reviewed')||(!committed('application-review')&&a.status==='screened');
 });
}

function hasProof(check,ctx,bindings){
 const {world,rt,academic,facts,before}=ctx;
 const resolved=key=>key==='teacher'?world.identity.playerId:bindings[key];
 const person=resolved(check.role);
 if(check.kind==='other-enrolled-home-student'){
   if(!person||!ctx.home.includes(person))return false;
   const used=new Set(Object.values(bindings));
   return ctx.home.some(id=>!used.has(id));
 }
 if(check.kind==='home-roster-size')
   return Number.isInteger(check.exact)&&check.exact>=1&&check.exact<=42&&ctx.home.length===check.exact;
 if(check.kind==='home-roster-shared-surname'){
   const familyNames=new Set();
   for(const id of ctx.home){
     const fullName=ctx.registry.profiles?.[id]?.displayName;
     if(typeof fullName!=='string'||!fullName.trim())continue;
     const surname=surnameOf(fullName);
     if(surname&&familyNames.has(surname))return true;
     if(surname)familyNames.add(surname);
   }
   return false;
 }
 if(['home-enrollment-at-activity','former-home-student-at-activity'].includes(check.kind)){
   if(!person||check.date>=ctx.day.date||check.date<CALENDAR.range[0])return false;
   const policy=calendarDay(check.date,gradeAt(check.date,rt.plan.startYear),rt.plan.calendarVersion);
   if(!policy.activities.some(a=>a.id===check.activityId))return false;
   const prior=ctx.registry.enrollments.filter(e=>e.classId===ctx.registry.homeClassId&&active(e,check.date));
   if(check.kind==='home-enrollment-at-activity')return prior.some(e=>e.personId===person);
   const used=new Set(Object.values(bindings));
   return prior.some(e=>!used.has(e.personId)&&ctx.n.people[e.personId]?.kind==='student'&&
     e.status==='transferred-out'&&e.until!==null&&e.until<=ctx.day.date&&
     !ctx.registry.enrollments.some(r=>r.personId===e.personId&&active(r,ctx.day.date)));
 }
 if(check.kind==='gsat-published-levels-match'){
   const other=resolved(check.other);
   if(!person||!other||person===other||ctx.presentStudent.get(person)!==true||ctx.presentStudent.get(other)!==true)
     return false;
   const records=academic(),published={kind:'record-v1',query:'gsat-own-published',subject:'participant'};
   if(![person,other].every(id=>entranceCondition(records,id,published,world)))return false;
   return samePublishedGsatLevels(records.entrance?.students[person]?.gsat,records.entrance?.students[other]?.gsat,check.maximumDifference);
 }
 if(check.kind==='exam-rank-improved'){
   const term=teachingTerm(ctx.day.date,rt.plan.calendarVersion);
   const latest=person&&ctx.registry.enrollments.find(e=>e.personId===person&&e.classId===ctx.registry.homeClassId&&e.status==='enrolled'&&active(e,ctx.day.date));
   return !!latest&&ctx.presentStudent.get(person)===true&&!!term&&!term.camp&&
    tgExamRankImproved(ctx.day,rt.plan.calendarVersion,academic().terms[term.id],ctx.registry.homeClassId,person,check.minimum,latest.from,check.comparison);
 }
 if(check.kind==='linked-additional-caregiver'){
   const own=person&&registeredHomeHousehold(ctx,person);
   if(!own)return false;
   return ctx.n.careLinks.some(link=>{
     if(link.studentId!==own.child||link.caregiverId===person)return false;
     const other=registeredHomeHousehold(ctx,link.caregiverId);
     return other?.child===own.child&&other.family===own.family;
   });
 }
 if(check.kind==='household-contacts'){
   const other=resolved(check.other);
   if(!person||!other||person===other||!['same-child','different-household'].includes(check.scope))return false;
   const a=registeredHomeHousehold(ctx,person),b=registeredHomeHousehold(ctx,other);
   if(!a||!b)return false;
   return check.scope==='same-child'?a.child===b.child&&a.family===b.family:a.child!==b.child&&a.family!==b.family;
 }
 if(check.kind==='has-active-home-subject-teacher')
   return ctx.staff.some(a=>a.roleId===8&&a.classId===ctx.registry.homeClassId);
 if(check.kind==='has-school-subject-teacher')
   return ctx.staff.some(a=>hasSchoolSubject(ctx,a.personId,check.subject));
 if(check.kind==='player-teaching-subject')
   return SCHOOL_SUBJECTS.includes(check.subject)&&rt.plan.subject===check.subject;
 if(check.kind==='without-active-office')
   return !!person&&!ctx.staff.some(a=>a.personId===person&&a.classId===null&&[1,2,3,4,5,6,7].includes(a.roleId));
 if(check.kind==='player-teaching-language')return ['國文','英文'].includes(rt.plan.subject);
 if(check.kind==='registered-caregiver-for-opening'){
   if(!person||ctx.presentStudent.get(person)!==true||!['onsite','remote'].includes(check.contactMode)||
     check.contactMode==='onsite'&&ctx.day.kind!=='school')return false;
   const links=ctx.n.careLinks.filter(l=>ctx.home.includes(l.studentId)&&ctx.n.people[l.caregiverId]?.kind==='caregiver');
   if(check.familyRole!==undefined&&!['father','mother'].includes(check.familyRole))return false;
   const matchesProfile=id=>{
    const profile=ctx.registry.profiles?.[id];
    return check.familyRole===undefined?profile?.primaryContact===true:profile?.familyRole===check.familyRole;
   };
   const eligible=new Set(links.filter(l=>l.studentId===person&&matchesProfile(l.caregiverId)&&
    new Set(links.filter(other=>other.caregiverId===l.caregiverId).map(other=>other.studentId)).size===1).map(l=>l.caregiverId));
   return eligible.size===1;
 }
 if(check.kind==='active-home-class-officer')
   return !!person&&ctx.presentStudent.get(person)===true&&ctx.n.people[person]?.roleIds?.includes(14)===true&&
     ctx.registry.assignments.some(a=>a.personId===person&&a.classId===ctx.registry.homeClassId&&
       a.roleId===14&&active(a,ctx.day.date));
 if(['linked-present-child','linked-child-previous-term'].includes(check.kind)){
   if(!person)return false;
   const linked=[...new Set(ctx.n.careLinks.filter(r=>r.caregiverId===person&&ctx.home.includes(r.studentId)).map(r=>r.studentId))];
   if(linked.length!==1||ctx.presentStudent.get(linked[0])!==true)return false;
   if(check.kind==='linked-present-child')return true;
   if(check.gender!==undefined&&(!['male','female'].includes(check.gender)||
     ctx.registry.profiles?.[linked[0]]?.gender!==check.gender))return false;
   const current=teachingTerm(ctx.day.date,rt.plan.calendarVersion);
   const previous=ctx.day.kind==='school'&&!current?.camp&&previousTermFor.get(current?.id);
   return !!previous&&ctx.registry.enrollments.some(e=>e.personId===linked[0]&&e.classId===ctx.registry.homeClassId&&
     e.status==='enrolled'&&e.from<=previous.start&&active(e,ctx.day.date));
 }
 if(check.kind==='new-home-teacher-this-academic-year'){
   if(!person)return false;
   const term=teachingTerm(ctx.day.date,rt.plan.calendarVersion);
   if(!term)return false;
   const start=yearData(term.academicYear,rt.plan.calendarVersion).summerCamp;
   const ties=ctx.registry.assignments.filter(a=>a.personId===person&&a.classId===ctx.registry.homeClassId&&a.roleId===8);
   return ties.some(a=>a.from>=start&&active(a,ctx.day.date))&&!ties.some(a=>a.from<start);
 }
 if(['shared-first-stage-pass','other-present-home-first-stage-pass-shared'].includes(check.kind)){
   if(!person||ctx.presentStudent.get(person)!==true)return false;
   const results=academic(),own=applicationFirstStage(results,person,'participant',world);
   if(!own?.length)return false;
   const pool=check.kind==='shared-first-stage-pass'?[resolved(check.other)]:ctx.home.filter(id=>!Object.values(bindings).includes(id));
   return pool.some(id=>id!==person&&ctx.presentStudent.get(id)===true&&applicationFirstStage(results,id,'participant',world)?.some(p=>own.includes(p)));
 }
 if(check.kind==='other-present-home-student'){
   if(!person)return false;
   const used=new Set(Object.values(bindings));
   // For a caregiver meeting, do not use the caregiver's own child to
   // satisfy the independent on-site student required by the manuscript.
   if(ctx.n.people[person]?.kind==='caregiver')
     for(const link of ctx.n.careLinks)if(link.caregiverId===person)used.add(link.studentId);
   const minimum=check.minimum??1;
   if(check.entranceQuery!==undefined&&!ENTRANCE_PEER_QUERIES.includes(check.entranceQuery))return false;
   return isTgPeerMinimum(minimum)&&ctx.home.filter(id=>!used.has(id)&&ctx.presentStudent.get(id)===true&&
     (check.entranceQuery===undefined||entranceCondition(academic(),id,{kind:'record-v1',query:check.entranceQuery,subject:'participant'},world))).length>=minimum;
 }
 if(check.kind==='other-present-transfer'){
   if(!person||![1,2,3].includes(check.maxEntryGrade))return false;
   const used=new Set(Object.values(bindings));
   return [...ctx.eligibleTransfers].some(([id,{grade,days}])=>!used.has(id)&&grade>=1&&grade<=check.maxEntryGrade&&
     days>=(check.minDaysAfterTransfer??0)&&days<=(check.maxDaysAfterTransfer??Infinity)&&ctx.presentStudent.get(id)===true&&
     (!check.minimumOtherPeers||ctx.home.filter(peer=>peer!==id&&!used.has(peer)&&ctx.presentStudent.get(peer)===true).length>=check.minimumOtherPeers));
 }
 if(check.kind==='application-interview-phase'){
   const id=person&&qualificationStudent(world,person,check.subject);
   return !!id&&tgApplicationInterviewPhase(academic().entrance,id,ctx.day.date,rt.plan.calendarVersion,check.phase);
 }
 if(check.kind==='interview-compatible'){
   if(!person||![1,2].includes(check.minimum))return false;
   const id=qualificationStudent(world,person,check.subject);
   return !!id&&interviewContextCompatible(academic().entrance,id,world.position.date,check.minimum);
 }
 if(check.kind==='entrance')return !!person&&entranceCondition(academic(),person,check.query,world);
 if(check.kind==='academic')return !!person&&academicEligible(world,person,check.query,academic());
 if(check.kind==='relationship'){
   const other=resolved(check.other);
   if(!person||!other)return false;
   return check.relation==='careLink'&&ctx.n.careLinks.some(l=>l.caregiverId===person&&l.studentId===other);
 }
 const people=(check.subjectRoles??[]).map(resolved);
 if(people.some(id=>!id))return false;
 if(check.kind==='history'){
   if(!check.historyType)return false;
   return rt.history.some(h=>h.type===check.historyType&&people.every(id=>h.data.participantIds?.includes(id))&&
     (check.historyId===undefined||h.id===check.historyId));
 }
 if(!['known-fact','publication'].includes(check.kind)||!check.factType||check.kind==='known-fact'&&!person)return false;
 return facts.some(f=>f.data?.type===check.factType&&people.every(id=>f.subjectIds.includes(id))&&
   (check.dataKey===undefined||Object.hasOwn(f.data,check.dataKey)&&f.data[check.dataKey]===check.dataValue)&&
   (check.kind==='publication'||rt.disclosures.some(d=>d.actorId===person&&d.factId===f.id&&d.order<before)||
     rt.knowledge.some(k=>k.actorId===person&&k.factId===f.id&&k.belief==='believed'&&k.order<before)));
}
function compileBindings(story,qualification,ctx){
 const required=story.roleSlots.map(x=>x.key).sort();
 if(required.join('|')!==qualification.roles.map(x=>x.key).sort().join('|'))return [];
 // Story weighting never depends on the number of eligible casts. Share
 // identical cast searches within the current world snapshot; no cache is
 // retained after a world update. Freeze to avoid shared aliases changing a
 // different story's qualification after this read-only query.
 for(const r of qualification.roles.filter(r=>r.mode==='opening-child-relay')){
   const rel=(qualification.checks??[]).filter(c=>c.kind==='relationship'&&c.relation==='careLink'&&c.role===r.key);
   if(rel.length!==1||!qualification.roles.some(a=>a.key===rel[0].other&&a.kind==='student'&&a.mode==='onsite'))return [];
 }
 for(const r of qualification.roles.filter(r=>r.mode==='opening-record'||r.contactPriority==='additional')){
   const scope=r.mode==='opening-record'?'different-household':'same-child';
   if(!(qualification.checks??[]).some(c=>c.kind==='household-contacts'&&c.scope===scope&&
    ((c.role===r.key&&c.other!==r.key)||(c.other===r.key&&c.role!==r.key))&&
    qualification.roles.some(a=>a.key===(c.role===r.key?c.other:c.role)&&a.kind==='caregiver'&&a.mode==='opening-contact'&&
     (scope!=='same-child'||a.contactPriority==='primary'))))return [];
 }
 const local=qualification.roles.some(r=>r.kind==='npc');
 const cacheKey=JSON.stringify([local?story.id:null,qualification.roles,qualification.checks??[]]);
 if(ctx.bindingCache.has(cacheKey))return ctx.bindingCache.get(cacheKey);
 let rows=[{}];
 for(const role of qualification.roles){
   const people=rolesFor(ctx,role,story.id);
   rows=rows.flatMap(row=>people.filter(id=>!Object.values(row).includes(id)).map(id=>({...row,[role.key]:id})));
 }
 const result=freezeData(rows.filter(row=>(qualification.checks??[]).every(c=>hasProof(c,ctx,row))));
 ctx.bindingCache.set(cacheKey,result);
 return result;
}

/** Static witnesses shared by the live compiler and the cold lock checker.
 * Casts and transient facts are checked by the live eligibility context, not
 * reconstructed from the terminal registry during V3 restore. */
export function tgHasTWindow(day,catalog,qualifications=TG_ACTIVE_QUALIFICATIONS){
 return day.eligible&&catalog.some(s=>{
   if(!inTWindow(s,day))return false;
   if(s.window.phaseConfirmed)return true;
   const rule=Object.hasOwn(qualifications,s.id)?qualifications[s.id]:null;
   return !!rule?.phaseReviewed&&rule.sha256===s.sha256&&rule.dayKinds.includes(day.kind)&&
     (!rule.dates||rule.dates.includes(day.date));
 });
}
export function tgLegalCarrierIds(day,startSlotId,story,qualification,occupied,{allowGInstructionalCamps=false}={}){
 if(!day.eligible||temporalRule(story,day,qualification,allowGInstructionalCamps))return [];
 return carrierIds(day,startSlotId,qualification,occupied);
}
function carrierIds(day,startSlotId,qualification,occupied,nightOccupied=[...occupied].some(night)){
 const current=day.slots.findIndex(s=>s.id===startSlotId);
 if(current<0)return [];
 return day.slots.filter(s=>
   (qualification.periods?allowsTgStoryPeriod(s,qualification.periods):
    !tgSlotReservedForSchool(s)&&qualification.slotIds.includes(s.id)&&allowsTgReviewSlot(day,s,qualification.slotRequirements))&&
   activeSlot(day,current,s.id)&&!occupied.has(s.id)&&(!night(s.id)||!nightOccupied)).map(s=>s.id);
}

export function buildTgCareerEligibility(world,catalog,{usedStoryIds=[],reservations=[],qualifications=TG_ACTIVE_QUALIFICATIONS,omitReservation=null,allowGInstructionalCamps=false}={}){
 const day=tgCareerDay(world),rejected=[],candidates=[];
 const hasTWindow=tgHasTWindow(day,catalog,qualifications);
 if(!day.eligible)return {day,hasTWindow,candidates,rejected};
 const ctx=buildContext(world,day,reservations,omitReservation),used=new Set(usedStoryIds);
 for(const story of catalog){
   const qualification=Object.hasOwn(qualifications,story.id)?qualifications[story.id]:null;
   let reason=used.has(story.id)?'already-used':temporalRule(story,day,qualification,allowGInstructionalCamps);
   const slotIds=reason?[]:carrierIds(day,world.position.slotId,qualification,ctx.occupied,ctx.nightOccupied);
   if(!reason&&!slotIds.length)reason='no-legal-slot';
   const bindings=reason?[]:compileBindings(story,qualification,ctx);
   if(!reason&&!bindings.length)reason='no-legal-bindings';
   if(reason){rejected.push({storyId:story.id,reason});continue;}
   candidates.push({storyId:story.id,type:story.type,slotIds,studentSlots:qualification.roles.filter(r=>r.kind==='student'&&r.mode!=='story-participant').map(r=>r.key),bindingsBySlot:Object.fromEntries(slotIds.map(slot=>[slot,bindings]))});
 }
 return {day,hasTWindow,candidates,rejected};
}

export function validateTgCareerReservation(world,catalog,reservation,{reservations=[],qualifications=TG_ACTIVE_QUALIFICATIONS,allowGInstructionalCamps=false}={}){
 if(world.position.date!==reservation.date||world.position.slotId!==reservation.slotId)return false;
 const story=catalog.find(x=>x.id===reservation.storyId);
 if(!story)return false;
 const result=buildTgCareerEligibility(world,[story],{reservations,qualifications,omitReservation:reservation,allowGInstructionalCamps});
 return result.candidates[0]?.bindingsBySlot[reservation.slotId]?.some(b=>sameBindings(b,reservation.bindings))??false;
}
