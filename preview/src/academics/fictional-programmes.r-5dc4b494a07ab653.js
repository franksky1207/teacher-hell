import {CATALOGUE_DATA} from "./fictional-programme-data.r-5dc4b494a07ab653.js";

export const FICTIONAL_PROGRAMME_POLICY='fictional-school-department-v1';
const {departmentGroups,universities,modelIdsUnchanged}=CATALOGUE_DATA;
const hash=text=>[...text].reduce((n,c)=>Math.imul(n^c.codePointAt(0),16777619)>>>0,2166136261);
const immutable=o=>Object.freeze(o);
const compare=(a,b)=>a<b?-1:a>b?1:0;
const idFor=name=>'D'+hash(name).toString(16).padStart(8,'0');
const names=Object.values(departmentGroups).flat();
if(new Set(names).size!==new Set(names.map(idFor)).size)throw Error('fictional department ID collision');
const exactClinical=new Set(['醫學系','牙醫學系','中醫學系','獸醫學系']);
const sports=new Set(departmentGroups.sports);
const arts=new Set(departmentGroups.arts);
const isRestricted=name=>exactClinical.has(name)||sports.has(name)||arts.has(name);
const groupsFor=g=>new Set(g.flatMap(key=>departmentGroups[key]));
const sections={
 1:['humanities','social','education'],2:['science','engineering','agriculture','maritime'],3:['business'],
 8:['medical'],
};
const specific={
 4:new Set(['傳播學系','廣播電視學系','新聞學系','廣告學系','圖文傳播藝術學系']),
 5:new Set(['美術學系','書畫藝術學系','雕塑學系','工藝設計學系']),
 6:new Set(['音樂學系']),
};
// 4–7 maintain their independent qualification subjects. General/tech paths
// may not offer these or the explicitly restricted clinical titles.
export function fictionalProgrammeCompatible(modelId,universityId,departmentId){
 const u=universities.find(s=>s.id===universityId);
 const name=u?.departments.find(name=>idFor(name)===departmentId);
 if(!u||!name)return false;
 const tech=u.tier.startsWith('tech');
 const t=/^technical-([0-5])$/.exec(modelId);
 if(t)return tech&&!isRestricted(name)&&groupsFor(Number(t[1])%2?['business','hospitality','humanities']:['engineering','science','agriculture','maritime']).has(name);
 const general=/^group([1-8])-tier[0-2]$/.exec(modelId);
 if(!general||tech)return false;
 const group=Number(general[1]);
 if(group<=3)return !isRestricted(name)&&groupsFor(sections[group]).has(name);
 if(group===5&&modelId.endsWith('tier0'))return ['新媒體藝術學系','圖文傳播藝術學系','動畫學系'].includes(name);
 if(group===6&&modelId.endsWith('tier0'))return ['文化事業發展系','廣播電視學系','傳播學系'].includes(name);
 if(specific[group])return specific[group].has(name);
 if(group===7&&modelId.endsWith('tier2'))return sports.has(name)&&!arts.has(name);
 if(group===7)return ['營養學系','物理治療學系','科學教育與應用學系','教育學系'].includes(name);
 // The existing group-8 aptitude path only verifies its actual listening and
 // screening criteria, not separately licensed clinical/specialty criteria.
 return !isRestricted(name)&&groupsFor(sections[8]).has(name);
}
export const FICTIONAL_UNIVERSITIES=immutable(universities.map(u=>immutable({id:u.id,name:u.name,tier:u.tier,
 departments:immutable(u.departments.map(name=>immutable({id:idFor(name),name})))})));
const schoolById=new Map(FICTIONAL_UNIVERSITIES.map(s=>[s.id,s]));
export function fictionalProgrammeLabel(binding){
 const school=schoolById.get(binding?.universityId);
 const dept=school?.departments.find(d=>d.id===binding.departmentId);
 return dept?school.name+'・'+dept.name:null;
}
const compatibleOptions=new Map(modelIdsUnchanged.map(model=>[model,new Map(FICTIONAL_UNIVERSITIES.map(s=>[s.id,s.departments.filter(d=>fictionalProgrammeCompatible(model,s.id,d.id))]))]));
const last=new Map();
function bindGroup(result,used,seed,modelIds){
 const order=(model,value)=>hash(JSON.stringify([FICTIONAL_PROGRAMME_POLICY,seed,model,value]));
 const taken=new Set(Object.values(result).map(x=>x.universityId+' '+x.departmentId));
 const schools=FICTIONAL_UNIVERSITIES.filter(s=>!used.has(s.id)&&modelIds.every(m=>compatibleOptions.get(m).get(s.id).length));
 schools.sort((a,b)=>order(modelIds[0],a.id)-order(modelIds[0],b.id)||compare(a.id,b.id));
 function assign(s,index,selected){
  if(index===modelIds.length)return selected;
  const id=modelIds[index], options=[...compatibleOptions.get(id).get(s.id)]
   .sort((a,b)=>order(id,a.id)-order(id,b.id)||compare(a.id,b.id));
  for(const d of options)if(!taken.has(s.id+' '+d.id)&&!selected.includes(d.id)){
   const next=assign(s,index+1,[...selected,d.id]);if(next)return next;
  }
  return null;
 }
 for(const s of schools){
  const selected=assign(s,0,[]);if(!selected)continue;
  used.add(s.id);
  for(const [i,modelId] of modelIds.entries())result[modelId]=immutable({universityId:s.id,departmentId:selected[i]});
  return;
 }
 throw new Error('no compatible fictional university for '+modelIds.join(', '));

}
export function fictionalProgrammeBindings(seed){
 if(typeof seed!=='string'||!seed.length)throw new TypeError('official fictional programme seed required');
 if(last.has(seed))return last.get(seed);
 const result={};
 for(const groups of [[6],[7],[5],[4],[8],[1,2,3]]){
  const used=new Set();
  for(const tier of [2,1,0])bindGroup(result,used,seed,groups.map(g=>'group'+g+'-tier'+tier));
 }
 for(let i=0,used=new Set();i<6;i+=2)bindGroup(result,used,seed,['technical-'+i,'technical-'+(i+1)]);
 if(modelIdsUnchanged.some(id=>!result[id]))throw Error('missing formal admission model binding');
 if(last.size>=32)last.delete(last.keys().next().value);
 last.set(seed,immutable(result));return result;
}

export function fictionalChoiceBindings(entrance,modelIds){
 if(entrance?.fictionalProgrammePolicy!==FICTIONAL_PROGRAMME_POLICY)return {};
 const catalogue=fictionalProgrammeBindings(entrance.flowSeed);
 return {programmeBindings:Object.fromEntries(modelIds.map(id=>{
  if(Object.hasOwn(catalogue,id))return [id,catalogue[id]];
  // Named-campus choices have already passed the policy scorer. Parse only
  // known stable pairs, without importing the policy into the name catalogue.
  const [universityId,departmentId,...rest]=id.split('/');
  if(!rest.length&&fictionalProgrammeLabel({universityId,departmentId}))return [id,{universityId,departmentId}];
  throw new RangeError('unknown admission programme: '+id);
 }))};
}
