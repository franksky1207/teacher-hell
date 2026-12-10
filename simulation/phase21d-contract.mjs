import {createHash} from 'node:crypto';

export const ENGINE_BASE='2622027eec688ffc3e26bd20e4dcba0d8d18db64';
export const RUNNER_VERSION='phase21d-formal-v1';
export const DIFFICULTIES=['easy','normal','hard'];
export const STATES=['精神','熱忱','情緒','掌控'];
export const STRATEGIES=['never','critical','eager','balanced','lowest'];
export const stableWord=(...pieces)=>createHash('sha256').update(JSON.stringify(pieces)).digest().readUInt32BE(0);
export const manifest={
 version:1, engineBase:ENGINE_BASE, runnerVersion:RUNNER_VERSION,
 formula:'sha256(JSON.stringify(["teacher-hell/21-D/fixed-300/v1", seedIndex])).readUInt32BE(0)',
 seeds:Array.from({length:300},(_,i)=>({seedIndex:i+1,seed:stableWord('teacher-hell/21-D/fixed-300/v1',i+1)})),
};
export const manifestBytes=JSON.stringify(manifest,null,2)+'\n';
export const manifestSha=createHash('sha256').update(manifestBytes).digest('hex');
// Out-of-band policy RNG never consumes a production stream; choose before
// computing any actual R outcome. Choices remain identical for the same story,
// visible date and attempt number, independent of difficulty and card policy.
export const choiceIndex=(seed,semesterAttempt,date,storyId,count)=>stableWord('choice-v1',seed,semesterAttempt,date,storyId)%count;
export const MAX_RETRY_PER_SEMESTER=1;
export function chooseCard(strategy,{useOptions,states},dailySpends,totalSpends){
 const candidates=STATES.filter(k=>useOptions.includes(k));
 if(!candidates.length||strategy==='never')return null;
 if(strategy==='critical'){
  if(dailySpends>0)return null;
  return candidates.filter(k=>states[k]<5).sort((a,b)=>states[a]-states[b])[0]??null;
 }
 if(strategy==='eager')return candidates[0];
 if(strategy==='lowest')return candidates.sort((a,b)=>states[a]-states[b])[0];
 if(strategy==='balanced')return candidates.sort((a,b)=>(totalSpends[a]??0)-(totalSpends[b]??0))[0];
 throw new RangeError('unknown strategy');
}
