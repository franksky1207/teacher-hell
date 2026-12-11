import test from 'node:test';
import assert from 'node:assert/strict';
import { academicMark, MASTERY_PAPER, emptyAcademics, openTerm, assess } from '../src/academics/learning.js';
import { createRandom } from '../src/numeric/random.js';

test('21-E approved common-paper adjustment preserves sign, regular assessment and clamp',()=>{
 const u={next:()=>.5};
 const f=(mastery,difficulty,ord=false,policy=MASTERY_PAPER)=>academicMark({subjects:{數學:{mastery,state:65,participation:50,attendance:100}}},'數學',difficulty,u,ord,policy);
 for(const [mastery,d,old,n] of [[30,6,24,22.8],[80,6,74,75.8],[30,-6,36,37.2],[80,-6,86,84.2]]){
   assert.equal(f(mastery,d,false,null),old);
   assert.ok(Math.abs(f(mastery,d)-n)<.001);
 }
 assert.equal(f(40,8,true),f(40,8,true,null));
 assert.equal(f(1,8),0);assert.equal(f(99,-8),100);
});

test('21-E historical and new assessment replay use identical random draws and paper difficulty',()=>{
 const rng=createRandom(441);
 const initial=emptyAcademics();
 const rows=[{id:'e1',personId:'s1',classId:'home'}];
 openTerm(initial,{termId:'2026:autumn',year:2026,grade:1,roster:rows,classes:[{id:'home',size:1}],offered:null},rng);
 const input={termId:'2026:autumn',round:1,activeIds:['s1']};
 const legacy=structuredClone(initial),regular=structuredClone(initial),modern=structuredClone(initial);
 const a=createRandom(812),b=createRandom(812),c=createRandom(812);
 const l=assess(legacy,input,a),m=assess(modern,{...input,paperPolicy:MASTERY_PAPER},b);
 assert.deepEqual(l.difficulty,m.difficulty);assert.deepEqual(a.snapshot(),b.snapshot());
 assert.notDeepEqual(l.marks,m.marks);
 assert.deepEqual(l,assess(regular,input,c));
});
