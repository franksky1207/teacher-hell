import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {mkdtempSync,mkdirSync,symlinkSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
export const baseline='d726f1f6c6ea4c1307fba2251c7fbd001992e3ea';
export const sha=x=>createHash('sha256').update(x).digest('hex');
export const retryCap=100;
export const levels=['easy','normal','hard'];
export const seedFor=i=>createHash('sha256').update(JSON.stringify(['21d-paired-100-v1','pair',i])).digest().readUInt32BE(0);
const a=x=>Object.freeze(x);
export const baseParams=a({opening:a([100,100,100,100]),floor:a([40,40,40,40]),negativeCenter:60,negativeDenominator:200,positiveCenter:60,positiveDenominator:400,cardHeal:5,cardThreshold:10,eventWeights:a([10,15,25,30,15,5])});
export function validate(p){
 assert.deepEqual(Object.keys(p),Object.keys(baseParams));
 for(const k of ['opening','floor']){
  assert.equal(p[k].length,4);assert.ok(p[k].every(v=>Number.isFinite(v)&&v>=(k==='opening'?1:0)&&v<=100));
 }
 for(const k of ['negative','positive']){
  assert.ok(Number.isFinite(p[k+'Center']));
  assert.ok(Number.isFinite(p[k+'Denominator'])&&p[k+'Denominator']>0);
 }
 assert.ok(p.cardHeal>=0&&p.cardHeal<=100&&p.cardThreshold>=0&&p.cardThreshold<=100);
 assert.equal(p.eventWeights.length,6);assert.ok(p.eventWeights.every(v=>Number.isInteger(v)&&v>=0));assert.equal(p.eventWeights.reduce((a,b)=>a+b),100);
}
const name='phase21d-three-year-numeric-exploratory.mjs';
function one(s,x,y){assert.equal(s.split(x).length,2,x);return s.replace(x,y);}
export function build(root,work){
 const read=n=>execFileSync('git',['show',baseline+':simulation/'+n],{cwd:root,encoding:'utf8'});
 const source=read(name);
 const drift=execFileSync('git',['diff','--name-only',baseline,'--','src','content','data','package.json'],{cwd:root,encoding:'utf8'});
 assert.equal(drift,'','Baseline runtime or story files drifted; use an unchanged checkout');
 let model=one(source,'paired=false,strategy=rescueStrategy,probe,trace','paired=false,strategy=rescueStrategy,probe,trace,experiment');
 model=one(model,' const states=new Float64Array(4).fill(100);',` const states=Float64Array.from(experiment.opening);
 const semester=()=>{
  if(states.some(x=>x===0))return false;
  let change=false;
  for(let i=0;i<4;i++)if(states[i]<experiment.floor[i]){states[i]=experiment.floor[i];change=true;}
  return change;
 };
 const tunedTarget=(rng)=>{
  let n=rng.integer(1,100);
  return experiment.eventWeights.findIndex(w=>(n-=w)<=0);
 };
 const factorFor=(raw,avg)=>raw<0
  ?1+(experiment.negativeCenter-avg)/experiment.negativeDenominator
  :1+(avg-experiment.positiveCenter)/experiment.positiveDenominator;
 const chooseRescue=(inv,states,{dayLegal,strategy})=>{
  if(experiment.cardHeal===5&&experiment.cardThreshold===10)return numericChooseRescue(inv,states,{dayLegal,strategy});
  if(!dayLegal||strategy==='never'||inv.count===0||states.some(x=>x<=0))return null;
  let i=-1;
  for(let j=0;j<4;j++)if(states[j]<experiment.cardThreshold&&(i<0||states[j]<states[i]))i=j;
  if(i<0)return null;
  states[i]=Math.min(100,states[i]+experiment.cardHeal);inv.count--;inv.used++;return i;
 };`);
 assert.equal(model.split("numericTeacherPolicy(states,'semester')").length,3);
 model=model.replaceAll("numericTeacherPolicy(states,'semester')","semester()");
 model=one(model,'factor=raw<0?1+(60-avg)/200:1+(avg-60)/400','factor=factorFor(raw,avg)');
 model=one(model,'factor=v<0?1+(60-avg)/200:1+(avg-60)/400','factor=factorFor(v,avg)');
 model=one(model,'const target=drawTgTarget(daily),categories=','const target=tunedTarget(daily),categories=');
 model=one(model,'numericChooseRescue(cards,states,{dayLegal:cardDayLegal,strategy})','chooseRescue(cards,states,{dayLegal:cardDayLegal,strategy})');
 const h="if(d.holidayRecovery){if(numericTeacherPolicy(states,'holiday'))flags.holidayRecoveryDays++;}";
 assert.ok(source.includes(h)&&model.includes(h));
 assert.equal(source.split('holidayRecovery').length,model.split('holidayRecovery').length);
 const temp=mkdtempSync(join(work,'model-'));
 mkdirSync(join(temp,'simulation'));symlinkSync(join(root,'src'),join(temp,'src'),'dir');
 for(const dep of ['phase21d-numeric-teacher-policy.mjs','phase21d-numeric-rescue.mjs','phase21d-numeric-actor-direction.mjs'])
  writeFileSync(join(temp,'simulation',dep),read(dep));
 const modelSha=sha(model);
 model=one(model,"if(retryCount===2000){status='FAILED_RETRY_LIMIT_2000';return false;}","if(retryCount==="+retryCap+"){status='FAILED_RETRY_LIMIT_"+retryCap+"';return false;}");
 const path=join(temp,'simulation',name);writeFileSync(path,model);
 return {path,temp,originalSha:sha(source),modelSha,activeModelSha:sha(model),holidayPolicySha:sha(read('phase21d-numeric-teacher-policy.mjs'))};
}
