import {PROGRAMMES} from '../../src/academics/programme-templates.js';
import {FICTIONAL_UNIVERSITIES} from '../../src/academics/fictional-programmes.js';
import {CATALOGUE_DATA} from '../../src/academics/fictional-programme-data.js';
import {EIGHT_CAMPUS_POLICY,eightCampuses,campusCompetition,eightCompetitionRules,COMPETITION_LEVELS} from '../../src/academics/campus-competition.js';
import {namedCampusProgramme,competitionProgramme,distributionTemplateFor} from '../../src/academics/campus-admissions.js';
import {subjectAdmissionRules} from '../../src/academics/subject-admission-rules.js';
const schools=eightCampuses();
if(process.argv.includes('--schools')){
 console.log('| ID | 大學 | 所有別 | 學制類型 | 原分類 | 八級 | 定位依據 |\n|---|---|---|---|---|---|---|');
 for(const s of schools)console.log(`| ${s.id} | ${s.name} | ${s.ownership} | ${s.schoolType} | ${s.historicalType} | ${s.level} | ${s.reason} |`);
}else{
 const counts=(rows,key)=>Object.fromEntries(COMPETITION_LEVELS.map(x=>[x,rows.filter(row=>row[key]===x).length]));
 const prefix=['醫學系','牙醫學系','中醫學系','獸醫學系'];
 const of=d=>Object.entries(CATALOGUE_DATA.departmentGroups).filter(([,rows])=>rows.includes(d)).map(([key])=>key);
 const originalRules={},competitionRules={};
 const rows=FICTIONAL_UNIVERSITIES.flatMap(s=>s.departments.map(d=>{
  const id=s.id+'/'+d.id,c=campusCompetition(id),p=namedCampusProgramme(id),x=competitionProgramme(p,EIGHT_CAMPUS_POLICY);
  const legacy=p?subjectAdmissionRules(p):null,modern=x?subjectAdmissionRules(x):null;
  const ruleRef=p?p.templateId+':'+c.level:null,discipline=of(d.name);
  if(p){
   originalRules[p.templateId]={subjects:legacy.subjects,weights:legacy.weights,
    distribution:distributionTemplateFor(id)??null,capacityByRoute:p.capacityByRoute,
    minimums:{screen:legacy.screenFloor,review:legacy.meritFloor,starsSecond:legacy.starsSecondFloor,interview:p.interviewThreshold+8},
    requirements:[...(p.group===8?['已公布英聽 A／B；第八學群原面試與資格']:[]),
     ...(p.group>=4&&p.group<=7?['原學群技能門檻 '+p.skillThreshold]:[]),
     ...(distributionTemplateFor(id)?.requiresPractical?['原分科不開放，保留正式術科資格']:[])]};
   competitionRules[ruleRef]={screen:modern.screenFloor,meanExtra:modern.primaryMeanBonus,review:modern.meritFloor,
    starsSecond:modern.starsSecondFloor,screenFactor:modern.screenFactor,special:Math.max(modern.meritFloor,p.interviewThreshold)+8,
    distribution:eightCompetitionRules(c.level).distributionFloor};
  }
  const hints={humanities:[1],social:[1],education:[1],science:[2],engineering:[2],agriculture:[2],maritime:[2],
   business:[3],arts:[4,5,6],sports:[7],medical:[8],hospitality:[0]};
  return {programmeId:id,universityId:s.id,university:s.name,departmentId:d.id,department:d.name,universityLevel:c.school.level,
   departmentLevel:c.level,levelReason:c.reason,group:p?.group??null,catalogueGroups:p?[p.group]:[...new Set(discipline.flatMap(x=>hints[x]??[]))],
   field:p?.field??null,catalogueDiscipline:discipline,selectable:!!p,templateId:p?.templateId??null,ruleRef,
   ...(p?{}:{closedReason:prefix.includes(d.name)?'原政策未有合法臨床資格，不開放':'原政策沒有合法模板，不開放；分類無法代替採科和資格'})};

 }));
 for(const p of PROGRAMMES)if(!originalRules[p.id]){
  const old=subjectAdmissionRules(p);
  originalRules[p.id]={subjects:old.subjects,weights:old.weights,distribution:distributionTemplateFor(p.id)??null,
   minimums:{screen:old.screenFloor,review:old.meritFloor,starsSecond:old.starsSecondFloor,interview:p.interviewThreshold+8},
   requirements:['保留原規則；此版本無相容具名招生配置，不新增名額或資格']};
 }
 console.log('{"policy":'+JSON.stringify(EIGHT_CAMPUS_POLICY)+',"schoolCounts":'+JSON.stringify(counts(schools,'level'))+
  ',"programmeCounts":'+JSON.stringify(counts(rows,'departmentLevel'))+',"originalRules":'+JSON.stringify(originalRules)+',"competitionRules":'+JSON.stringify(competitionRules)+',"programmes":[');
 console.log(rows.map(r=>JSON.stringify(r)).join(',\n'));
 console.log(']}');
}
