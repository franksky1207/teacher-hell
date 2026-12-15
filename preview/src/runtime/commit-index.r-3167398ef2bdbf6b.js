// Adapter-owned accelerant. The immutable ledger is still authoritative;
// only native transaction completion advances the resident index.
const indexes=new WeakMap(),origins=new WeakMap();
const ledger=w=>w.extensions['teacher-hell/world'].commits;
const key=(attempt,id)=>JSON.stringify([attempt,id]);
export function bindDraftIndex(draft,opening){origins.set(draft,opening);}
function index(world){
 let view=indexes.get(world);
 if(view)return view;
 const rows=ledger(world),byKey=new Map();
 for(let i=0;i<rows.length;i++)byKey.set(key(rows[i].attemptId,rows[i].id),{i,value:rows[i]});
 view={byKey,length:rows.length};
 indexes.set(world,view);return view;
}
export const primeCommitIndex=world=>{if(Object.isFrozen(world))index(world);};
export function findIndexedCommit(world,id,attempt){
 const source=origins.get(world)??world;
 // Only persistent inputs are indexed. Unknown mutable drafts and strict
 // standalone paths retain their authoritative, direct array lookup.
 if(!Object.isFrozen(source))return ledger(world).find(c=>c.id===id&&c.attemptId===attempt);
 const v=index(source),entry=v.byKey.get(key(attempt,id));
 return entry&&entry.i<v.length?entry.value:undefined;
}
export function promoteCommittedIndex(prior,next){
 const old=indexes.get(prior);
 if(!old||!Object.isFrozen(next))return;
 const rows=ledger(next),last=rows.at(-1);
 if(rows.length!==old.length+1||rows.at(-2)!==ledger(prior).at(-1)||!last)return;
 const k=key(last.attemptId,last.id);
 // Different successor of an older view cannot mutate a map that has
 // already advanced along another branch.
 if(old.byKey.size!==old.length||old.byKey.has(k))return;
 old.byKey.set(k,{i:old.length,value:last});
 indexes.set(next,{byKey:old.byKey,length:rows.length});
}
