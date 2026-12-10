// Build an isolated, pinned model. No repository sources are modified.
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {mkdtempSync,mkdirSync,symlinkSync,readdirSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
export const baseline='d726f1f6c6ea4c1307fba2251c7fbd001992e3ea';
export const sha=x=>createHash('sha256').update(x).digest('hex');
export const levels=['easy','normal','hard'];
export const seedFor=i=>createHash('sha256').update(JSON.stringify(['21d-paired-100-v1','pair',i])).digest().readUInt32BE(0);
export const baseParams=Object.freeze({mentalFloor:40,mentalHoliday:1,openingMental:100});
const name='phase21d-three-year-numeric-exploratory.mjs';
function one(s,x,y){assert.equal(s.split(x).length,2,x);return s.replace(x,y);}
export function build(root,work){
 const source=execFileSync('git',['show',baseline+':simulation/'+name],{cwd:root,encoding:'utf8'});
 let model=one(source,'paired=false,strategy=rescueStrategy,probe,trace','paired=false,strategy=rescueStrategy,probe,trace,experiment={mentalFloor:40,mentalHoliday:1,openingMental:100}');
 model=one(model,' const states=new Float64Array(4).fill(100);',` const states=new Float64Array(4).fill(100);
 states[0]=experiment.openingMental;
 const recover=(kind)=>{
  if(states.some(x=>x===0)) return false;
  const prior=states[0];
  const before=states.slice();
  numericTeacherPolicy(states,kind);
  states[0]=kind==='semester'?Math.max(prior,experiment.mentalFloor):clamp(prior+experiment.mentalHoliday);
  return states.some((value,i)=>value!==before[i]);
 };`);
 const floor="numericTeacherPolicy(states,'semester')";
 assert.equal(model.split(floor).length,3);
 model=model.replaceAll(floor,"recover('semester')");
 model=one(model,"numericTeacherPolicy(states,'holiday')","recover('holiday')");
 const temp=mkdtempSync(join(work,'model-'));
 mkdirSync(join(temp,'simulation'));symlinkSync(join(root,'src'),join(temp,'src'),'dir');
 for(const ent of readdirSync(join(root,'simulation'),{withFileTypes:true})){
  if(ent.isFile()&&ent.name.endsWith('.mjs')&&ent.name!==name)symlinkSync(join(root,'simulation',ent.name),join(temp,'simulation',ent.name));
 }
 const path=join(temp,'simulation',name);writeFileSync(path,model);
 return {path,temp,originalSha:sha(source),modelSha:sha(model)};
}
