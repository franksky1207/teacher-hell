/** Node research preload. Patch only exact, asserted expressions in memory;
 * the imported formal source and every checked-in runtime file stay intact. */
import {registerHooks} from 'node:module';
import {stableWord} from '../phase21d-contract.mjs';
import {createRandom} from '../../src/numeric/random.js';
const options=new Set((process.env.PHASE21E??'').split('+'));
const labels=['initial','forgetting','exam-noise','paper','grade-thresholds','gsat-noise','peer-continuity'];
for(const k of options)if(!['','base',...labels].includes(k))throw new Error('Unknown 21-E variant: '+k);
const thresholds=[0,10,20,30,35,40,45,50,55,60,65,70,75,80,85,90];
const peerState=globalThis.__phase21ePeerState=new WeakMap();
globalThis.__phase21eHelpers=Object.freeze({
  triangle(width,...key){const r=createRandom(stableWord('phase21e-noise-v1',globalThis.__phase21eSeed,...key));return (r.next()+r.next()-1)*width;},
  gradePoints(v){return thresholds.findLastIndex(x=>v>=x);},
  carry(s,rows){
    const map=peerState.get(s)??new Map();peerState.set(s,map);
    const cursors=new Map();
    for(const row of rows){
      const index=cursors.get(row.classId)??0;cursors.set(row.classId,index+1);
      row.id='rank:continuous:'+row.classId+':'+index;
      if(!map.has(row.id))map.set(row.id,row.learner);
      row.learner=map.get(row.id);
    }
  }
});
const edit=(source,old,next)=>{if(source.split(old).length!==2)throw new Error('Academic anchor changed: '+old);return source.replace(old,next);};
const selected=k=>options.has(k);
registerHooks({load(url,context,next){
 const result=next(url,context);
 if(!url.endsWith('/src/academics/learning.js')&&!url.endsWith('/src/academics/admissions.js'))return result;
 let s=String(result.source);
 if(url.endsWith('/learning.js')){
  if(selected('initial'))s=edit(s,'(rng.uniform(35,85)+rng.uniform(35,85)+rng.uniform(35,85))/3','((a,b)=>(rng.uniform(35,85),(a+b)/2))(rng.uniform(25,95),rng.uniform(25,95))');
  if(selected('forgetting'))s=edit(s,'(100-subject.mastery)*.045*(subject.state/100)*(subject.participation/100)*(subject.attendance/100)','(.08*(100-subject.mastery)*(subject.state/100)*(subject.participation/100)-.03*subject.mastery*(1-(subject.state/100)*(subject.participation/100)))');
  if(selected('paper'))s=edit(s,'s.mastery-(paperPolicy===MASTERY_PAPER?difficulty*(1.5-s.mastery/100):difficulty)','s.mastery-difficulty*(1.5-s.mastery/100)');
  if(selected('exam-noise')){
   s=edit(s,'ordinary=false,paperPolicy=null){','ordinary=false,paperPolicy=null,common=0){');
   s=edit(s,'jitter(rng,ordinary?2:6));return','jitter(rng,ordinary?2:10)+common);return');
   s=edit(s,'difficulty[c.subject],rng,input.round===0,input.paperPolicy)','difficulty[c.subject],rng,input.round===0,input.paperPolicy,input.round===0?0:globalThis.__phase21eHelpers.triangle(5,"exam",t.termId,input.round,row.id))');
  }
  if(selected('peer-continuity'))s=edit(s,' state.terms[termId]={',' globalThis.__phase21eHelpers.carry(state,light);\n state.terms[termId]={');
 }else{
  if(selected('grade-thresholds'))s=edit(s,'Math.round(v*15/100)','globalThis.__phase21eHelpers.gradePoints(v)');
  if(selected('gsat-noise'))s=edit(s,'mastery*.65+p.preparation*.2+readiness(l)*.15+rng.uniform(-5,5)','mastery*.65+p.preparation*.2+readiness(l)*.15+(rng.uniform(-5,5),globalThis.__phase21eHelpers.triangle(8,"gsat-student",p.personId))+globalThis.__phase21eHelpers.triangle(10,"gsat-subject",p.personId,subject)');
 }
 return {...result,source:s};
}});
