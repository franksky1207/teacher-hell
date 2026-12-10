import {TOWARD_TEACHER_CODES,formalNpcValue} from '../world/story-value-contract.js';
import {missingFormalStoryRelationshipCode} from '../world/formal-story-values.js';
import {directedKey} from '../world/relationships.js';

/** Read-only allowed directional fields. Only effective history can produce a sample. */
export const NOTEBOOK_RELATION_CODES=TOWARD_TEACHER_CODES;
export function projectDisclosedRelationships(world,people){
 const n=world.numeric.evolution.world,runtime=world.extensions['teacher-hell/world'],out=new Map();
 const operational=world.identity.playerId,byEdge=new Map([...people.keys()].map(id=>[directedKey(id,operational),id]));
 const tracked=new Map();
 for(const h of runtime.history){
  if(h.type!=='effect')continue;
  for(const x of h.data.observed??[]){
   if(!TOWARD_TEACHER_CODES.includes(x.code))continue;
   const id=x.target.kind==='formal-story-relationship'&&missingFormalStoryRelationshipCode(x.code)?x.target.id:
     x.target.kind==='relationship'&&!missingFormalStoryRelationshipCode(x.code)?byEdge.get(x.target.id):null;
   if(!['student','caregiver'].includes(people.get(id)?.kind))continue;
   const key=JSON.stringify([id,x.code]),updates=tracked.get(key)??[];
   updates.push({date:h.at.date,order:h.order,before:x.before,after:x.after});tracked.set(key,updates);
  }
 }
 const terms=runtime.history.filter(h=>h.type==='semester-review').map(h=>({date:h.at.date,order:h.order}));
 for(const p of people.values()){
  if(p.kind==='other')continue;
  const values={},history={};
  for(const code of TOWARD_TEACHER_CODES){
   let current=null;
   try{current=formalNpcValue(n,p.id,code,'toward-teacher');}catch{}
   const changes=tracked.get(JSON.stringify([p.id,code]))??[];
   // Opening values are exact when a change records its true before value, or
   // the authoritative field has never been modified on the retained timeline.
   const initial=changes[0]?.before??current;
   const cutoff=p.ended??world.position.date;
   const at=(date,order=Infinity)=>changes.findLast(x=>x.date<=date&&x.order<=order)?.after??initial;
   const points=[...(p.joined?[{date:p.joined,value:initial,label:'加入名冊'}]:[]),
    ...terms.filter(({date})=>(!p.joined||p.joined<=date)&&date<=cutoff).map(({date,order})=>({date,value:at(date,order),label:'學期末'})),
    ...(p.ended?[{date:p.ended,value:at(p.ended),label:p.status==='已結屆'?'結屆':'離班'}]:[])];
   values[code]={current:p.ended?at(p.ended):current,initial};
   history[code]=points;
  }
  out.set(p.id,{values,history});
 }
 return out;
}
