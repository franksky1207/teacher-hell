/** Build the positive identity evidence from the exact published linear P pages. */
import {createHash} from 'node:crypto';
import {readFileSync,writeFileSync} from 'node:fs';
import {P_CAREER_STORIES} from '../src/runtime/p-career-catalog.generated.js';
import {P6_CAREER_STORIES} from '../src/runtime/p6-career-catalog.generated.js';
import {advanceStoryPerformance,createStoryPerformance} from '../src/runtime/story-performance.js';

const digest=bytes=>createHash('sha256').update(bytes).digest('hex');

export function presentedRoles(story){
 const state=createStoryPerformance(),roles=new Map(Object.entries(story.participants??{})),shown=new Set();
 for(const page of story.pages){
  const speaker=page.speaker??null;
  const presentation=page.presentation==='monologue'?'narration':page.presentation??(speaker===null?'narration':'dialogue');
  const projected=advanceStoryPerformance(state,{text:page.text,speaker,presentation,
   performance:Object.fromEntries(['enter','exit','expression','pose'].filter(key=>Object.hasOwn(page,key)).map(key=>[key,page[key]]))},roles);
  // A person may be bound without being identified. Only a named speaker on a
  // public page is positive evidence (onstage or via a supported remote form).
  if(presentation!=='narration'&&projected.text.trim()&&roles.get(projected.speaker)?.art?.kind==='student')
   shown.add(projected.speaker);
 }
 return [...shown].sort();
}

export function renderNotebookPPresentedRoles(){
 const seen=new Set(),rows=[];
 for(const entry of [...P_CAREER_STORIES,...P6_CAREER_STORIES]){
  const source=new URL('../content/events-v1/P/'+entry.category+'/'+entry.id+'.json',import.meta.url);
  const bytes=readFileSync(source),sha=digest(bytes),story=JSON.parse(bytes);
  if(seen.has(sha)||sha!==entry.sha256||story.id!==entry.id||story.category!==entry.category||
    story.kind!=='teacher-hell-p-story'||story.version!==1||story.pages.length!==entry.pageCount)
   throw Error('P 旁白人物證據來源不符：'+entry.id);
  seen.add(sha);
  const roles=presentedRoles(story);
  if(roles.some(role=>!Object.hasOwn(entry.participants,role)))throw Error('公開角色未見於正式 P 目錄：'+entry.id);
  if(roles.length)rows.push(' '+JSON.stringify(sha)+':Object.freeze('+JSON.stringify(roles)+')');
 }
 if(seen.size!==618)throw Error('P 人物證據來源不完整');
 return '/* Generated from the sealed P originals by scripts/generate-notebook-p-presented-roles.mjs. */\n'+
  'export const P_PRESENTED_ROLES=Object.freeze({\n'+rows.join(',\n')+'\n});\n';
}
if(process.argv[1]&&new URL(import.meta.url).pathname===process.argv[1]){
 const file=new URL('../web/notebook-p-presented-roles.generated.js',import.meta.url),body=renderNotebookPPresentedRoles();
 if(process.argv.includes('--check')){if(readFileSync(file,'utf8')!==body)throw Error('P 旁白人物證據未與正式來源同步');}
 else writeFileSync(file,body);
}
