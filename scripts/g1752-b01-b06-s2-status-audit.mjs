#!/usr/bin/env node
import {readFileSync,writeFileSync,mkdirSync,readdirSync} from 'node:fs';
import {join} from 'node:path';
import {validateG1752Stage2Story} from './g1752-stage2.js';
const root='content/events-v1/G',seeds=JSON.parse(readFileSync('data/g1752-fixed-seed-assignments.json','utf8'));
const mapping=new Map(seeds.assignments.map(a=>[a.storyId,a]));
const report={timestamp:new Date().toISOString(),summary:{total:0,pass:0,ready:0,inProgress:0,invalid:0,notStarted:0,withEvidenceMismatch:0},batches:[],stories:[]};
for(let batch=1;batch<=6;batch++){
 const start=(batch-1)*24+1,end=start+23;
 const dir=join(root,'G'+String(start).padStart(4,'0')+'-G'+String(end).padStart(4,'0'));
 const counts={batch:'B'+String(batch).padStart(2,'0'),passed:0,ready:0,inProgress:0,invalid:0,notStarted:0};
 for(let i=start;i<=end;i++){
  const id='G'+String(i).padStart(4,'0');
  const md=join(dir,id+'.md'),ev=join(dir,'驗收紀錄','evidence',id+'.json');
  const mdText=readFileSync(md,'utf8'),evidence=JSON.parse(readFileSync(ev,'utf8'));
  const v=validateG1752Stage2Story({mdText,evidence,filePath:md,expectedAssignment:mapping.get(id)});
  const details={id,batch:counts.batch,state:v.state,staleApproval:v.staleApproval??false,topStatus:evidence.status,stage2Status:evidence.stages?.stage2?.status,semanticReviewed:evidence.stages?.stage2?.semanticReviewed,reviewer:evidence.stages?.stage2?.reviewer,missingReasonKeys:[],errors:v.errors??[],incompleteReasons:v.incompleteReasons??[]};
  if(evidence.status==='stage2-passed'&&v.state!=='stage2-passed')report.summary.withEvidenceMismatch++;
  report.summary.total++;
  if(v.state==='stage2-passed'){report.summary.pass++;counts.passed++;}
  else if(v.state==='stage2-ready-for-review'){report.summary.ready++;counts.ready++;}
  else if(v.state==='invalid'){report.summary.invalid++;counts.invalid++;}
  else if(v.state==='stage2-in-progress'){report.summary.inProgress++;counts.inProgress++;}
  else{report.summary.notStarted++;counts.notStarted++;}
  report.stories.push(details);
 }
 report.batches.push(counts);
}
mkdirSync('work',{recursive:true});
writeFileSync('work/g1752-b01-b06-s2-status-audit.json',JSON.stringify(report,null,2)+'\n');
console.log(JSON.stringify({summary:report.summary,batches:report.batches,problemStories:report.stories.filter(x=>x.state!=='stage2-passed').map(x=>({id:x.id,state:x.state,stage2Status:x.stage2Status,errorCodes:x.errors.map(e=>e.code||e.location),incomplete:x.incompleteReasons.slice(0,3)}))},null,2));
