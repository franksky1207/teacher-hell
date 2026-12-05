import fs from 'node:fs';
import {join,basename,dirname} from 'node:path';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import {readStoryMetadata} from '../../scripts/story-catalog.js';
const read=p=>JSON.parse(fs.readFileSync(p,'utf8')), write=(p,o)=>fs.writeFileSync(p,JSON.stringify(o,null,2)+'\n');
const date='2026-12-05T00:52:23.101Z';
const reviewer='小馮（使用者正式核准；依階段三既有驗收紀錄及五大批預覽）';
const indexPath='data/g1752-story-topic-index.json',bookPath='data/g1752-tag-statistics.json';
const index=read(indexPath),book=read(bookPath), entries=new Map(index.stories.map(x=>[x.storyId,x]));
assert.equal(entries.size,2400);
assert.equal(book.gAccepted.storyCount,0);
assert.equal(book.tBaseline.labelOccurrenceCount,881);
assert.equal(book.tBaseline.storyCount,648);
const estimated=structuredClone(index.planningEstimate), gCounts=Object.fromEntries(Object.keys(book.tBaseline.tagCounts).map(k=>[k,0]));
const byBatch=new Map();
const mdFiles=fs.globSync('content/events-v1/G/G????-G????/G????.md').sort();
assert.equal(mdFiles.length,1752);
const ranges=[
[1,360,'b0095f28'],[361,720,'d40a46f6'],[721,1080,'d40a46f6'],[1081,1440,'d40a46f6'],[1441,1752,'d40a46f6']
];
const finalSource='05716a0f05c3acb56d6c665e8696dabdd4d96348';
for(const mdPath of mdFiles){
 const id=basename(mdPath,'.md'), batch=basename(dirname(mdPath)), num=Number(id.slice(1));
 const batchStart=Math.floor((num-1)/24)*24+1;
 assert.equal(batch,'G'+String(batchStart).padStart(4,'0')+'-G'+String(batchStart+23).padStart(4,'0'));
 const ep=join(dirname(mdPath),'驗收紀錄/evidence',id+'.json'), e=read(ep), v=e.stages.stage3;
 const bytes=fs.readFileSync(mdPath), md=bytes.toString(), sha=createHash('sha256').update(bytes).digest('hex');
 assert.equal(e.storyId,id);
 assert.equal(v.sourceVersion,sha,id);assert.equal(v.avgValidated,true,id);assert.equal(v.semanticApproved,false,id);assert.equal(v.status,'validated',id);
 const meta=readStoryMetadata(md,id,mdPath);
 assert.equal(meta.type,'G');assert.equal(meta.declaredId,id);assert.equal(meta.seedId,e.seedId,id);
 assert.ok(meta.tags.length && new Set(meta.tags).size===meta.tags.length,id);
 const topic=entries.get(id);assert.equal(topic.status,'planned',id);assert.deepEqual(topic.tags.toSorted(),meta.tags.toSorted(),id);
 Object.assign(topic,{status:'accepted',coreConflict:meta.summary['核心衝突'],teacherFocus:meta.summary['導師困境'],distinctiveness:meta.summary['故事獨特性'],tags:meta.tags,sourcePath:mdPath});
 for(const k of ['coreConflict','teacherFocus','distinctiveness'])assert.ok(topic[k],id);
 e.status='stage3-passed';e.sourceVersion.draftSha256=sha;
 Object.assign(v,{status:'passed',semanticApproved:true,reviewer,approvedAt:date});
 write(ep,e);
 const blob=createHash('sha1').update('blob '+bytes.length+'\0').update(bytes).digest('hex');
 if(!byBatch.has(batch))byBatch.set(batch,[]);
 byBatch.get(batch).push({storyId:id,tags:meta.tags,markdownBlobSha:blob,evidencePath:ep});
 for(const tag of meta.tags){assert.ok(Object.hasOwn(gCounts,tag),tag);gCounts[tag]++}
}
assert.equal(byBatch.size,73);
const gTotal=Object.values(gCounts).reduce((a,b)=>a+b,0),total=gTotal+881;
assert.equal(total,4400);assert.equal(gCounts.G09+book.tBaseline.tagCounts.G09,221);assert.equal(gCounts.G11+book.tBaseline.tagCounts.G11,201);
assert.deepEqual(gCounts,estimated.gTagCounts);
const combined=Object.fromEntries(Object.keys(gCounts).map(t=>[t,gCounts[t]+book.tBaseline.tagCounts[t]]));
book.status='initial-g1752-accepted';
book.gAccepted={storyCount:1752,batchCount:73,labelOccurrenceCount:gTotal,tagCounts:gCounts,acceptedBatches:[]};
book.combined={storyCount:2400,labelOccurrenceCount:total,tagCounts:combined,tagPercentages:Object.fromEntries(Object.entries(combined).map(([k,v])=>[k,+(100*v/total).toFixed(4)]))};
assert.deepEqual(book.combined.tagPercentages,estimated.combinedTagPercentages);
for(const [batch,stories] of byBatch){
 assert.equal(stories.length,24);
 book.gAccepted.acceptedBatches.push({batchId:batch,approvedAt:date,reviewer,stories});
 const major=ranges.findIndex(([lo,hi])=>Number(batch.slice(1,5))>=lo&&Number(batch.slice(-4))<=hi);
 assert.ok(major>=0);
 const report=join(dirname(stories[0].evidencePath),'..',batch+'-批次驗收報告.md');
 fs.writeFileSync(report,[
 '# '+batch+'｜第一版正式晉升驗收',
 '', '- 24 篇／96 個固定結局。各篇最終原稿與唯一 evidence 以 SHA256 對齊；驗收票據為依先前階段三製作、定向修補與五大批隔離預覽累積的結果，不宣稱本次另逐篇重做語意審讀。',
 '- 第 '+(major+1)+' 大批隔離預覽來源：`'+ranges[major][2]+'`；最後原稿來源 `'+finalSource+'`（定向標籤核對不改正文、AVG、選項或數值）。',
 '- '+reviewer+'；核准晉升 '+date+'。逐篇來源及核准見 [evidence](./evidence/)，[品質審查與修正歷程](./品質審查與修正歷程.md)保留原工作紀錄。',
 '- 本報告記錄核准與晉升；S5 是否完成以正式閱讀頁及 AVG 實際同源驗證為準，不涵蓋 S6 遊戲抽選。',
 '', '| ID | 最終標籤 | 原稿 Git blob |', '|---|---|---|',
 ...stories.map(s=>'| ['+s.storyId+'](../'+s.storyId+'.md) | '+s.tags.join('、')+' | `'+s.markdownBlobSha+'` |'),''
 ].join('\n'));
}
write(indexPath,index);write(bookPath,book);
const readme='content/events-v1/G/README.md';
fs.writeFileSync(readme,[
'# G 通用正式故事｜G0001～G1752（73 批，每批 24 篇）','',
'本目錄是 V1 唯一正式 G 原稿來源。每篇四個選項依 A→R1、B→R2、C→R3、D→R4，不套用 T 的八結局／權重矩陣。','',
'- 每批保留原稿、摘要規劃、逐篇 evidence、品質修正歷程及唯一的批次驗收報告。',
'- [G 製作及定向修稿 SOP](../../../docs/G1752-SOP/00-總覽與權威界線.md) · [固定種子](../../../data/g1752-fixed-seed-assignments.json) · [標籤正式帳本](../../../data/g1752-tag-statistics.json) · [題材索引](../../../data/g1752-story-topic-index.json)。',
'- 正式閱讀頁及 AVG 共用同一份生成資料。正式遊戲的抽選、角色資格及轉學生等學籍條件另屬 S6，本次不啟用。',
'- 一次性補修計畫留在原 G1752 工作分支備查；原 `第001批/` 不作為正式製作目錄。',''
].join('\n'));
console.log('Prepared 73 batches, 1,752 G; 648 frozen T; 4,400 combined tags.');
