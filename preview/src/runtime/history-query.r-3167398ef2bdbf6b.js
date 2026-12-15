/** Derived indexes for the native V4 compiler, never a save or a validation authority.
 * A private draft sees its exact committed prefix and a live-equivalent suffix.
 * Store publication advances the index only after native CAS success. */
import {hasAppendOnlyPrefix,preservesReferenceKeys,draftReferenceChanges} from "./tracked-cow.r-3167398ef2bdbf6b.js";
const runtime=w=>w.extensions['teacher-hell/world'];
const durable=new WeakMap(),drafts=new WeakMap(),pending=new WeakMap();
const bind=w=>JSON.stringify([w.identity.careerId,w.identity.attemptId,w.versions.rules,runtime(w).plan.calendarVersion]);
const push=(map,k,row)=>{let values=map.get(k);if(!values)map.set(k,values=[]);values.push(row);};
const fields=()=>({type:new Map(),date:new Map(),cursor:new Map(),event:new Map()});
function add(i,row){
 push(i.type,row.type,row);
 if(row.at?.date)push(i.date,row.at.date,row);
 if(Number.isInteger(row.cursor))push(i.cursor,row.cursor,row);
 if(row.eventId!==null&&row.eventId!==undefined)push(i.event,row.eventId,row);
}
const referenceKeys=Object.freeze({events:['id'],facts:['id'],stages:['id'],effects:['id'],
 claims:['id','versionId'],knowledge:['actorId','claimId','versionId']});
const exposureFact='tg-substantive-interaction';
// Positions only: all semantic checks still use the actual draft fact,
// current actor and event, and formal draw; never copy prior fact values.
const exposurePositions=rows=>{
 const found=new Set();
 rows.forEach((row,i)=>{if(row.data?.type===exposureFact)found.add(i);});
 return found;
};
const refs=(w,kind)=>kind==='events'?w.events:runtime(w)[kind];
const refKey=(fields,read)=>fields.length===1?read(fields[0],0):JSON.stringify(fields.map(read));
function addReferences(table,rows,fields,start){
 for(let i=start;i<rows.length;i++){
  const row=rows[i],k=refKey(fields,key=>row[key]);if(!table.has(k))table.set(k,i);
 }
}
const unresolved=e=>!!e?.choice&&e.choice.confirmedOptionId===null;
function openChoices(rows){const set=new Set();rows.forEach((e,i)=>{if(unresolved(e))set.add(i);});return set;}
function indexReferences(w){
 const indices=new Map();
 for(const [kind,fields] of Object.entries(referenceKeys)){
  const rows=refs(w,kind),table=new Map();addReferences(table,rows,fields,0);indices.set(kind,{rows,table,choices:kind==='events'?openChoices(rows):null,exposure:kind==='facts'?exposurePositions(rows):null});
 }
 return indices;
}
function advanceReferences(indices,world,stable,choiceChanges,factChanges){
 for(const [kind,old] of indices){
  const rows=refs(world,kind);
  if(rows===old.rows)continue;
  const append=stable.has(kind),table=append?old.table:new Map();
  addReferences(table,rows,referenceKeys[kind],append?old.rows.length:0);
  let choices=null;
  if(kind==='events'){
   choices=choiceChanges?old.choices:openChoices(rows);
   if(choiceChanges)for(const i of choiceChanges)if(unresolved(rows[i]))choices.add(i);else choices.delete(i);
  }
  let exposure=null;
  if(kind==='facts'){
   exposure=factChanges?old.exposure:exposurePositions(rows);
   if(factChanges)for(const i of factChanges)if(rows[i]?.data?.type===exposureFact)exposure.add(i);else exposure.delete(i);
  }
  indices.set(kind,{rows,table,choices,exposure});
 }
}
/** Return a position in the actual draft, never a prior mutable object. A hit
 * still needs exact compatible key fields; unsupported edits use direct reads. */
