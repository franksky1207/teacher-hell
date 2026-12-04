#!/usr/bin/env node
/** Read-only corpus scan. The only output is the explicitly selected report. */
import {readFile,writeFile} from 'node:fs/promises';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {readStoryMetadata,gBatchInfo} from './story-catalog.js';
import {parseReaderStory} from './export-story-reader.mjs';
import {auditStoryPerformance} from './g1752-performance-audit.js';
const stories=[],summary={stories:0,results:0,pages:0,zeroNumericSlotStories:0,oneNumericSlotStories:0,multiNumericSlotStories:0,noNpc:0,noCommunication:0,neither:0,singleNpc:0,twoNpc:0,singleNpcPages:0,twoNpcPages:0,communicationPages:0,noVisibleNpc:0,backgroundPages:0,reviewPages:0,confirmedPages:0,confirmedReasonCounts:{},reviewReasonCounts:{},reasonableBackgroundPages:null};
for(let n=1;n<=1752;n++){
 const id='G'+String(n).padStart(4,'0'),path=`content/events-v1/G/${gBatchInfo(id).folder}/${id}.md`,md=await readFile(path,'utf8');
 const detail=parseReaderStory(md,readStoryMetadata(md,id,path));
 let audit;
 try{audit=auditStoryPerformance(detail);}catch(error){throw Error(id+': '+error.message);}
 summary[audit.numericSlotCount===0?'zeroNumericSlotStories':audit.numericSlotCount===1?'oneNumericSlotStories':'multiNumericSlotStories']++;
 summary.stories++;summary.results+=detail.results.length;summary.pages+=audit.pages;
 if(!audit.maxCast)summary.noNpc++;if(!audit.communication)summary.noCommunication++;
 if(!audit.maxCast&&!audit.communication)summary.neither++;
 if(audit.maxCast===1)summary.singleNpc++;if(audit.maxCast===2)summary.twoNpc++;
 summary.backgroundPages+=audit.background;
 summary.singleNpcPages+=audit.singleNpcPages;summary.twoNpcPages+=audit.twoNpcPages;summary.communicationPages+=audit.communication;
 if(!audit.maxVisibleCast)summary.noVisibleNpc++;
 for(const f of audit.findings){for(const category of ['review','confirmed']){if(f.reasons.some(r=>r[0]===category))summary[category+'Pages']++;for(const [c,reason]of f.reasons)if(c===category)summary[category+'ReasonCounts'][reason]=(summary[category+'ReasonCounts'][reason]??0)+1;}}
 stories.push({id,path,sha256:createHash('sha256').update(md).digest('hex'),...audit});
}
// Two actually read examples, source-pinned; never infer approval for other pages.
const reviewedExamples=[
 {id:'G0836',sha256:'765933d9dff91ef71e0115f329a60f0d96ef3fce9943a37795d0128df87e9cb5',group:'opening',page:1,classification:'reasonable',reason:'開場明示今晚想獨自安靜看電影；此頁只交代私人預算與心願，背景建立合理。後頁出現他人不因此自動合格。'},
 {id:'G1457',sha256:'de39aed7ce164295d7d23ae695bfbde08eeebf897fa668f77f0e8d2bc9a0c13f',group:'R1',page:2,classification:'confirmed',reason:'核對R1全文及P1/P2：完整教師引語的句號在P1，閉引號孤立到P2開頭，隨即接學生另一段話，屬已核讀的分頁品質缺陷。'}
].map(review=>({...review,stale:stories.find(s=>s.id===review.id)?.sha256!==review.sha256}));
summary.reviewedConfirmedPages=reviewedExamples.filter(r=>!r.stale&&r.classification==='confirmed').length;
summary.reviewedReasonableBackgroundPages=reviewedExamples.filter(r=>!r.stale&&r.classification==='reasonable').length;
summary.unresolvedReviewPages=summary.reviewPages-reviewedExamples.filter(r=>!r.stale).length;
const report={schemaVersion:1,reviewedExamples,sourceCommit:execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim(),limits:'review is unresolved, not failure or approval; reasonable exceptions require contextual reading; page counts deduplicated per category, reasons overlap; phone projection hides local cast; source locations are JSON paths plus 1-based page',summary,stories};
if(process.argv[2])await writeFile(process.argv[2],JSON.stringify(report)+'\n');
console.log(JSON.stringify(summary,null,2));
