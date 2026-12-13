import test from 'node:test';
import assert from 'node:assert/strict';
import {beginDraft,finishDraft,runCompilerWithDraftClones} from './cow.js';
import {applyDelta,deltaBetween} from './delta.js';
import {bindDraftIndex,findIndexedCommit,promoteCommittedIndex} from './commit-index.js';
const deep=o=>{if(o&&typeof o==='object'){for(const v of Object.values(o))deep(v);Object.freeze(o);}return o;};
test('copy only modified paths; untouched sheet remains reference-equal',()=>{
 const base=deep({students:[{grade:51},{grade:87}],sheet:{a:[1,2]}});
 const d=beginDraft(base);assert.equal(d.sheet.a[0],1);d.students[0].grade=52;
 const next=finishDraft(d);
 assert.notEqual(base.students,next.students);
 assert.equal(base.students[1],next.students[1]);assert.equal(base.sheet,next.sheet);
 assert.equal(base.students[0].grade,51);assert.equal(next.students[0].grade,52);
});
test('a structured clone inside the formal compiler is detached, and its native function is restored',()=>{
 const d=beginDraft(deep({student:{score:50}})),before=globalThis.structuredClone;
 const snap=runCompilerWithDraftClones(()=>structuredClone({value:d.student}));
 snap.value.score=0;assert.equal(d.student.score,50);assert.equal(globalThis.structuredClone,before);
});
test('journal append touches only the new ledger row and preserves V3 serialization order',()=>{
 const old=deep({extensions:{'teacher-hell/world':{history:[{r:1}],commits:[{r:1}]}},student:{a:4,b:2}});
 const d=beginDraft(old);
 d.extensions['teacher-hell/world'].history.push({r:2});
 d.extensions['teacher-hell/world'].commits.push({r:2});
 delete d.student.a;d.student.c=8;
 const next=finishDraft(d),delta=deltaBetween(old,next,{ledger:true});
 assert.deepEqual(delta.edits.filter(x=>x[0]==='append').map(x=>x[2].length),[1,1]);
 assert.equal(JSON.stringify(applyDelta(structuredClone(old),structuredClone(delta.edits))),JSON.stringify(next));
});
test('a journal patch cannot append at the wrong committed prefix',()=>{
 assert.throws(()=>applyDelta({rows:[1]},[['append',['rows'],[2],0]]),/prefix/);
});
test('late receipt indexing cannot leak into earlier revisions or a detached branch',()=>{
 const a=deep({attemptId:'a',id:'a'}),b=deep({attemptId:'a',id:'b'}),c=deep({attemptId:'a',id:'c'});
 const make=commits=>deep({extensions:{'teacher-hell/world':{commits}}});
 const w1=make([a]),w2=make([a,b]),side=make([a,c]);
 const d=beginDraft(w1);bindDraftIndex(d,w1);
 assert.equal(findIndexedCommit(d,'a','a'),a);
 promoteCommittedIndex(w1,w2);promoteCommittedIndex(w1,side);
 assert.equal(findIndexedCommit(w1,'b','a'),undefined);
 assert.equal(findIndexedCommit(w2,'b','a'),b);
 assert.equal(findIndexedCommit(side,'b','a'),undefined);
 assert.equal(findIndexedCommit(side,'c','a'),c);
});
