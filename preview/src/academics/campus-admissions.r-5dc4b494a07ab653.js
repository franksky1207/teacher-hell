import {EIGHT_CAMPUS_POLICY,campusCompetition} from "./campus-competition.r-5dc4b494a07ab653.js";
/** A school and department identify an actual offering. These are game pools,
 * not an estimate or impersonation of Taiwan's national admissions market. */
import {PROGRAMMES} from "./programme-templates.r-5dc4b494a07ab653.js";
import {FICTIONAL_UNIVERSITIES,fictionalProgrammeCompatible} from "./fictional-programmes.r-5dc4b494a07ab653.js";
import {DISTRIBUTION_PROGRAMMES} from "./distribution-programmes.generated.r-5dc4b494a07ab653.js";
export const CAMPUS_ADMISSION_POLICY='named-campus-capacity-v1';
const campusTier={nationalTop:2,privateTop:2,national:1,private:0,techNational:1,techPrivate:0};
const degreeType=t=>t.startsWith('tech')?'technical':'university';
const isPracticalDepartment=new Set(['醫學系','牙醫學系','中醫學系','獸醫學系']);
const index=p=>p.kind==='technical'?Math.floor(Number(p.id.at(-1))/2):Number(p.id.at(-1));
const compile=(school,department)=>{
 if(isPracticalDepartment.has(department.name))return [];
 const tier=campusTier[school.tier],kind=degreeType(school.tier);
 const template=PROGRAMMES.find(p=>p.kind===kind&&index(p)===tier&&fictionalProgrammeCompatible(p.id,school.id,department.id));
 if(!template)return [];
 const protectedField=tier===2||template.group>=4;
 const ast=DISTRIBUTION_PROGRAMMES[template.id]?.route==='general-distribution';
 // Separate finite channel ledgers. The ordinary final pool uses the
 // maximum class roster size; it neither reuses occupied seats nor adds a
 // second blanket seat to each of the 1,024 named options.
 const capacityByRoute=Object.freeze(kind==='technical'?{technical:tier===1?18:30,final:44}:
  {special:protectedField?1:3,stars:[1,2,3,8].includes(template.group)?[10,6,2][tier]:0,
   application:[32,22,8][tier],distribution:ast?[18,12,5][tier]:0,final:!protectedField?44:0});
 return [Object.freeze({...template,id:school.id+'/'+department.id,templateId:template.id,university:school.id,
  binding:Object.freeze({universityId:school.id,departmentId:department.id}),label:school.name+'・'+department.name,tier,capacityByRoute,
  capacity:capacityByRoute[kind==='technical'?'technical':'application']})];
};
const campus=Object.freeze(FICTIONAL_UNIVERSITIES.flatMap(s=>s.departments.flatMap(d=>compile(s,d))));
const byId=new Map(campus.map(p=>[p.id,p]));
const byTemplate=new Map(PROGRAMMES.map(p=>[p.id,p]));
export const campusProgrammes=()=>campus;
export const programmeById=id=>byId.get(id)??byTemplate.get(id);
export const namedCampusProgramme=id=>byId.get(id);
export const distributionTemplateFor=id=>DISTRIBUTION_PROGRAMMES[programmeById(id)?.templateId??id];
export const campusSeats=route=>Object.fromEntries(campus.filter(p=>p.capacityByRoute[route]>0).map(p=>[p.id,p.capacityByRoute[route]]));
export function campusNominationProgrammes(){return campus.filter(p=>p.capacityByRoute.stars>0);}
export function campusOffersForIntent(intent,primary,secondary){
 return campus.filter(p=>intent==='technical'?p.kind==='technical':p.kind==='university'&&[primary,secondary].includes(p.group));
}

// Only the new entrance marker opts into the eight-level overlay. Immutable
// template/seat metadata above remains the historical replay contract.
export function competitionProgramme(programme,policy){
 if(!programme?.binding||policy!==EIGHT_CAMPUS_POLICY)return programme;
 const c=campusCompetition(programme.id);
 return {...programme,competitionLevel:c.level,competitionIndex:c.index,schoolCompetitionLevel:c.school.level};
}
export function programmeInCompetition(id,policy){return competitionProgramme(programmeById(id),policy);}
