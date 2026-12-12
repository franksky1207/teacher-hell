import {assertShape,identifier} from '../player/panel.js';
import {hasDirectTeacher,validateAbilities} from '../player/direct-abilities.js';
import {validateTeacherStates} from "../player/p-state.r-5dc4b494a07ab653.js";
import {numericValue} from '../numeric/math.js';
import {isDirectCareer} from './phase20-rules.js';
import {formalNpcValue} from '../world/story-value-contract.js';

export const PHASE20_RATING_KEY='teacher-hell/phase20-rating-data';
export const CLASS_RATING_CODES=Object.freeze(['9-1','9-2','9-3']);
export const RELATION_RATING_CODES=Object.freeze(['5-1','5-2','5-3','5-4','8-1','8-2']);
export const REVERSED_RELATION_RATING_CODES=Object.freeze(['5-4','8-2']);
export const OPENING_RATING_VALUE=50;
const common=['careerId','classId','date'];
const check=(ok,why)=>{if(!ok)throw new RangeError(why);};
const relevant=(n,ids,keys,domain)=>Object.fromEntries(ids.map(id=>[id,Object.fromEntries(keys.map(k=>[k,formalNpcValue(n,id,k,domain(k))]))]));
const classDomain=code=>code==='9-3'?'personal':'toward-teacher';
const toward=()=> 'toward-teacher';

function samples(world){
 const n=world.numeric.evolution.world,studentIds=[...n.classroom.studentIds].sort();
 const enrolled=new Set(studentIds);
 const caregiverIds=[...new Set(n.careLinks.filter(l=>enrolled.has(l.studentId)).map(l=>l.caregiverId))].sort();
 check(studentIds.length>0&&caregiverIds.length>0,'Rating requires a live class before roster archival');
 return {classStudents:relevant(n,studentIds,CLASS_RATING_CODES,classDomain),
  relationshipStudents:relevant(n,studentIds,RELATION_RATING_CODES,toward),
  relationshipCaregivers:relevant(n,caregiverIds,RELATION_RATING_CODES,toward)};
}
const identity=world=>({careerId:world.identity.careerId,classId:world.numeric.evolution.world.classroom.id,date:world.position.date});
/** 20-B calls at the real opening after initialization; do not use as migration. */
export function capturePhase20RatingOpening(world){
 const r=world.extensions['teacher-hell/world'];
 check(isDirectCareer(world)&&hasDirectTeacher(world.numeric.evolution.world),'Rating opening requires a new direct career, not an imported legacy snapshot');
 check(r?.revision===1&&r.history.length===1&&r.history[0].type==='school'&&r.history[0].data.change.type==='school-initialize','Rating opening requires untouched initial school history');
 const i=identity(world),s=samples(world);
 check(i.date==='2026-07-20'&&world.position.slotId==='early','Capture baseline at the original career opening only');
 const studentCount=Object.keys(s.classStudents).length,caregiverCount=Object.keys(s.relationshipCaregivers).length;
 check(studentCount===40&&caregiverCount===76,'Unexpected original class or caregiver census');
 const n=world.numeric.evolution.world,registry=n.registry;
 const roster=n.classroom.studentIds,profiles=registry.profiles,care=n.careLinks;
 const links=new Map(roster.map(id=>[id,[]]));
 for(const {studentId,caregiverId} of care)if(links.has(studentId))links.get(studentId).push(caregiverId);
 const portraits=new Set(),familyIds=new Set();let pairs=0,soloParents=0,guardians=0,males=0;
 for(const id of roster){
  const p=profiles[id],art=p.appearance.portraitIndex;
  check(['male','female'].includes(p.gender)&&Number.isInteger(art)&&art>=(p.gender==='male'?1:21)&&art<=(p.gender==='male'?20:40)&&!portraits.has(art),'Invalid opening portrait assignment');
  portraits.add(art);males+=Number(p.gender==='male');
  const family=n.people[id].familyId,c=links.get(id);
  check(!familyIds.has(family)&&c.every(cid=>n.people[cid].familyId===family)&&c.filter(cid=>profiles[cid].primaryContact).length===1,'Invalid opening family or primary contact');
  familyIds.add(family);
  const roles=c.map(cid=>profiles[cid].familyRole).sort().join(',');
  if(roles==='father,mother')pairs++;
  else if(roles==='guardian')guardians++;
  else if(roles==='father'||roles==='mother')soloParents++;
  else throw new RangeError('Invalid opening caregiver roles');
 }
 check(males===20&&pairs===36&&soloParents===3&&guardians===1,'Invalid opening sex or household allocation');
 check(Object.values(s).every(rows=>Object.values(rows).every(values=>Object.values(values).every(x=>x===OPENING_RATING_VALUE))),'Opening rating fields must actually be 50');
 return {version:1,opening:{...i,studentCount,caregiverCount,value:OPENING_RATING_VALUE},terminal:null};
}
/** 20-E calls with the valid pre-archive roster. No grade, weights, or final
 * transaction is computed here. Only the minimal approved data is mirrored. */
