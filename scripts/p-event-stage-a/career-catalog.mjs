/** Deterministic startup metadata for the V1 P scheduler. Story/evidence bytes remain authoritative. */
import {readFile, writeFile} from 'node:fs/promises';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
import {createHash} from 'node:crypto';
import {CAPS} from './taxonomy.mjs';
import {inputsFrom} from './release.mjs';

const root=fileURLToPath(new URL('../../',import.meta.url));
export const pCareerGeneratedPath=resolve(root,'src/runtime/p-career-catalog.generated.js');
const sha256=bytes=>createHash('sha256').update(bytes).digest('hex');
const read=path=>readFile(resolve(root,path),'utf8');
const P3_RANGES={
  上午:['morning'],下午:['afternoon'],晚上:['evening'],
  '上午～下午':['morning','afternoon'],'下午～晚上':['afternoon','evening'],全日:['morning','afternoon','evening']
};
function tableRows(md,category) {
  const rows=md.split('\n').map(line=>line.split('|').slice(1,-1).map(s=>s.trim())).filter(([id])=>id&&new RegExp('^'+category+'-\\d{3}$').test(id));
  if(rows.length!==CAPS[category]||new Set(rows.map(([id])=>id)).size!==rows.length) throw new RangeError('Incomplete authoritative '+category+' table');
  return new Map(rows.map(r=>[r[0],r]));
}
function p4Window(text) {
  if (text.startsWith('上午')) return 'morning';
  if (text==='午餐') return 'lunch';
  if (text==='午休') return 'noon';
  if (/結束前|(?:最後一科|最後考科)後|服務結束後|考後校內休息/.test(text)) return 'end';
  if (/考前|開始前|考務準備/.test(text)) return 'opening';
  if (/考科間休息/.test(text)) return 'between';
  if (/最後一科收卷/.test(text)) return 'end';
  if (/監考期間|收卷時|考務交接|校務空檔|自習休息|自習期間|自習空檔/.test(text)) return 'daytime';
  throw new RangeError('P4 scheduling window is not recognized: '+text);
}
export async function compilePCareerCatalog() {
  const p3=tableRows(await read('content/events-v1/P/P3/故事主題與摘要規劃.md'),'P3');
  const p4=tableRows(await read('content/events-v1/P/P4/故事主題與摘要規劃.md'),'P4');
  const counts={};
  const rows=[];
  for (const {bytes,evidence} of await inputsFrom(resolve(root,'content/events-v1/P'),'production')) {
    const story=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes));
    const {id,title,category,trigger,participants,teacherDelta,pages}=story;
    const sha=sha256(bytes);
    if (CAPS[category]===undefined||story.kind!=='teacher-hell-p-story'||story.version!==1||evidence.storyId!==id||evidence.storySha256!==sha) {
      throw new RangeError('Career source/evidence mismatch: '+id);
    }
    counts[category]=(counts[category]??0)+1;
    if (id!==category+'-'+String(counts[category]).padStart(3,'0')) throw new RangeError('Missing career story before '+id);
    const localRoles=Object.fromEntries(Object.entries(participants??{}).filter(([,p])=>p.art.kind==='student')
      .map(([role])=>[role,{art:{kind:'student'}}]));
    const row={id,title,category,sha256:sha,pageCount:pages.length,trigger,participants:localRoles};
    if (teacherDelta) {
      const values=['精神','熱忱','情緒','掌控'].map(k=>teacherDelta[k]), p4=category==='P4';
      if (!['P3','P4','P5'].includes(category)||Object.keys(teacherDelta).length!==4||
        values.some(n=>!Number.isInteger(n)||n< -1||n>(p4?2:4))||
        values.reduce((a,b)=>a+b,0)!==(p4?0:8)||
        (category==='P3'||p4)&&values.filter(n=>n===0).length>1) throw new RangeError('Invalid career teacher effect: '+id);
      row.teacherDelta=teacherDelta;
    } else if (['P3','P4','P5'].includes(category)) throw new RangeError('Missing career teacher effect: '+id);
    if (category==='P3') {
      const [, , , narrativeTime, summary]=p3.get(id)??[];
      const narrativeSlots=P3_RANGES[narrativeTime];
      if (!narrativeSlots||!summary) throw new RangeError('Missing P3 narrative metadata: '+id);
      if (trigger.poolRef==='spring-festival') row.summary=summary;
      else {
        if (trigger.slots?.[0]!==narrativeSlots[0]) throw new RangeError('P3 start conflicts with approved narrative window: '+id);
        row.narrativeSlots=narrativeSlots;
      }
    }
    if (category==='P4') row.window=p4Window(p4.get(id)?.[2]??'');
    rows.push(row);
  }
  for (const [category,cap] of Object.entries(CAPS)) if(counts[category]!==cap) throw new RangeError('Career corpus size differs: '+category);
  const sources={TG:'web/assets/zero-tg-day-lines.json',P1:'content/events-v1/P/P1/零事件旁白.json',P4:'content/events-v1/P/P4/零事件旁白.json'};
  const pools={};
  for (const [category,file] of Object.entries(sources)) {
    const source=await read(file), data=JSON.parse(source), ids=new Set();
    if (data.version!==1||data.category!==category||data.selection.mode!=='sequential-cycle') throw new RangeError('Invalid zero-event narration: '+file);
    pools[category]=data.pools.map(({id,lines,lineCount,grades,presentation,date})=>{
      if (ids.has(id)||!Array.isArray(lines)||lineCount!==lines.length||!lineCount||lines.some(s=>typeof s!=='string'||!s.trim())) throw new RangeError('Invalid zero-event narration pool: '+id);
      ids.add(id);
      return {id,lineCount,lines,grades,presentation,...date&&{date}};
    });
  }
  return {rows,pools};
}
export async function renderPCareerCatalog() {
  const {rows,pools}=await compilePCareerCatalog();
  return '/* Generated via scripts/p-event-stage-a/career-catalog.mjs; do not edit. */\n'+
    "import {freezeData} from '../calendar/civil.js';\n"+
    'export const P_CAREER_STORIES = freezeData([\n'+rows.map(row=>'  '+JSON.stringify(row)).join(',\n')+'\n]);\n'+
    'export const P_ZERO_POOLS = freezeData('+JSON.stringify(pools,null,2)+');\n';
}
if (process.argv[1]&&pathToFileURL(resolve(process.argv[1])).href===import.meta.url) {
  const data=await renderPCareerCatalog();
  if (process.argv.includes('--check')) {
    if (await readFile(pCareerGeneratedPath,'utf8')!==data) throw new Error('P career metadata is stale; regenerate the catalog after reviewing source/evidence.');
  } else await writeFile(pCareerGeneratedPath,data);
  console.log('P career catalog: 606 original sources, 606 evidence digests, 14 zero-event narration pools.');
}