export function indexedReference(w,kind,...keyValues){
 const fields=referenceKeys[kind];
 if(!fields||fields.length!==keyValues.length)throw new TypeError('Unexpected reference query');
 const draft=drafts.get(w),table=draft?.base.references.get(kind),rows=refs(w,kind);
 const matches=row=>fields.every((key,i)=>row[key]===keyValues[i]);
 if(!table||bind(w)!==draft.identity||!preservesReferenceKeys(rows,table.rows,fields))return rows.find(matches);
 const k=refKey(fields,(_,i)=>keyValues[i]),i=table.table.get(k);
 if(i!==undefined)return rows[i];
 for(let j=table.rows.length;j<rows.length;j++)if(matches(rows[j]))return rows[j];
 return undefined;
}
export function indexedExposureFacts(w){
 const f=drafts.get(w),source=f?.base.references.get('facts'),rows=refs(w,'facts');
 if(!source||bind(w)!==f.identity)return null;
 const changed=draftReferenceChanges(rows,source.rows);
 if(!changed)return null;
 const positions=new Set(source.exposure);
 for(const i of changed)if(rows[i]?.data?.type===exposureFact)positions.add(i);else positions.delete(i);
 return [...positions].sort((a,b)=>a-b).map(i=>rows[i]);
}
export function initializeCompilerHistory(w,{proposal=false}={}){
 if(!Object.isFrozen(w)||!Object.isFrozen(runtime(w).history))return;
 const history=runtime(w).history,lookup=fields();
 for(const row of history)add(lookup,row);
 const index={history,lookup,reducers:new Map(),references:indexReferences(w)};
 if(proposal)pending.set(w,{history,initialized:index});else durable.set(w,index);
}
export function withCompilerHistory(w,prior,work){
 const base=durable.get(prior);
 const f=base?.history===runtime(prior).history?{base,identity:bind(prior),offset:base.history.length,extra:fields(),reductions:new Map()}:null;
 if(f)drafts.set(w,f);
 try{
  const result=work();
  if(!f||result.result.duplicate||!sync(w,f))return result;
  const stable=new Set();
  for(const [kind,index] of base.references)
   if(preservesReferenceKeys(refs(w,kind),index.rows,referenceKeys[kind]))stable.add(kind);
  const choiceChanges=draftReferenceChanges(w.events,base.references.get('events').rows);
  const factChanges=draftReferenceChanges(refs(w,'facts'),base.references.get('facts').rows);
  return {...result,stageHistory:next=>{
   const r=runtime(next);
   if(bind(next)===f.identity&&r.history.length===f.offset&&Object.isFrozen(r.history))
    pending.set(next,{before:base,history:r.history,from:base.history.length,stable,choiceChanges,factChanges});
  }};
 }finally{drafts.delete(w);}
}
export function publishCompilerHistory(w){
 const entry=pending.get(w);
 pending.delete(w);
 if(!entry||entry.history!==runtime(w).history)return;
 if(entry.initialized){durable.set(w,entry.initialized);return;}
 // The serial session publishes the index only after durable success. The old
 // world no longer matches index.history and cannot use the advanced index.
 const index=entry.before;
 const owner=index.history;
 if(owner.length!==entry.from)return;
 for(let k=entry.from;k<entry.history.length;k++)add(index.lookup,entry.history[k]);
 for(const [spec,state] of index.reducers){
  try{for(let k=entry.from;k<entry.history.length;k++){const row=entry.history[k];if(spec.accept(row))spec.apply(state,row);}}
  catch{index.reducers.delete(spec);} // Cache only; the save is already durable.
 }
 advanceReferences(index.references,w,entry.stable,entry.choiceChanges,entry.factChanges);
 index.history=entry.history;
 durable.set(w,index);
}
function sync(w,f){
 const history=runtime(w).history;
 if(!hasAppendOnlyPrefix(history,f.base.history)||bind(w)!==f.identity||history.length<f.offset) return false;
 // Rebuild only the speculative suffix when length changed: an operation may
 // replace a row it just appended before calling another query.
 f.extra=fields();
 for(let k=f.base.history.length;k<history.length;k++)add(f.extra,history[k]);
 f.offset=history.length;
 return true;
}
const keys={type:r=>r.type,date:r=>r.at?.date,cursor:r=>r.cursor,event:r=>r.eventId};
function parts(w,kind,key){
 const f=drafts.get(w);
 return f&&sync(w,f)?[f.base.lookup[kind].get(key)??[],f.extra[kind].get(key)??[]]:null;
}
export function journalRows(w,key,kind='type'){
 const found=parts(w,kind,key);
 if(found)return found[0].concat(found[1]);
 return runtime(w).history.filter(h=>keys[kind](h)===key);
}
export function firstJournalRow(w,key,accept=()=>true,kind='type'){
 const found=parts(w,kind,key);
 return found?found[0].find(accept)??found[1].find(accept):
  runtime(w).history.find(h=>keys[kind](h)===key&&accept(h));
}
export function lastJournalRow(w,key,accept=()=>true,kind='type'){
 const found=parts(w,kind,key);
 return found?found[1].findLast(accept)??found[0].findLast(accept):
  runtime(w).history.findLast(h=>keys[kind](h)===key&&accept(h));
}


