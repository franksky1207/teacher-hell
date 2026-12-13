/** Phase 26-A read-only Node analysis; isolated measurement instrumentation only.
 * Usage: node --expose-gc --max-old-space-size=3700 phase26-node.mjs /absolute/checkout /absolute/save OUT MODE
 * MODE: read (instrumented official restore, breakdown and size), encode
 * (validate via actual export encoder), active-create, projections, restore-plain (uninstrumented official restore),
 * create (June frozen creation, no write or replacement), restore-object (parse, then official detached restore).
 */
import {readFileSync,writeFileSync,readdirSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {registerHooks} from 'node:module';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {performance} from 'node:perf_hooks';
import os from 'node:os';
import {execFileSync} from 'node:child_process';

const [src, file, out, mode='read']=process.argv.slice(2);
if(!src||!file||!out)throw Error('checkout, save, receipt required');
const checkout=resolve(src),root=pathToFileURL(checkout+'/').href;
const tree=execFileSync('git',['rev-parse','HEAD^{tree}'],{cwd:checkout,encoding:'utf8'}).trim();
const active=mode==='active-create';
const expect=active?'60618d26a00eadc28626a1e978cacc27366a9a90aaed9578a74a011df05deb37':'2ba3f0efdce7eb796da5aca6728156b509b45260b499adabda05d5eed5df8e41';
const hash=b=>createHash('sha256').update(b).digest('hex');
const rows=[],events=[];
const mb=()=>({rss:process.memoryUsage.rss(),peakRss:process.resourceUsage().maxRSS*1024,heapUsed:process.memoryUsage().heapUsed});
const all=(name,fn)=>{const before=mb(),t=performance.now();try{return fn();}finally{rows.push({name,ms:performance.now()-t,before,after:mb()});}};
globalThis.__phase26measure=all;
globalThis.__phase26begin=()=>[performance.now(),mb()];
globalThis.__phase26end=(name,[t,before])=>rows.push({name,ms:performance.now()-t,before,after:mb()});
const termNames=[
 'validateFoundationEnvelope','validateInstitutionHistory','validateAcademicHistory','validateCampusHistory','validateAftercareHistory',
 'validateTgCareerHistory','validatePCareerHistory','validateTeacherStateHistory','validatePanelSettlementReads',
 'validateSemesterReviews','validateAnnualObservations','validateCohortCompletions','validateCareerCompletion',
 'validateAttemptLineage','validateEventSelectionHistory','validateStoryHistory','validateNpcHistory','validateHomeroom',
 'validateAcademicMovements','validatePhase20Avg'];
if(mode!=='restore-plain'){
 const wrap=(s,names,prefix='')=>{
  for(const name of names){
   // Only named call sites (not import lines/declarations) in the chosen production function body.
   const re=new RegExp('(?<![\\w])'+name+'\\(([^()]*?)\\)','g');
   s=s.replace(re,(m,params)=>'globalThis.__phase26measure('+JSON.stringify(prefix+name)+',()=>'+name+'('+params+'))');
  }
  return s;
 };
 registerHooks({load(url,context,nextLoad){
  const r=nextLoad(url,context);if(!url.startsWith(root)||!url.endsWith('.js'))return r;
  let s=String(r.source);
  if(url.endsWith('/src/storage/format.js')){
   const start=s.indexOf('function checkedSave'),end=s.indexOf('// An input JSON',start);
   if(start<0||end<0)throw Error('measurement source anchor mismatch');
   let core=s.slice(start,end);
   core=wrap(core,['validateCheckedRetryPair','frozenTeacherArchiveOfValidatedWorld','validateSummerSection','structuredClone']);
   core=core.replace('JSON.parse(input)','globalThis.__phase26measure("JSON.parse",()=>JSON.parse(input))');
   core=core.replace('ensure(prefix.every((r,i)=>sameCheckedJson(r,receipts[i]))','ensure(globalThis.__phase26measure("numericPrefix",()=>prefix.every((r,i)=>sameCheckedJson(r,receipts[i])))');
   core=core.replace('ensure(runtimeOf(opening)[field].every((entry,index)=>same(entry,runtimeOf(world)[field][index]))','ensure(globalThis.__phase26measure("journalPrefix."+field,()=>runtimeOf(opening)[field].every((entry,index)=>same(entry,runtimeOf(world)[field][index])))');
   s=s.slice(0,start)+core+s.slice(end);
   s=s.replace('JSON.stringify(checkedSave(payload,false))','((checked)=>globalThis.__phase26measure("JSON.stringify envelope",()=>JSON.stringify(checked)))(checkedSave(payload,false))');
   return {...r,source:s};
  }
  if(url.endsWith('/src/runtime/model.js')){
   const start=s.indexOf('export function validateWorldState'),end=s.indexOf('export function restoreWorldState',start);
   if(start<0||end<0)throw Error('measurement source anchor mismatch');
   const core=wrap(s.slice(start,end),termNames,'world.').replace('  validateFoundationEnvelope','  validateFoundationEnvelope');
   const flagged=core.replace('  globalThis.__phase26measure("world.validateFoundationEnvelope"','  const __phase26start=globalThis.__phase26begin();\n  globalThis.__phase26measure("world.validateFoundationEnvelope"')
     .replace('  return onVerified?','  globalThis.__phase26end("validateWorldState",__phase26start);\n  return onVerified?');
   return {...r,source:s.slice(0,start)+flagged+wrap(s.slice(end),['validateWorldState','structuredClone'],'restoreWorldState.')};
  }
  if(url.endsWith('/src/runtime/academics.js')){
   const original='checkedAcademics.set(proof,validateAcademicHistory(w,true))';
   if(!s.includes(original))throw Error('academic measure anchor changed');
   return {...r,source:s.replace(original,'checkedAcademics.set(proof,globalThis.__phase26measure("world.validateAcademicHistory",()=>validateAcademicHistory(w,true)))')};
  }
  return r;
 }});
}
const {restoreSave,encodeSave,createSave}=await import(root+'src/storage/format.js');
let raw=all('read raw JSON',()=>readFileSync(file,'utf8'));
const bytes=Buffer.byteLength(raw);
if(bytes!==(active?209665175:223196151)||hash(raw)!==expect)throw Error('not the original verified v3 sample');
globalThis.gc?.();
let value;
if(mode==='read'||mode==='restore-plain'){
 value=all('official restoreSave(string)',()=>restoreSave(raw));
}else{
 value=all('isolated parse only',()=>JSON.parse(raw));raw=null;globalThis.gc?.();
 if(mode==='encode'){
  const encoded=all('official encodeSave',()=>encodeSave(value));
  if(hash(encoded)!==expect)throw Error('round-trip hash mismatch');
 }else if(mode==='active-create'){
  const created=all('official createSave (active authenticated March checkpoint)',()=>createSave(value.world,value.opening));
  if(created.postGraduation!==undefined||created.world===value.world||created.opening===value.opening)throw Error('invalid live detached save');
  if(hash(all('isolated JSON.stringify (active created envelope)',()=>JSON.stringify(created)))!==expect)throw Error('active checkpoint changed');
  writeFileSync(out+'.preflight',JSON.stringify({mode,baselineTree:tree,bytes,sha256:expect,officialCreateAndExactHashPassed:true,cursorVerificationPending:true,samples:rows},null,2)+'\n');
 }else if(mode==='projections'){
  const prior=JSON.parse(readFileSync(process.env.PHASE26_VERIFIED_RECEIPT??'', 'utf8'));
  if(prior.baselineTree!==tree||prior.sha256!==expect||prior.sealed!==true||!prior.samples.some(x=>x.name==='official restoreSave(string)'))throw Error('need strict verification receipt on same saved bytes and baseline');
  const {projectNotebookTeacher}=await import(root+'web/notebook-teacher.js');
  const {projectPhase20CareerView}=await import(root+'web/phase20-career-view.js');
  const {projectPhase20Journal}=await import(root+'web/phase20-journal.js');
  const {endingStudents}=await import(root+'web/phase22-ending-sequence.js');
  const {endingSequenceForStudents}=await import(root+'web/phase22-ending-pages.js');
  const {projectNotebookAcademics}=await import(root+'web/notebook-academics.js');
  const {summerState}=await import(root+'src/storage/summer.js');
  const registry=value.world.numeric.evolution.world.registry;
  // The full journal/ending entry points validate again; these measurements
  // intentionally isolate existing safe views/ending cast and page building.
  const views={teacher:()=>projectNotebookTeacher(value.world),
   summer:()=>summerState(value),classSummary:summer=>projectNotebookAcademics(value.world,null,null,{summary:true,summer}),
   career:summer=>projectPhase20CareerView(value.world,{summer}),endingCastAndPages:()=>{const students=endingStudents(registry,registry.homeClassId,value.world.position.date);return {students,pages:endingSequenceForStudents(students)};}};
  for(let i=0;i<3;i++){globalThis.gc?.();let summer;
   for(const [kind,fn] of Object.entries(views)){
    const result=all('projection.'+kind,()=>fn(summer));if(kind==='summer')summer=result;
    events.push({kind,n:i+1,shape:Array.isArray(result)?result.length:Object.fromEntries(Object.entries(result??{}).filter(([,x])=>Array.isArray(x)).map(([k,x])=>[k,x.length]))});
   }
  }
  globalThis.gc?.();
  const history=all('projection.history (includes internal strict current-world validation + clone)',()=>projectPhase20Journal(value.world));
  events.push({kind:'history',n:1,shape:Array.isArray(history)?history.length:Object.fromEntries(Object.entries(history??{}).filter(([,x])=>Array.isArray(x)).map(([k,x])=>[k,x.length]))});
 }else if(mode==='create'){
  const created=all('official createSave (June checkpoint only)',()=>createSave(value.world,value.opening));
  if(created.postGraduation.stage!=='teacher-frozen')throw Error('invalid June result');
 }else if(mode==='restore-object'){
  const restored=all('official restoreSave(object)',()=>restoreSave(value));
  if(restored.postGraduation.stage!=='sealed'||restored.world===value.world)throw Error('invalid detached result');
 }else throw Error('invalid mode');
}
const revision=value.world.extensions['teacher-hell/world'].revision;
if(value.version!==3||(active?(value.world.position.date!=='2029-03-08'||revision!==16944||value.postGraduation!==undefined):(value.postGraduation?.stage!=='sealed'||revision!==18701)))throw Error('invalid source finish');
function sizes(value){if(value===null||(typeof value!=='object'))return; return Object.fromEntries(Object.entries(value).map(([k,v])=>[k,{bytes:Buffer.byteLength(JSON.stringify(v)),count:Array.isArray(v)?v.length:undefined}]));}
function grouped(list,by=val=>val.type){
 const result={};
 for(const v of list){const key=by(v)??'untyped',r=result[key]??={bytes:0,count:0};r.bytes+=Buffer.byteLength(JSON.stringify(v));r.count++;}
 return Object.fromEntries(Object.entries(result).sort((a,b)=>b[1].bytes-a[1].bytes));
}
let capacity;
if(mode==='read'){
 raw=null;globalThis.gc?.();
 const runtime=w=>w.extensions['teacher-hell/world'];
 const world=value.world,opening=value.opening,current=runtime(world),prior=runtime(opening);
 const structure=w=>({world:sizes(w),extensions:sizes(w.extensions),runtime:sizes(runtime(w)),numeric:sizes(w.numeric),evolution:sizes(w.numeric.evolution),population:sizes(w.numeric.evolution.world)});
 capacity={envelope:sizes(value),world:structure(world),opening:structure(opening),
  summer:sizes(value.postGraduation),summerReceipts:sizes(value.postGraduation.admissions),
  historyByType:grouped(current.history),openingHistoryByType:grouped(prior.history),
  prefix:{historyRows:prior.history.length,commitRows:prior.commits.length,receipts:opening.numeric.receipts.length,
   proof:'actual official restoreSave verified all required prefixes. Byte counts not a deletion proposal.'}
 };
}
const {execArgv}=process;
writeFileSync(out,JSON.stringify({mode,baselineTree:tree,bytes,sha256:expect,sealed:!active,revision,
 node:process.version,platform:os.platform(),kernel:os.release(),arch:os.arch(),totalRAM:os.totalmem(),
 execArgv,samples:rows,projectionShapes:events,capacity},null,2)+'\n');
console.log(mode,rows.filter(o=>/^official|^isolated|^read/.test(o.name)).map(o=>[o.name,o.ms,o.after.peakRss]));
