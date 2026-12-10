import {renderStoryText,SCHOOL_SUBJECTS} from '../preview/src/runtime/story-text.js';

export {renderStoryText,SCHOOL_SUBJECTS};

export function projectReaderText(detail,subject){
 const display=text=>renderStoryText(text,subject);
 return {
  ...detail,title:display(detail.title),opening:display(detail.opening),
  options:detail.options?.map(option=>({...option,text:display(option.text)})),
  results:detail.results?.map(result=>({...result,title:display(result.title),text:display(result.text)}))
 };
}

/* Pure helpers: no DOM, storage, network or game dependencies. */
/* Only human-readable labels; official topic/pool IDs remain the filter values. */
const TOPIC_TITLES=Object.freeze({
 'T1-1':'首次進班與建班','T1-2':'高中新生適應',
 'T1-3':'高一上家長日','T1-4':'日本學校參訪前後','T1-5':'首次校慶擺攤',
 'T2-1':'班呼／校歌比賽前後',
 'T3-1':'英文歌曲比賽前後','T3-2':'高二校慶擺攤',
 'T4-1':'第二次升學輔導與大學博覽會','T4-2':'畢業旅行行前安排',
 'T5-1':'高三教師節活動','T5-2':'最後一次運動會',
 'T5-3':'最後一次校慶（高三不擺攤）','T5-4':'最後一次聖誕晚會',
 'T5-5':'學測前最後階段特殊安排',
 'T6-1':'學測成績公布後的學生心情','T6-2':'申請入學第一階段篩選',
 'T6-3':'申請入學第二階段面試安排','T6-4':'最後一次園遊會',
 'T6-5':'畢業典禮前的特殊師生請求'
});
export function topicDisplayName(id){return TOPIC_TITLES[id]??id;}
export function poolDisplayName(id){
 const m=String(id??'').match(/^(T[1-6]-\d+):(before|after|single)$/);
 if(!m)return id;
 const phase={before:'活動前',after:'活動後',single:''}[m[2]];
 return topicDisplayName(m[1])+(phase?'（'+phase+'）':'');
}
export const semesters=['T1','T2','T3','T4','T5','T6','G'];
export function matchesStory(story,filters={}){
 const q=String(filters.query??'').trim().toLocaleLowerCase('zh-Hant');
 const semester=filters.semester??'',topic=filters.topic??'',pool=filters.pool??'';
 if(semester&&(semester==='G'?story.type!=='G':story.topicId?.split('-')[0]!==semester))return false;
 if(topic&&story.topicId!==topic)return false;
 if(pool&&story.poolId!==pool)return false;
 if(!q)return true;
 const fields=[story.storyId,story.title,story.topicId,story.poolId,
   ...Object.values(story.summary??{})].filter(Boolean);
 return fields.some(x=>String(x).toLocaleLowerCase('zh-Hant').includes(q));
}
export function filterStories(stories,filters){
 return stories.filter(story=>matchesStory(story,filters));
}
export function selectOptions(stories,field,parentFilter){
 const values=new Set(stories.filter(x=>!parentFilter||parentFilter(x)).map(x=>x[field]).filter(Boolean));
 return [...values].sort((a,b)=>a.localeCompare(b,'zh-Hant',{numeric:true}));
}
export function neighboringIds(stories,storyId){
 const i=stories.findIndex(s=>s.storyId===storyId);
 return {previous:i>0?stories[i-1].storyId:null,next:i>=0&&i<stories.length-1?stories[i+1].storyId:null};
}
export function sanitizeReaderPreferences(value={}){
 return {
  theme:['paper','light','dark'].includes(value.theme)?value.theme:'paper',
  size:Number.isFinite(Number(value.size))?Math.max(15,Math.min(25,Math.round(Number(value.size)))):18
 };
}
// This is strictly the legacy T/G index; P uses its versioned shared release.
const officialGId=/^G(?:000[1-9]|00[1-9]\d|0[1-9]\d{2}|1[0-6]\d{2}|17[0-4]\d|175[0-2])$/;
export function safeDetailPath(path){
 if(typeof path!=='string'||!/^stories\/(?:T[1-6]-\d+|G(?:000[1-9]|00[1-9]\d|0[1-9]\d{2}|1[0-6]\d{2}|17[0-4]\d|175[0-2]))\.json$/.test(path))
  throw Error('非法故事資料路徑');
 return path;
}
export function validateReaderIndex(index){
 if(index?.schemaVersion!==1||!Array.isArray(index.stories)||index.count!==index.stories.length)
  throw Error('故事索引格式不符');
 const ids=new Set();
 for(const story of index.stories){
  if((!officialGId.test(story.storyId??'')&&!/^(?:T[1-6]-\d+)$/.test(story.storyId??''))||ids.has(story.storyId))
   throw Error('故事索引ID重複或錯誤');
  ids.add(story.storyId);
  if(story.detail!=='stories/'+story.storyId+'.json')throw Error('故事資料路徑與ID不符');
  safeDetailPath(story.detail);
 }
 return index.stories;
}
export function validateReaderDetail(detail,summary){
 if(detail?.storyId===summary.storyId&&typeof detail.previewIssue==='string'&&typeof detail.sourceMarkdown==='string')return detail;
 const isG=detail?.type==='G'||officialGId.test(detail?.storyId??'');
 if(!detail||detail.storyId!==summary.storyId||!Array.isArray(detail.options)||detail.options.length!==4||
 !Array.isArray(detail.results)||detail.results.length!==(isG?4:8)||(!isG&&!detail.matrix))
  throw Error('故事資料不完整或ID不符');
 return detail;
}