// Reducers share the same exact-prefix and durable-publication contract as
// indexes. Draft state is never mutated back into the committed accumulator.
export function compilerJournalProjection(w,spec){
 const f=drafts.get(w);
 if(!f||!sync(w,f))return null;
 if(!f.base.reducers.has(spec)){
  const state=spec.create();
  for(const row of f.base.history)if(spec.accept(row))spec.apply(state,row);
  f.base.reducers.set(spec,state);
 }
 const rows=runtime(w).history;
 let owned=f.reductions.get(spec);
 if(!owned||owned.rows.length>rows.length-f.base.history.length||
    !owned.rows.every((row,i)=>rows[f.base.history.length+i]===row)){
  owned={state:spec.fork(f.base.reducers.get(spec)),rows:[]};
  f.reductions.set(spec,owned);
 }
 for(let i=f.base.history.length+owned.rows.length;i<rows.length;i++){
  const row=rows[i];if(spec.accept(row))spec.apply(owned.state,row);owned.rows.push(row);
 }
 return owned.state;
}


// A reducer spec forks only the collection it actually edits. Objects inside
// the durable Map must be treated as read-only; copy a modified row first.
export function forkJournalMap(base){
 const added=new Map();
 return {get:k=>added.has(k)?added.get(k):base.get(k),has:k=>added.has(k)||base.has(k),
  set:(k,v)=>added.set(k,v),
  *values(){for(const [k,v] of base)yield added.has(k)?added.get(k):v;
   for(const [k,v] of added)if(!base.has(k))yield v;}};
}
export function forkJournalSet(base){
 const added=new Set();return {add:x=>added.add(x),has:x=>added.has(x)||base.has(x),
  *[Symbol.iterator](){yield* base;for(const x of added)if(!base.has(x))yield x;}};
}


/** Same order and predicate as scanning all events, but only positions whose
 * choice may be unresolved. Caller may add IDs from another formal reducer. */
export function pendingReferenceEvents(w,extras=[]){
 const draft=drafts.get(w),source=draft?.base.references.get('events');
 if(!source||bind(w)!==draft.identity||
    !preservesReferenceKeys(w.events,source.rows,referenceKeys.events))return null;
 const changed=draftReferenceChanges(w.events,source.rows);
 if(!changed)return null;
 const positions=new Set(source.choices);
 for(const i of changed)if(unresolved(w.events[i]))positions.add(i);else positions.delete(i);
 for(const id of extras){
  const i=source.table.get(id);
  if(i!==undefined)positions.add(i);
  else for(let j=source.rows.length;j<w.events.length;j++)if(w.events[j].id===id){positions.add(j);break;}
 }
 return [...positions].sort((a,b)=>a-b).map(i=>w.events[i]);
}
