#!/usr/bin/env node
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import {mkdtemp,readFile,rm,writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {pathToFileURL} from 'node:url';

const levels=['easy','normal','hard'];
const legalOutcomes=new Set(['complete','game-failure']);
const formalSemesterIds=['2026:autumn','2027:spring','2027:autumn','2028:spring','2028:autumn','2029:spring'];
const knownOutcomes=new Set([...legalOutcomes,'technical-failure','diagnostic-prefix']);
const isObject=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
const isNumeric=x=>typeof x==='number'&&Number.isFinite(x);
const isSeed=x=>Number.isInteger(x)&&x>=0&&x<=0xffffffff;
const byName=(a,b)=>a<b?-1:a>b?1:0;
const fields=['initialStates','finalStates','minimumStates','initialAbilities','finalAbilities','events','cards','metrics'];
const quantiles=[['p01',.01],['p05',.05],['p10',.1],['p25',.25],['p50',.5],['p75',.75],['p90',.9],['p95',.95],['p99',.99]];

export function describe(values){
  const sorted=values.filter(isNumeric).sort((a,b)=>a-b),n=sorted.length;
  if(!n)return null;
  const sum=sorted.reduce((acc,x)=>acc+x,0),mean=sum/n;
  return {n,sum,mean,sd:Math.sqrt(sorted.reduce((acc,x)=>acc+(x-mean)**2,0)/n),min:sorted[0],
    ...Object.fromEntries(quantiles.map(([key,p])=>{
      const x=(n-1)*p,i=Math.floor(x);
      return [key,sorted[i]+(sorted[Math.ceil(x)]-sorted[i])*(x-i)];
    })),max:sorted.at(-1)};
}

export function wilson(success,n){
  if(!n)return {success,n,rate:null,ci95:null};
  const p=success/n,z=1.959963984540054,z2=z*z;
  const mid=(p+z2/(2*n))/(1+z2/n);
  const half=z*Math.sqrt(p*(1-p)/n+z2/(4*n*n))/(1+z2/n);
  return {success,n,rate:p,ci95:[success===0?0:Math.max(0,mid-half),success===n?1:Math.min(1,mid+half)]};
}

function vectorAverage(obj){
  if(!isObject(obj))return null;
  const values=Object.values(obj);
  return values.length===6&&values.every(isNumeric)?values.reduce((a,b)=>a+b,0)/6:null;
}

function numericTree(records){
  const valid=records.filter(x=>isObject(x)||Array.isArray(x));
  if(!valid.length)return null;
  const grouped=new Map(),rows=[];
  for(const obj of valid)for(const [key,value] of Object.entries(obj)){
    if(!grouped.has(key))grouped.set(key,[]);
    grouped.get(key).push(value);
  }
  for(const [key,values] of [...grouped].sort(([a],[b])=>byName(a,b))){
    const scalar=describe(values);
    const nested=numericTree(values);
    if(scalar&&nested)rows.push([key,{scalar,nested}]);
    else if(scalar||nested)rows.push([key,scalar??nested]);
  }
  return Object.fromEntries(rows);
}

function objectDistribution(records,key){
  return numericTree(records.map(x=>x[key]));
}

function abilityDifference(record){
  if(!isObject(record.initialAbilities)||!isObject(record.finalAbilities))return null;
  return Object.fromEntries(Object.entries(record.finalAbilities).filter(([k,v])=>
    isNumeric(v)&&isNumeric(record.initialAbilities[k])).map(([k,v])=>[k,v-record.initialAbilities[k]]));
}

function distribution(values){
  const m=new Map();
  for(const value of values)m.set(value,(m.get(value)??0)+1);
  return Object.fromEntries([...m].sort(([a],[b])=>typeof a==='number'&&typeof b==='number'?a-b:byName(String(a),String(b))));
}

function canonical(value){
  if(Array.isArray(value))return value.map(canonical);
  if(!isObject(value))return value;
  return Object.fromEntries(Object.keys(value).sort(byName).map(k=>[k,canonical(value[k])]));
}
const telemetry=new Set(['elapsedMs','peakRssBytes','startedAt','finishedAt','workerId','pid','timestamp']);
const gameSignature=row=>JSON.stringify(canonical(Object.fromEntries(Object.entries(row).filter(([k])=>!telemetry.has(k)))));

async function readLines(dir,difficulty){
  const file=join(dir,difficulty+'.jsonl'),malformed=[],rows=[];
  let source;
  try{source=await readFile(file,'utf8');}
  catch(e){
    if(e.code!=='ENOENT')throw e;
    return {missingFile:true,malformed,rows};
  }
  source.split(/\r?\n/).forEach((line,i)=>{
    if(!line.trim())return;
    try{
      const row=JSON.parse(line);
      if(!isObject(row)||row.difficulty!==difficulty||!isSeed(row.seed)||!Number.isInteger(row.seedIndex)||
          row.seedIndex<0||!knownOutcomes.has(row.outcome)){
        throw Error('invalid difficulty, seed, index, or outcome');
      }
      if(legalOutcomes.has(row.outcome)&&(!Array.isArray(row.semesters)||
          !row.semesters.length||row.semesters.some(x=>!isObject(x)||!['string','number'].includes(typeof x.id)))){
        throw Error('legal outcome missing semester evidence');
      }
      rows.push({row,line:i+1});
    }catch(e){
      malformed.push({line:i+1,message:e.message});
    }
  });
  return {missingFile:false,malformed,rows};
}

function formalEvidenceProblem(row){
  if(!legalOutcomes.has(row.outcome))return null;
  const terms=[...new Set(row.semesters.map(s=>s.id))];
  if(terms.some((term,i)=>term!==formalSemesterIds[i]))return 'unrecognized-or-discontinuous-formal-semesters';
  if(row.outcome==='complete'&&(terms.length!==formalSemesterIds.length||row.terminal?.date!=='2029-06-29')){
    return 'complete-without-six-semesters-and-formal-terminal';
  }
  const lastByTerm=new Map(row.semesters.map(s=>[s.id,s]));
  if([...lastByTerm.values()].some((s,i)=>i<terms.length-1&&!finishedSemester(s))||
      (row.outcome==='complete'?!finishedSemester(row.semesters.at(-1)):!failedSemester(row.semesters.at(-1)))){
    return 'career-and-semester-outcomes-disagree';
  }
  if(row.retries!==row.semesters.length-terms.length||!isNumeric(row.elapsedMs)||row.elapsedMs<0||
      !isNumeric(row.peakRssBytes)||row.peakRssBytes<=0)return 'missing-or-inconsistent-retry-or-performance-evidence';
  if(row.cards?.initial!==20||row.cards?.final!==20||row.semesters.some(({cards:c})=>
    c?.initial!==20||c?.final!==20||c?.used!==0||c?.supplyDraws!==0||c?.awarded!==0||
    !Number.isInteger(c?.fiveTargets)||!Number.isInteger(c?.fiveCompleted)||c.fiveCompleted<0||
    c.fiveTargets<c.fiveCompleted||c.fullSkip!==c.fiveCompleted))return 'round-one-no-card-and-full-skip-invariant';
  return null;
}

function chooseRows(entries,lo,hi,manifest){
  const groups=new Map(),rejected=[],duplicates=[],conflicts=[],accepted=[],diagnostics=[];
  for(const x of entries){
    const {row,line}=x,{seedIndex,seed}=row;
    if(seedIndex<lo||seedIndex>hi){rejected.push({line,seedIndex,seed,reason:'index-outside-plan'});continue;}
    if(manifest&&manifest.entries.get(seedIndex)!==seed){rejected.push({line,seedIndex,seed,reason:'seed-does-not-match-manifest'});continue;}
    if(row.outcome==='diagnostic-prefix'){
      diagnostics.push({line,seedIndex,seed,elapsedMs:row.elapsedMs??null,peakRssBytes:row.peakRssBytes??null,
        lastSemester:row.semesters?.at(-1)?.id??null,steps:row.metrics?.steps??null});
      continue;
    }
    if(manifest?.pinned&&
        (row.runnerVersion!==manifest.runnerVersion||row.engineBase!==manifest.engineBase||row.manifestSha!==manifest.digest)){
      rejected.push({line,seedIndex,seed,reason:'model-version-or-manifest-mismatch'});continue;
    }
    if((row.round!==undefined&&row.round!==1)||(row.strategy!==undefined&&row.strategy!=='never')){
      rejected.push({line,seedIndex,seed,reason:'not-round-one-no-card-policy'});continue;
    }
    const problem=manifest?.pinned?formalEvidenceProblem(row):null;
    if(problem){rejected.push({line,seedIndex,seed,reason:problem});continue;}
    if(!groups.has(seedIndex))groups.set(seedIndex,[]);
    groups.get(seedIndex).push(x);
  }
  for(const [seedIndex,items] of groups){
    if(new Set(items.map(x=>x.row.seed)).size!==1){
      conflicts.push({seedIndex,lines:items.map(x=>x.line),reason:'multiple-seeds-for-index'});continue;
    }
    const completed=items.filter(x=>legalOutcomes.has(x.row.outcome));
    if(new Set(completed.map(x=>gameSignature(x.row))).size>1){
      conflicts.push({seedIndex,lines:items.map(x=>x.line),reason:'divergent-legal-reruns'});continue;
    }
    const picked=completed.at(-1)??items.at(-1);
    if(items.length>1)duplicates.push({seedIndex,kept:picked.line,
      reruns:items.filter(x=>x!==picked).map(x=>({line:x.line,outcome:x.row.outcome,error:x.row.error??null}))});
    accepted.push(picked.row);
  }
  return {accepted:accepted.sort((a,b)=>a.seedIndex-b.seedIndex),duplicates,conflicts,rejected,diagnostics};
}

async function readManifest(file,expected,defaultBase){
  const text=await readFile(file,'utf8'),parsed=JSON.parse(text);
  const rows=Array.isArray(parsed)?parsed:parsed.seeds;
  if(!Array.isArray(rows)||rows.length!==expected)throw Error('Seed manifest length must equal planned samples per difficulty');
  const hasIndex=rows.every(r=>isObject(r)&&Number.isInteger(r.seedIndex??r.index??r.id));
  const otherIndex=rows.some(r=>isObject(r)&&Number.isInteger(r.seedIndex??r.index??r.id));
  if(otherIndex!==hasIndex)throw Error('Seed manifest contains a mixture of indexed and unindexed entries');
  const rawBase=Array.isArray(parsed)?undefined:parsed.indexBase;
  const lo=hasIndex?Math.min(...rows.map(r=>r.seedIndex??r.index??r.id)):(rawBase??defaultBase);
  if(lo!==0&&lo!==1)throw Error('Seed index base must be 0 or 1');
  const entries=new Map(rows.map((r,i)=>[hasIndex?(r.seedIndex??r.index??r.id):i+lo,isObject(r)?r.seed:r]));
  if(entries.size!==expected||new Set(entries.values()).size!==expected)throw Error('Seed manifest indices and seeds must be unique');
  for(let i=lo;i<lo+expected;i++)if(!isSeed(entries.get(i)))throw Error('Invalid or missing seed in manifest at index '+i);
  return {entries,lo,digest:createHash('sha256').update(text).digest('hex'),
    pinned:typeof parsed.engineBase==='string'&&typeof parsed.runnerVersion==='string',
    engineBase:parsed.engineBase??null,runnerVersion:parsed.runnerVersion??null};
}

const attemptCompare=(a,b)=>isNumeric(a.attempt)&&isNumeric(b.attempt)?a.attempt-b.attempt:0;
const failedSemester=s=>['fail','failed','game-failure','failure'].includes(s.result);
const finishedSemester=s=>['complete','completed','success','pass'].includes(s.result);
const failureKinds=s=>[s.failureReason??s.zeroReason??s.failure].flat().filter(x=>typeof x==='string');
const cardCounters=['used','supplyDraws','awarded','fiveTargets','fiveCompleted','fullSkip'];
const cardTotals=attempts=>Object.fromEntries(cardCounters.map(k=>[k,
  describe(attempts.map(s=>s.cards?.[k]))?.sum??null]));
function cardRates(totals){
  const safeRate=(n,d)=>n===null||!d?null:n/d;
  return {fiveDayCompletion:safeRate(totals.fiveCompleted,totals.fiveTargets),
    fullSkipPerFiveCompleted:safeRate(totals.fullSkip,totals.fiveCompleted),
    awardPerDraw:safeRate(totals.awarded,totals.supplyDraws),
    rawRestorationPoints:isNumeric(totals.used)?totals.used*5:null};
}
function semesterStats(rows){
  const m=new Map();
  for(const row of rows)for(const s of row.semesters){
    const id=String(s.id);
    if(!m.has(id))m.set(id,new Map());
    const careers=m.get(id);
    if(!careers.has(row.seedIndex))careers.set(row.seedIndex,[]);
    careers.get(row.seedIndex).push(s);
  }
  return Object.fromEntries([...m].sort(([a],[b])=>byName(a,b)).map(([id,careers])=>{
    const sequences=[...careers.values()].map(a=>[...a].sort(attemptCompare));
    const attempts=sequences.flat(),first=sequences.map(a=>a[0]),last=sequences.map(a=>a.at(-1)),cards=cardTotals(attempts);
    return [id,{
      reached:careers.size,attempts:attempts.length,completedCareers:last.filter(finishedSemester).length,
      everFailedCareers:sequences.filter(a=>a.some(failedSemester)).length,
      failedAttempts:attempts.filter(failedSemester).length,finalFailedCareers:last.filter(failedSemester).length,
      failureKinds:distribution(attempts.flatMap(failureKinds)),cardTotals:cards,cardRates:cardRates(cards),
      attemptsByResult:distribution(attempts.map(x=>String(x.result??'unclassified'))),
      lastAttemptByResult:distribution(last.map(x=>String(x.result??'unclassified'))),
      retriesPerReachedCareer:describe(sequences.map(a=>a.length-1)),
      ...Object.fromEntries(fields.map(k=>[k,objectDistribution(attempts,k)])),
      firstAttempt:Object.fromEntries(fields.map(k=>[k,objectDistribution(first,k)])),
      lastAttempt:Object.fromEntries(fields.map(k=>[k,objectDistribution(last,k)])),
      initialAbilityMean:describe(attempts.map(x=>vectorAverage(x.initialAbilities))),
      finalAbilityMean:describe(attempts.map(x=>vectorAverage(x.finalAbilities))),
      abilityChanges:numericTree(attempts.map(abilityDifference)),
    }];
  }));
}

function anomalyRows(valid){
  const entries=[];
  for(const row of valid){
    const categories=new Set();
    if(row.outcome==='game-failure')categories.add('game-failure');
    if(row.retries>=2)categories.add('at-least-two-retries');
    for(const s of row.semesters){
      if(isObject(s.minimumStates)&&Object.values(s.minimumStates).some(x=>isNumeric(x)&&x<=5))categories.add('at-most-five-state');
      if(isObject(s.finalAbilities)&&Object.values(s.finalAbilities).some(x=>x===100))categories.add('ability-ceiling');
      if(failureKinds(s).length||failedSemester(s))categories.add('semester-failure');
      if(s.events?.shortDays>0)categories.add('candidate-shortage');
    }
    if(categories.size)entries.push({seedIndex:row.seedIndex,seed:row.seed,difficulty:row.difficulty,categories:[...categories],
      retries:row.retries??null,terminalDate:row.terminal?.date??null,finalStates:row.finalStates??null,finalAbilities:row.finalAbilities??null,
      semesters:row.semesters.filter(s=>failureKinds(s).length||failedSemester(s)).map(s=>({id:s.id,attempt:s.attempt,
        endDate:s.endDate??s.finishedAt??null,minimumStates:s.minimumStates??null,reason:s.failureReason??s.zeroReason??s.failure??null}))});
  }
  return entries;
}

function summarize(records,quality,expected){
  const valid=records.filter(x=>legalOutcomes.has(x.outcome));
  const winners=valid.filter(x=>x.outcome==='complete');
  const errors=records.filter(x=>x.outcome==='technical-failure');
  const retryKnown=valid.filter(x=>Number.isInteger(x.retries)&&x.retries>=0);
  const repeat=retryKnown.filter(x=>x.retries>0);
  const oneLife=winners.filter(x=>x.retries===0&&!x.semesters.some(failedSemester));
  const cards=cardTotals(valid.flatMap(r=>r.semesters));
  return {
    counts:{planned:expected,recorded:records.length,valid:valid.length,completed:winners.length,gameFailures:valid.length-winners.length,
      technicalFailures:errors.length,missing:expected-records.length,diagnosticPrefixes:quality.diagnostics.length,anyRetry:repeat.length,
      everSemesterFailure:valid.filter(x=>x.semesters.some(failedSemester)).length,
      retryUnknown:valid.length-retryKnown.length,withoutRetryCompleted:oneLife.length},
    completion:wilson(winners.length,valid.length),
    gameFailure:wilson(valid.length-winners.length,valid.length),
    completionWithoutRetry:wilson(oneLife.length,retryKnown.length),
    retries:describe(retryKnown.map(x=>x.retries)),
    retriesDistribution:distribution(retryKnown.map(x=>x.retries)),
    elapsedMs:describe(records.map(r=>r.elapsedMs)),peakRssBytes:describe(records.map(r=>r.peakRssBytes)),
    finalStates:objectDistribution(valid,'finalStates'),finalAbilities:objectDistribution(valid,'finalAbilities'),
    finalAbilityMean:describe(valid.map(x=>vectorAverage(x.finalAbilities))),
    cards:objectDistribution(valid,'cards'),cardTotals:cards,cardRates:cardRates(cards),metrics:objectDistribution(valid,'metrics'),
    terminalEvidence:{
      dates:distribution(winners.filter(x=>typeof x.terminal?.date==='string').map(x=>x.terminal.date)),
      abilities:numericTree(winners.map(x=>x.terminal?.abilities)),states:numericTree(winners.map(x=>x.terminal?.states)),
      studentRosterSize:describe(winners.map(x=>isObject(x.terminal?.classStudents)?Object.keys(x.terminal.classStudents).length:null)),
      caregiverRosterSize:describe(winners.map(x=>isObject(x.terminal?.relationshipCaregivers)?Object.keys(x.terminal.relationshipCaregivers).length:null)),
    },
    byOutcome:Object.fromEntries([...legalOutcomes].map(outcome=>{
      const rows=valid.filter(x=>x.outcome===outcome);
      return [outcome,{count:rows.length,finalStates:objectDistribution(rows,'finalStates'),
        finalAbilities:objectDistribution(rows,'finalAbilities'),cards:objectDistribution(rows,'cards'),
        metrics:objectDistribution(rows,'metrics')}];
    })),
    semesters:semesterStats(valid),quality,anomalies:anomalyRows(valid),
    technicalFailures:errors.map(x=>({seedIndex:x.seedIndex,seed:x.seed,error:x.error??null,terminal:x.terminal??null})),
  };
}

export async function readRound(dir,{expected=300,seeds=null,indexBase=null}={}){
  if(!Number.isInteger(expected)||expected<1||expected>100000)throw Error('Invalid expected number of samples per difficulty');
  if(indexBase!==null&&indexBase!==0&&indexBase!==1)throw Error('Invalid index base');
  const inputs=await Promise.all(levels.map(level=>readLines(dir,level)));
  const actualIndices=inputs.flatMap(x=>x.rows.map(y=>y.row.seedIndex));
  const inferred=actualIndices.includes(0)?0:1;
  const manifest=seeds?await readManifest(seeds,expected,indexBase??inferred):null;
  if(indexBase!==null&&manifest&&manifest.lo!==indexBase)throw Error('Explicit index base disagrees with manifest');
  const lo=manifest?.lo??indexBase??inferred,hi=lo+expected-1;
  const selected=inputs.map(x=>chooseRows(x.rows,lo,hi,manifest));
  const seedsByIndex=new Map(),indicesBySeed=new Map();
  for(const x of selected)for(const row of x.accepted){
    if(!seedsByIndex.has(row.seedIndex))seedsByIndex.set(row.seedIndex,new Set());
    seedsByIndex.get(row.seedIndex).add(row.seed);
    if(!indicesBySeed.has(row.seed))indicesBySeed.set(row.seed,new Set());
    indicesBySeed.get(row.seed).add(row.seedIndex);
  }
  const unpairedIndices=[...seedsByIndex].filter(([,values])=>values.size>1).map(([key])=>key).sort((a,b)=>a-b);
  const reusedSeeds=[...indicesBySeed].filter(([,values])=>values.size>1).map(([key])=>key).sort((a,b)=>a-b);
  const badIndices=new Set([...unpairedIndices,...reusedSeeds.flatMap(seed=>[...indicesBySeed.get(seed)])]);
  const summaries=Object.fromEntries(levels.map((difficulty,i)=>{
    const input=inputs[i],{accepted,duplicates,conflicts,rejected,diagnostics}=selected[i];
    const clean=accepted.filter(r=>!badIndices.has(r.seedIndex));
    const recorded=new Set(clean.map(r=>r.seedIndex));
    const missingIndices=Array.from({length:expected},(_,j)=>j+lo).filter(k=>!recorded.has(k));
    return [difficulty,summarize(clean,{missingFile:input.missingFile,malformed:input.malformed,
      duplicates,conflicts,rejected,diagnostics,missingIndices},expected)];
  }));
  const totals=Object.fromEntries(Object.keys(summaries.easy.counts).map(k=>[k,levels.reduce((sum,d)=>sum+summaries[d].counts[k],0)]));
  const qualityPassed=!badIndices.size&&levels.every(d=>{
    const {counts,quality}=summaries[d];
    return counts.missing===0&&counts.technicalFailures===0&&counts.retryUnknown===0&&!quality.missingFile&&
      !quality.malformed.length&&!quality.conflicts.length&&!quality.rejected.length;
  });
  const validByDifficulty=Object.fromEntries(levels.map((level,i)=>[level,
    new Map(selected[i].accepted.filter(r=>!badIndices.has(r.seedIndex)&&legalOutcomes.has(r.outcome)).map(r=>[r.seedIndex,r]))]));
  const comparisons=levels.flatMap((d,i)=>levels.slice(i+1).map(other=>{
    const a=summaries[d].completion.rate,b=summaries[other].completion.rate;
    const paired={bothComplete:0,aOnlyComplete:0,bOnlyComplete:0,neitherComplete:0};
    for(const [index,row] of validByDifficulty[d]){
      const counterpart=validByDifficulty[other].get(index);
      if(!counterpart)continue;
      const left=row.outcome==='complete',right=counterpart.outcome==='complete';
      paired[left?(right?'bothComplete':'aOnlyComplete'):(right?'bOnlyComplete':'neitherComplete')]++;
    }
    const n=Object.values(paired).reduce((sum,x)=>sum+x,0);
    return {a:d,b:other,completionRateDifference:a===null||b===null?null:a-b,
      paired:{n,...paired,completionRateDifference:n?(paired.aOnlyComplete-paired.bOnlyComplete)/n:null}};
  }));
  return {schema:'teacher-hell-phase21d-report-v1',expectedPerDifficulty:expected,indexBase:lo,
    seedManifestSha256:manifest?.digest??null,engineBase:manifest?.engineBase??null,runnerVersion:manifest?.runnerVersion??null,qualityPassed,unpairedIndices,reusedSeeds,totals,difficulties:summaries,comparisons};
}

async function selfTest(){
  assert.equal(describe([10,30]).p50,20);
  assert.equal(wilson(0,0).rate,null);
  assert.equal(wilson(1,1).ci95[1],1);
  assert.equal(wilson(0,1).ci95[0],0);
  const dir=await mkdtemp(join(tmpdir(),'phase21d-report-'));
  const save=(path,rows)=>writeFile(join(dir,path),rows.map(JSON.stringify).join('\n')+'\n');
  const make=(d,seedIndex,outcome='complete')=>({
    difficulty:d,seedIndex,seed:seedIndex===1?42:43,outcome,elapsedMs:12,peakRssBytes:1024,retries:0,
    semesters:outcome==='technical-failure'?[]:[{id:'2026-1',attempt:1,
      result:outcome==='complete'?'complete':'failed',minimumStates:{'精神':outcome==='complete'?20:0}}],
  });
  const opts={expected:2,seeds:join(dir,'seeds.json')};
  try{
    await writeFile(opts.seeds,JSON.stringify({seeds:[{seedIndex:1,seed:42},{seedIndex:2,seed:43}]}));
    await save('easy.jsonl',[make('easy',1),{...make('easy',1),elapsedMs:15},make('easy',2,'game-failure')]);
    await save('normal.jsonl',[make('normal',1,'technical-failure'),make('normal',2,'diagnostic-prefix')]);
    await save('hard.jsonl',[make('hard',1),make('hard',2),make('hard',2,'game-failure')]);
    const bad=await readRound(dir,opts);
    assert.equal(bad.qualityPassed,false);
    assert.equal(bad.difficulties.easy.counts.valid,2);
    assert.equal(bad.difficulties.easy.completion.rate,.5);
    assert.equal(bad.difficulties.easy.quality.duplicates.length,1);
    assert.equal(bad.difficulties.easy.elapsedMs.max,15);
    assert.equal(bad.difficulties.normal.counts.technicalFailures,1);
    assert.equal(bad.difficulties.normal.counts.gameFailures,0);
    assert.equal(bad.difficulties.normal.counts.missing,1);
    assert.equal(bad.difficulties.normal.counts.diagnosticPrefixes,1);
    assert.equal(bad.difficulties.hard.quality.conflicts[0].reason,'divergent-legal-reruns');
    assert.deepEqual(bad.difficulties.hard.quality.missingIndices,[2]);
    assert.equal(bad.comparisons.find(row=>row.a==='easy'&&row.b==='hard').paired.bothComplete,1);
    for(const difficulty of levels){
      await save(difficulty+'.jsonl',[make(difficulty,1),make(difficulty,2)]);
    }
    const good=await readRound(dir,opts);
    assert.equal(good.totals.completed,6);
    assert.equal(good.qualityPassed,true);
    assert.match(good.seedManifestSha256,/^[a-f0-9]{64}$/);
    const pinned={engineBase:'0123456789abcdef0123456789abcdef01234567',runnerVersion:'fixture',seeds:[{seedIndex:1,seed:42}]};
    const bytes=JSON.stringify(pinned)+'\n',manifestSha=createHash('sha256').update(bytes).digest('hex');
    await writeFile(opts.seeds,bytes);
    const makePinned=d=>({...make(d,1),runnerVersion:pinned.runnerVersion,engineBase:pinned.engineBase,manifestSha,
      round:1,strategy:'never',cards:{initial:20,final:20},terminal:{date:'2029-06-29'},
      semesters:formalSemesterIds.map(id=>({id,attempt:0,result:'complete',cards:{
        initial:20,used:0,supplyDraws:0,awarded:0,final:20,fiveTargets:3,fiveCompleted:2,fullSkip:2,
      }})),
    });
    for(const difficulty of levels)await save(difficulty+'.jsonl',[makePinned(difficulty)]);
    const strictOpts={expected:1,seeds:opts.seeds};
    const strict=await readRound(dir,strictOpts);
    assert.equal(strict.qualityPassed,true);
    assert.equal(strict.difficulties.easy.cardTotals.fullSkip,12);
    assert.equal(strict.difficulties.easy.cardRates.fiveDayCompletion,2/3);
    const invalid=makePinned('hard');
    invalid.semesters[5].cards.fullSkip=1;
    await save('hard.jsonl',[invalid]);
    const invalidReport=await readRound(dir,strictOpts);
    assert.equal(invalidReport.qualityPassed,false);
    assert.equal(invalidReport.difficulties.hard.quality.rejected[0].reason,'round-one-no-card-and-full-skip-invariant');
    process.stdout.write('21-D report: self-test passed\n');
  }finally{await rm(dir,{recursive:true,force:true});}
}

async function main(argv){
  if(argv.length===1&&argv[0]==='--self-test')return selfTest();
  const [dir,...rest]=argv;
  if(!dir||dir.startsWith('--'))throw Error('Usage: node simulation/phase21d-report.mjs DIR [--seeds FILE] [--expected N] [--index-base 0|1] [--strict]');
  const options={};
  let strict=false;
  for(let i=0;i<rest.length;i++){
    const flag=rest[i];
    if(flag==='--strict'){strict=true;continue;}
    if(!['--seeds','--expected','--index-base'].includes(flag)||i+1>=rest.length)throw Error('Unknown option or missing value: '+flag);
    const value=rest[++i];
    if(flag==='--seeds')options.seeds=value;
    else if(flag==='--expected')options.expected=Number(value);
    else options.indexBase=Number(value);
  }
  const result=await readRound(dir,options);
  process.stdout.write(JSON.stringify(result,null,2)+'\n');
  if(strict&&!result.qualityPassed)process.exitCode=2;
}

if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href){
  main(process.argv.slice(2)).catch(error=>{console.error(error.message);process.exitCode=1;});
}
