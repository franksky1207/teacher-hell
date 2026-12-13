// Projection-only benchmark; the input must match the strict published receipt.
// These numbers exclude the outer Worker and do not replace restoreSave.
import {readFileSync,writeFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
import {performance} from 'node:perf_hooks';
const [checkout,file,proof,out,mode="project"]=process.argv.slice(2);
const attested=JSON.parse(readFileSync(proof,'utf8'));
const tree=execFileSync('git',['rev-parse','HEAD^{tree}'],{cwd:checkout,encoding:'utf8'}).trim();
const base=pathToFileURL(resolve(checkout)+'/').href;
const {projectNotebookTeacher}=await import(base+'web/notebook-teacher.js');
const {projectPhase20CareerView,renderPhase20Career}=await import(base+'web/phase20-career-view.js');
const {endingStudents}=await import(base+'web/phase22-ending-sequence.js');
const {endingSequenceForStudents}=await import(base+'web/phase22-ending-pages.js');
const {summerState}=await import(base+'src/storage/summer.js');
const raw=readFileSync(file,'utf8'),sha256=createHash('sha256').update(raw).digest('hex');
if(attested.baselineTree!==tree||attested.sha256!==sha256||attested.sealed!==true||
 !attested.samples.some(x=>x.name==='official restoreSave(string)'))throw Error('Sample or formal read receipt mismatch');
const data=JSON.parse(raw),w=data.world,reg=w.numeric.evolution.world.registry;
const result={scope:'Pure or resident projection only, excludes Worker load and UI paint',sourceTree:tree,sha256,
 environment:{node:process.version},series:{}};
function timing(name,fn,count){
 const t=performance.now(),value=fn(),elapsed=performance.now()-t,metric=count(value);
 (result.series[name]??=[]).push({elapsedMs:elapsed,...metric,peakRssBytes:process.resourceUsage().maxRSS*1024});
 writeFileSync(out,JSON.stringify(result,null,2)+'\n');
 return value;
}
if(mode==='formal-ending'){
 const {readFormalEndingSequence}=await import(base+'web/phase22-ending-sequence.js');
 result.runState='entered-single-formal-ending';
 writeFileSync(out,JSON.stringify(result,null,2)+String.fromCharCode(10));
 timing('resident-formal-ending-including-own-validation',()=>readFormalEndingSequence(w),d=>({pages:d.pages.length,students:d.students.length}));
 result.runState='complete';
 writeFileSync(out,JSON.stringify(result,null,2)+String.fromCharCode(10));
 process.exit(0);
}
if(mode==='journal'){
 const {projectPhase20Journal}=await import(base+'web/phase20-journal.js');
 result.runState='entered-single-journal-projection';
 writeFileSync(out,JSON.stringify(result,null,2)+'\n');
 timing('resident-journal-entry-including-own-validation',()=>projectPhase20Journal(w),d=>({arraySizes:Object.fromEntries(Object.entries(d??{}).filter(([,v])=>Array.isArray(v)).map(([k,v])=>[k,v.length]))}));
 result.runState='complete';
 writeFileSync(out,JSON.stringify(result,null,2)+'\n');
 process.exit(0);
} else if(mode!=='project') throw Error('Invalid projection-only mode');
const summer=timing('resident-summer-formal-replay',()=>summerState(data),d=>({stage:d.stage}));
for(let i=0;i<3;i++){
 timing('teacher-projection',()=>projectNotebookTeacher(w),d=>({dailyCount:d.daily.length,terms:d.reports.length}));
 const c=timing('career-and-album-projection',()=>projectPhase20CareerView(w,{summer}),d=>({stages:d.stages.length,albumCount:d.album.length}));
 timing('existing-album-HTML-string',()=>renderPhase20Career(c,{mode:'album'}),str=>({chars:str.length}));
 timing('farewell-cast-and-pages-only',()=>endingSequenceForStudents(endingStudents(reg,reg.homeClassId,w.position.date)),d=>({pages:d.length}));
}