export function capturePhase20RatingTerminal(world){
 const n=world.numeric.evolution.world,i=identity(world);
 check(i.date==='2029-06-29','Capture terminal inputs at the legal final date only');
 const candidate={...i,abilities:structuredClone(n.player.abilities),states:structuredClone(n.teacherStates),...samples(world)};
 validateTerminal(candidate);
 return candidate;
}
function rowCheck(rows,keys){
 assertShape(rows,Object.keys(rows??{}));
 const ids=Object.keys(rows);check(ids.length>0,'Rating roster cannot be empty');
 for(const id of ids){identifier(id);assertShape(rows[id],keys);Object.values(rows[id]).forEach(numericValue);}
 return ids.sort();
}
function validateTerminal(t){
 assertShape(t,[...common,'abilities','states','classStudents','relationshipStudents','relationshipCaregivers']);
 for(const key of common)identifier(t[key]);
 check(t.date==='2029-06-29','Incorrect terminal rating date');
 validateAbilities(t.abilities);validateTeacherStates(t.states);
 const a=rowCheck(t.classStudents,CLASS_RATING_CODES),b=rowCheck(t.relationshipStudents,RELATION_RATING_CODES),c=rowCheck(t.relationshipCaregivers,RELATION_RATING_CODES);
 check(JSON.stringify(a)===JSON.stringify(b)&&c.every(id=>!a.includes(id)),'Mismatched student/caregiver group');
}
export function validatePhase20RatingData(data,careerId,classId,world=null){
 assertShape(data,['version','opening','terminal']);check(data.version===1,'Unknown rating data version');
 const a=data.opening;assertShape(a,[...common,'studentCount','caregiverCount','value']);
 check(a.careerId===careerId&&a.classId===classId&&a.date==='2026-07-20'&&a.studentCount===40&&a.caregiverCount===76&&a.value===50,'Invalid fixed opening rating baseline');
 if(data.terminal!==null){
  validateTerminal(data.terminal);check(data.terminal.careerId===careerId&&data.terminal.classId===classId,'Foreign terminal rating data');
  if(world){
   const n=world.numeric.evolution.world,r=world.extensions['teacher-hell/world'];
   const archive=r.history.find(h=>h.type==='cohort-completion'&&h.data.classId===classId&&h.at.date===data.terminal.date);
   check(archive,'Terminal input must be attached to the effective class archive');
   const ids=archive.data.outcomes.map(x=>x.personId);
   // The existing cohort validator audits this archive against enrollment receipts.
   const preArchive={...world,numeric:{...world.numeric,evolution:{...world.numeric.evolution,world:{...n,classroom:{...n.classroom,studentIds:ids}}}}};
   const expected=capturePhase20RatingTerminal(preArchive);
   for(const group of ['classStudents','relationshipStudents','relationshipCaregivers','abilities','states']){
    const actual=data.terminal[group];
    check(Object.keys(actual).length===Object.keys(expected[group]).length&&Object.entries(expected[group]).every(([id,value])=>
     typeof value==='number'?actual[id]===value:Object.hasOwn(actual,id)&&Object.keys(value).every(code=>actual[id][code]===value[code])),'Terminal rating values differ from the verified pre-archive roster');
   }
  }
 }
 return data;
}