/** Presentation-only parsing. Keep source Markdown and exported strings unchanged. */
export const READER_STATES=Object.freeze(['精神','熱忱','情緒','掌控']);
export const PLAYER_PERSONAL_CODES=Object.freeze(new Set('1-1 1-2 1-3 1-4 2-1 2-2 2-3 2-4 3-1 3-2 3-3 3-4 4-1 4-2 4-3 4-4 6-1 6-2 6-3 6-4 7-1 7-2 7-3 7-4 8-3 8-4 9-3 9-4 11-1 11-2'.split(' ')));
export function readerTechnicalTables(results=[],fourCodes=[]){
 const codes=new Set(),actors=new Set();
 const rows=(results||[]).map(result=>{
  const raw=String(result.deltas??'').trim(),deltaMap={};
  let valid=raw===''||raw==='無';
  if(raw&&raw!=='無'){
   valid=true;
   for(const piece of raw.split(/[;；]/).map(x=>x.trim()).filter(Boolean)){
    const match=piece.match(/^([a-z][a-z0-9_]*):(\d{1,2}-[1-4]):([+-]?\d+)$/);
    if(!match){valid=false;continue}
    const [,actor,code,d]=match,amount=Number(d);
    if(actor!=='teacher')actors.add(actor);
    codes.add(code);
    deltaMap[actor+':'+code]=(deltaMap[actor+':'+code]??0)+amount;
   }
  }
  const stateParts=String(result.playerStates??'').split(/[,，]/).map(x=>x.trim());
  const stateValues=stateParts.length===4&&stateParts.every(x=>/^[+-]?\d+$/.test(x))
    ?stateParts.map(Number):null;
  return {id:result.id,title:result.title||'',stateValues,deltaMap,deltaRaw:raw,deltaValid:valid};
 });
 const normalizedFourCodes=Array.isArray(fourCodes)?fourCodes.filter(Boolean):[];
 const playerCodes=normalizedFourCodes.filter(c=>PLAYER_PERSONAL_CODES.has(c));
 return {rows,actors:[...actors].sort(),codes:[...codes].sort((a,b)=>a.localeCompare(b,'en',{numeric:true})),fourCodes:normalizedFourCodes,playerCodes};
}
