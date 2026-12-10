/** Pure formal five-section parser, shared by exported reader and career AVG. */
export const storyMetadataHeading='## 1｜故事基本資料';
export const storyMetadataKeys=new Set([
 'story_id','seed_id','event_type','t_topic_id','tags','required_window','quota_date',
 'required_conditions','state_rules_version','music'
]);
export const seedIdPattern=/^S\d{4}$/;
export const summaryLabels=['事件起因','核心衝突','導師困境','故事獨特性'];
export const tableRows=text=>text.split(/\r?\n/).filter(line=>/^\s*\|.*\|\s*$/.test(line))
 .map(line=>line.trim().slice(1,-1).split('|').map(cell=>cell.trim()));

export function readStoryMetadata(markdown,storyId,path){
 const header=markdown.split(/^## 1｜故事基本資料[ \t]*\r?$/m)[1]?.split(/^## [2-5]｜/m,1)[0]??'';
 const info={};
 for(const [label,value] of tableRows(header)){
  const key=label.replaceAll('`','').match(/^([a-z_]+)｜/)?.[1];
  if(key)info[key]=value;
 }
 const summarySection=markdown.split(/^## 2｜[^\r\n]*/m)[1]?.split(/^## [3-5]｜/m,1)[0]??'';
 const summary=Object.fromEntries(tableRows(summarySection).filter(([key])=>summaryLabels.includes(key)));
 return {
  storyId,path,declaredId:info.story_id,type:info.event_type??storyId[0],
  title:markdown.match(/^# ([^\r\n]+)/m)?.[1]??storyId,
  topicId:info.t_topic_id==='無'?null:info.t_topic_id??null,
  poolId:info.required_window==='無'?null:info.required_window??null,
  date:info.quota_date==='無'?null:info.quota_date??null,
  seedId:seedIdPattern.test(info.seed_id)?info.seed_id:null,
  tags:(info.tags??'').split(/[、，,;\s／/]+/).filter(Boolean),
  requiredConditions:info.required_conditions??'',summary,markdown
 };
}

function sections(markdown){
 const headings=[...markdown.matchAll(/^## ([1-5])｜[^\r\n]+/gm)];
 if(headings.length!==5||headings.some((h,i)=>Number(h[1])!==i+1)||headings[0][0].trimEnd()!==storyMetadataHeading)
  throw Error('故事須有依序排列的五個正式區塊');
 return headings.map((h,i)=>markdown.slice(h.index,headings[i+1]?.index??markdown.length));
}
function requireValue(value,label){
 if(!value||/【待填】/.test(value))throw Error('缺少完整欄位：'+label);
 return value;
}
/** Extract without rewriting any player-facing words. The original manuscript is also retained. */
export function parseReaderStory(markdown,entry){
 const [,,s3,s4,s5]=sections(markdown);
 const title=entry.title;
 for(const label of summaryLabels)requireValue(entry.summary[label],label);
 const fourCodesLine=s3.split(/\r?\n/).find(x=>x.includes('**本篇四碼**'))??'';
 const fourCodes=fourCodesLine.slice(fourCodesLine.indexOf('：')+1).replaceAll('`','').split(/[／/,，、]/).map(x=>x.trim()).filter(Boolean);
 const openingMatch=s4.match(/### 開場[^\r\n]*\r?\n([\s\S]*?)(?=### 四個最終教師選項)/);
 if(!openingMatch)throw Error('缺少開場／選項分段：'+entry.storyId);
 const opening=openingMatch[1].trim();
 const options=tableRows(s4).filter(row=>/^[ABCD]$/.test(row[0])).map(row=>({
  id:row[0],text:requireValue(row[1],row[0]+'選項'),
  emotional:row[2]==='true',action:row[3]??'',tradeoff:row[4]??''
 }));
 if(options.length!==4||options.map(x=>x.id).join('')!=='ABCD')throw Error('四選項缺漏：'+entry.storyId);
 const isG=entry.type==='G'||/^G\d{4}$/.test(entry.storyId);
 const expectedCount=isG?4:8;
 const resultHeads=[...s5.matchAll(/^### (R[1-8])｜([^\r\n]+)/gm)];
 if(resultHeads.length!==expectedCount||resultHeads.some((m,i)=>m[1]!=='R'+(i+1)))
  throw Error((isG?'四':'八')+'結果缺漏：'+entry.storyId);
 const matrixStart=s5.indexOf('### 四選項對八共用結果的權重');
 if(isG&&matrixStart>=0)throw Error('G故事不得含4×8矩陣：'+entry.storyId);
 const results=resultHeads.map((m,i)=>{
  const end=Math.min(resultHeads[i+1]?.index??s5.length,matrixStart<0?s5.length:matrixStart);
  const part=s5.slice(m.index,end);
  const field=label=>part.match(new RegExp('^\\s*-\\s*\\*\\*'+label+'\\*\\*[^：\\r\\n]*：([^\\r\\n]*)','m'))?.[1]?.trim()??'';
  if(isG&&field('對應選項')!=='ABCD'[i])throw Error(m[1]+'對應選項須為'+'ABCD'[i]+'：'+entry.storyId);
  return {id:m[1],title:m[2],text:requireValue(field('玩家可見結果'),m[1]+'結果文字'),
   consequence:field('客觀後果'),deltas:field('合法底層增減'),playerStates:field('玩家四狀態')};
 });
 if(isG){
  return {
   ...readerRecord(entry),fourCodes,opening,options,results,
   matrix:null,
   seedId:entry.seedId??null,
   sourceMarkdown:markdown
  };
 }
 if(matrixStart<0)throw Error('缺少4×8矩陣：'+entry.storyId);
 const matrixRows=tableRows(s5.slice(matrixStart)).filter(row=>/^[ABCD]$/.test(row[0]));
 if(matrixRows.length!==4||matrixRows.some((row,i)=>row[0]!=='ABCD'[i]||row.length!==9||row.slice(1).some(v=>!['0','1','2','4'].includes(v))))
  throw Error('4×8矩陣無效：'+entry.storyId);
 return {
  ...readerRecord(entry),fourCodes,opening,options,results,
  matrix:Object.fromEntries(matrixRows.map(r=>[r[0],r.slice(1).map(Number)])),
  seedId:entry.seedId??null,
  // Complete exact source: supports later full-fidelity reading even if presentation parsing evolves.
  sourceMarkdown:markdown
 };
}
export function readerRecord(entry){
 const {storyId,type,topicId,poolId,date,title,tags,summary,requiredConditions,seedId}=entry;
 return {storyId,type,topicId,poolId,quotaDate:date,title,tags,summary,requiredConditions,seedId};
}
