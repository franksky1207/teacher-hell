// Project only the approved parts of the 22-A document. The draft afterword
// (section 7) is intentionally not loadable as game or preview dialogue.
import {readFileSync,writeFileSync} from 'node:fs';
import {projectPhase20Rating,PHASE20_RATING_WEIGHTS} from '../src/runtime/phase20-rating.js';
const source=new URL('../docs/22-A-三年終局回憶與學生謝幕完整演出紀錄-20261212.md',import.meta.url);
const out=new URL('../web/ending-preview-copy.js',import.meta.url);
const text=readFileSync(source,'utf8');
function section(n){return text.split(new RegExp('^## '+n+'\\. .*$', 'm'))[1].split(/^## /m)[0].trim();}
const paragraphs=s=>s.trim().split(/\n\s*\n/u).map(x=>x.trim()).filter(Boolean);
const semesters=[...section(3).matchAll(/^### ([^\n]+)\n([\s\S]*?)(?=^### |(?![\s\S]))/gm)].map(([,title,body])=>({title,paragraphs:paragraphs(body)}));
const groups=[...section(4).matchAll(/^#### (第 (\d+) 組[^\n]*)\n背景：`([^\x60]+)`\n([\s\S]*?)(?=^### |^#### |(?![\s\S]))/gm)].map(([,title,n,background,body])=>({title,n:Number(n),background,paragraphs:paragraphs(body)}));
const scene=(n,title)=>{
 const raw=section(n), background=raw.match(/背景\*\*：`([^\x60]+)`/)?.[1];
 const body=paragraphs(raw).filter(p=>!p.startsWith('- ')&&!p.startsWith('**〔'));
 if(!background||!body.length)throw Error('Ending scene source missing');
 return {title,background,paragraphs:body};
};
if(semesters.length!==6||groups.length!==22||groups.some((g,i)=>g.n!==i+1||!g.paragraphs.length))throw Error('Ending narration source incomplete');
const copy={semesters,groups,ceremony:scene(5,'畢業典禮回憶'),classroom:scene(6,'最後的空教室')};
const ratings=JSON.parse(readFileSync(new URL('../simulation/phase21f/formal-pair-results.json',import.meta.url),'utf8')).lanes
 .filter(row=>row.outcome==='complete'&&row.proof?.completionDate==='2029-06-29').map(({proof,difficulty})=>{
  const r=projectPhase20Rating({version:1,opening:proof.opening,terminal:proof.terminal});
  const breakdown=Object.entries(PHASE20_RATING_WEIGHTS).map(([key,w],i)=>({label:['教師專業能力','教師身心狀態','班級經營成果','師生與親師關係'][i],score:r.components[key],weight:Math.round(w*100)}));
  return {difficulty,terminal:{date:proof.completionDate,status:r.status,score:r.score,grade:r.grade,breakdown,ending:''}};
 });
if(ratings.length!==2)throw Error('Missing real formal numeric proofs');
const result='// Generated from the approved 22-A document by scripts/phase22-ending-preview.mjs.\nexport const ENDING_PREVIEW_COPY='+JSON.stringify(copy,null,2)+';\nexport const ENDING_RATING_PREVIEWS='+JSON.stringify(ratings,null,2)+';\n';
if(process.argv.includes('--check')){
 if(readFileSync(out,'utf8')!==result)throw Error('Ending preview differs from the approved document');
}else writeFileSync(out,result);
