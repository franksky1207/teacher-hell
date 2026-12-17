import {makeDirectTeacher} from '../player/direct-abilities.js';
import {validateDirectAbilityDraft} from '../player/direct-ability-draft.js';
import {DIRECT_RULES,LEGACY_RULES} from './phase20-rules.js';
/** Build a detached, reproducible formal three-year opening. Persistence belongs to storage/session. */
import {makeTeacherProfile,TEACHER_PROFILE_KEY} from './teacher-profile.js';
import { confirmCandidate, restoreCreation } from '../player/creation.js';
import { createWorld } from "../world/world.r-5dc4b494a07ab653.js";
import { startEvolution } from "../evolution/time.r-5dc4b494a07ab653.js";
import { startSettlement } from "../changes/settlement.r-3167398ef2bdbf6b.js";
import { createRandom } from '../numeric/random.js';
import { createId, restoreFoundationEnvelope } from "../contracts/foundation.r-3167398ef2bdbf6b.js";
import { newThreeYearStart } from "../calendar/calendar.r-8865a87d3cef0033.js";
import { startThreeYearSchoolCareer } from "./transactions.r-aeb9187944b9c4de.js";

export function createCareerOpening({candidate,...options}) {
  const draft=restoreCreation(candidate);
  if(draft.phase!=='candidate')throw new RangeError('A candidate awaiting confirmation is required');
  return assembleCareerOpening(confirmCandidate(draft),LEGACY_RULES,options);
}

export const createIntegratedDirectOpening=options=>createDirectCareerOpening({...options,integrated:true});

export function createDirectCareerOpening({abilityDraft,playerId='teacher',schoolId='school',...options}){
  const draft=validateDirectAbilityDraft(abilityDraft);
  if(draft.difficulty!==options.difficulty)throw new RangeError('Ability draft belongs to a different difficulty');
  const current={playerId,schoolId,outlook:{fromId:playerId,toId:schoolId,values:{'5-4':0}},
   evaluations:[30,50].map((v,i)=>({sourceId:i?'bootstrap:professional-entry':'bootstrap:unfamiliarity',
    kind:'bootstrap',targetId:playerId,scope:'provisional-unacquainted-prior; not observed NPC opinion or historical complaint',
    weight:1,values:{'8-1':v,'8-2':100-v,'5-3':v,'5-1':v,'5-4':100-v}}))};
  return assembleCareerOpening(makeDirectTeacher({current,abilities:draft.abilities,random:draft.random,
   difficulty:draft.difficulty}),DIRECT_RULES,options);
}
function assembleCareerOpening(player,rules,{seed,taipeiDate,difficulty,subject,careerKey,teacherName=null,integrated=false,legacyBalance=false}){
  if(typeof careerKey!=='string'||!careerKey)throw new TypeError('A unique career key is required');
  const id=(kind,...parts)=>createId(kind,[careerKey,...parts]),careerId=id('career','1');
  const world=createWorld({seed,player,directCareerId:rules===DIRECT_RULES?careerId:null});
  const attemptId=id('attempt','1'), date=newThreeYearStart(taipeiDate).start;
  const schoolYearId=id('cohort','opening'), openingId=id('history','opening');
  const numeric=startSettlement(startEvolution(world,{seed,date,schoolYearId,openingId}),{seed,attemptId});
  const foundation=restoreFoundationEnvelope({
    kind:'teacher-hell-foundation',schemaVersion:1,
    versions:{world:1,save:1,rules,content:'opening-v1',assets:'none'},
    identity:{careerId,attemptId,playerId:player.current.playerId,schoolId:player.current.schoolId},
    position:{date,slotId:'early',schoolYearId,openingId,serviceYear:1,statisticsPeriodId:'opening:1'},
    numeric,random:{events:createRandom(seed).snapshot()},enrollments:[],events:[],extensions:teacherName?{[TEACHER_PROFILE_KEY]:makeTeacherProfile(teacherName.surname,teacherName.givenName)}:{},
  });
  return startThreeYearSchoolCareer(foundation,{taipeiDate,difficulty,subject,seed,integrated,legacyBalance});
}
