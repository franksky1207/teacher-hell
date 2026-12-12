import { readFileSync } from 'node:fs';
import { calendarDay, gradeAt } from '../../src/calendar/calendar.js';
import { datesBetween } from '../../src/calendar/civil.js';
import { p4CalendarPool } from '../../src/runtime/p-career.js';

const read = filename => readFileSync(new URL('../../docs/story-production-v1/' + filename, import.meta.url), 'utf8');
// CAPS is the frozen P1–P5 career/publication scope; P6 is opt-in preview only.
export const CAPS = Object.freeze({P1:243,P2:63,P3:87,P4:111,P5:102});
export const PREVIEW_CAPS = Object.freeze({...CAPS,P6:12});
const trim = s => s.trim();
function group(id,label,topics,quota) { return {id,label,topics,...(quota===undefined?{}:{quota})}; }
function topic(id,label,quota,extra={}) {return {id,label,...(quota===undefined?{}:{quota}),...extra};}
function p1Groups() {
  const groups=[];
  for (const row of read('P1事件.md').split('\n')) {
    const columns=row.split('|').slice(1,-1).map(trim);
    if(columns.length!==4||!/^\d{2}$/.test(columns[1])||!/^\d+$/.test(columns[3]))continue;
    if(columns[0])groups.push(group('g'+(groups.length+1),columns[0],[]));
    groups.at(-1).topics.push(topic(columns[1],columns[2],Number(columns[3])));
  }
  if(groups.length!==8||groups.flatMap(x=>x.topics).length!==25||groups.flatMap(x=>x.topics).reduce((n,x)=>n+x.quota,0)!==CAPS.P1)
    throw new Error('P1 authoritative planning table does not match 8/25/243');
  return groups;
}
const activityNames={
  'teachers-day':'教師節活動',halloween:'萬聖節活動','japan-visit':'日本學校參訪','field-trip':'校外教學',
  sports:'運動會',anniversary:'校慶',christmas:'聖誕晚會',clubs:'社團成果發表','university-fair':'大學博覽會',
  'class-song':'班呼／校歌比賽',fair:'園遊會','english-song':'英文歌曲比賽',
  'graduation-trip-1':'畢業旅行','graduation-trip-2':'畢業旅行','graduation-trip-3':'畢業旅行',graduation:'畢業典禮'
};
function p5Groups() {
  // Calendar keys are display/eligibility references, not new design pools.
  const groups=new Map(), allDates=new Set();
  for(let d=new Date('2026-07-20T00:00:00Z');d<=new Date('2029-06-01T00:00:00Z');d.setUTCDate(d.getUTCDate()+1)) {
    const date=d.toISOString().slice(0,10), grade=gradeAt(date,2026);
    for(const a of calendarDay(date,grade).activities) {
      if(!Object.hasOwn(activityNames,a.kind))continue;
      const key=a.kind.startsWith('graduation-trip-')?'graduation-trip':a.kind;
      if(!groups.has(key))groups.set(key,group(key,activityNames[a.kind],[]));
      const g=groups.get(key);
      const id=a.id;
      const known=g.topics.find(t=>t.id===id);
      if(known){known.dates.push(date);known.quota+=3;}
      else g.topics.push(topic(id,activityNames[a.kind]+'｜'+date,3,{dates:[date],grades:[grade]}));
      allDates.add(date);
    }
  }
  const out=[...groups.values()];
  if(allDates.size!==34||out.flatMap(g=>g.topics).reduce((n,t)=>n+t.quota,0)!==CAPS.P5)
    throw new Error('P5 calendar references no longer reconcile with 34 dates / 102 drafts');
  return out;
}
// Approved summary pool IDs and counts; dates and ID membership are checked against the source on each compile.
const P4_POOLS=[
  {
    "g": "高一",
    "label": "段考",
    "id": "regular-exam",
    "grade": 1,
    "quota": 10,
    "n": 8
  },
  {
    "g": "高二",
    "label": "段考",
    "id": "regular-exam",
    "grade": 2,
    "quota": 10,
    "n": 8
  },
  {
    "g": "高三",
    "label": "段考",
    "id": "regular-exam",
    "grade": 3,
    "quota": 7,
    "n": 6
  },
  {
    "g": "高一",
    "label": "期末考",
    "id": "final-exam",
    "grade": 1,
    "quota": 7,
    "n": 6
  },
  {
    "g": "高二",
    "label": "期末考",
    "id": "final-exam",
    "grade": 2,
    "quota": 7,
    "n": 6
  },
  {
    "g": "高三",
    "label": "期末考",
    "id": "final-exam",
    "grade": 3,
    "quota": 3,
    "n": 2
  },
  {
    "g": "高三",
    "label": "畢業考",
    "id": "graduation-exam",
    "grade": 3,
    "quota": 6,
    "n": 2
  },
  {
    "g": "高一",
    "label": "家長日",
    "id": "parents",
    "grade": 1,
    "quota": 6,
    "n": 2
  },
  {
    "g": "高二",
    "label": "家長日",
    "id": "parents",
    "grade": 2,
    "quota": 6,
    "n": 2
  },
  {
    "g": "高三",
    "label": "家長日",
    "id": "parents",
    "grade": 3,
    "quota": 6,
    "n": 2
  },
  {
    "g": "高三",
    "label": "週六自習",
    "id": "grade3-saturday",
    "grade": 3,
    "quota": 23,
    "n": 22
  },
  {
    "g": "高三",
    "label": "學測模考",
    "id": "mock-gsat",
    "grade": 3,
    "quota": 8,
    "n": 8
  },
  {
    "g": "高三",
    "label": "分科模考",
    "id": "mock-subject",
    "grade": 3,
    "quota": 2,
    "n": 2
  },
  {
    "g": "高三",
    "label": "學測考前放假",
    "id": "gsat-eve",
    "grade": 3,
    "quota": 1,
    "n": 1
  },
  {
    "g": "高三",
    "label": "學測第一天",
    "id": "formal-gsat-day1",
    "grade": 3,
    "quota": 3,
    "n": 1
  },
  {
    "g": "高三",
    "label": "學測第二天",
    "id": "formal-gsat-day2",
    "grade": 3,
    "quota": 3,
    "n": 1
  },
  {
    "g": "高三",
    "label": "學測第三天",
    "id": "formal-gsat-day3",
    "grade": 3,
    "quota": 3,
    "n": 1
  }
];
function p4SummaryDates(line) {
  let year,month; const dates=[];
  for(const part of line.replace(/^適用日期：/,'').replace(/（上午）。?$|。$/g,'').split(/[、；]/)){
    const m=/^(?:(\d{4})-)?(?:(\d{2})-)?(\d{2})(?:～(\d{2}))?$/.exec(part);
    if(!m)throw new Error('P4 invalid date token: '+part);
    year=m[1]??year;month=m[2]??month;
    for(let d=Number(m[3]);d<=Number(m[4]??m[3]);d++)dates.push(year+'-'+month+'-'+String(d).padStart(2,'0'));
  }
  return dates;
}
function p4Groups() {
  const source=readFileSync(new URL('../../content/events-v1/P/P4/故事主題與摘要規劃.md',import.meta.url),'utf8');
  const groups=[group('grade-1','高一',[],23),group('grade-2','高二',[],23),group('grade-3','高三',[],65)];
  const allDates=new Set(),allIds=new Set(),calendarDates=new Map();
  for(let d=new Date('2026-07-20T00:00:00Z');d<=new Date('2029-06-01T00:00:00Z');d.setUTCDate(d.getUTCDate()+1)){
    const date=d.toISOString().slice(0,10),grade=gradeAt(date,2026),id=p4CalendarPool(calendarDay(date,grade),grade);
    if(id){const key=grade+'/'+id;const list=calendarDates.get(key)??[];list.push(date);calendarDates.set(key,list);}
  }
  for(const {g,label,id,grade,quota,n} of P4_POOLS){
    const heading='## '+g+'｜'+label+'（'+quota+' 篇）';
    const section=source.split(heading+'\n')[1]?.split('\n## ')[0];
    if(!section)throw new Error('P4 missing approved summary pool: '+heading);
    const dates=p4SummaryDates(section.split('\n').find(l=>l.startsWith('適用日期：'))??'');
    const storyIds=section.split('\n').map(l=>/^\|\s*(P4-\d{3})\s*\|/.exec(l)?.[1]).filter(Boolean);
    const expected=calendarDates.get(grade+'/'+id)??[];
    if(dates.length!==n||JSON.stringify(dates)!==JSON.stringify(expected)||storyIds.length!==quota)
      throw new Error('P4 approved summary/calendar mismatch: '+heading);
    for(const date of dates){if(allDates.has(date))throw new Error('P4 overlapping date: '+date);allDates.add(date);}
    for(const storyId of storyIds){if(allIds.has(storyId))throw new Error('P4 duplicate ID: '+storyId);allIds.add(storyId);}
    groups[grade-1].topics.push(topic(id,label,quota,{dates,grades:[grade],storyIds}));
  }
  if(calendarDates.size!==17||allDates.size!==80||allIds.size!==CAPS.P4||
     groups.some(g=>g.topics.reduce((n,t)=>n+t.quota,0)!==g.quota)||
     Array.from({length:CAPS.P4},(_,i)=>'P4-'+String(i+1).padStart(3,'0')).some(id=>!allIds.has(id)))
    throw new Error('P4 authoritative planning mismatch: 17 pools / 80 days / 111 stories');
  return groups;
}
export function p4PoolForDate(taxonomy,date,grade) {
  const g=taxonomy.find(s=>s.category==='P4')?.groups.find(g=>g.id==='grade-'+grade);
  const t=g?.topics.find(t=>t.dates.includes(date));
  return t?{groupId:g.id,topicId:t.id}:null;
}
function p6Groups() {
  const summary=readFileSync(new URL('../../content/events-v1/P/P6/故事主題與摘要規劃.md',import.meta.url),'utf8');
  const rows=summary.split('## 二、四週主題與故事索引\n')[1]?.split('\n## ')[0].split('\n')??[];
  const pools=[];
  for(const row of rows) {
    const cells=row.split('|').slice(1,-1).map(trim);
    if(cells.length!==4||!/^P6-\d{3}$/.test(cells[2]))continue;
    const [,start,end]=/(\d{2}\/\d{2})～(\d{2}\/\d{2})/.exec(cells[0])??[];
    if(start&&end){
      const dates=datesBetween('2029-'+start.replace('/','-'),'2029-'+end.replace('/','-'));
      pools.push(topic('week-'+(pools.length+1),cells[0],3,{dates,storyIds:[],titles:{}}));
    }
    const pool=pools.at(-1);
    if(!pool||!cells[3])throw new Error('P6 approved summary has a missing week or title: '+cells[2]);
    pool.storyIds.push(cells[2]);
    pool.titles[cells[2]]=cells[3];
  }
  const ids=pools.flatMap(pool=>pool.storyIds), dates=pools.flatMap(pool=>pool.dates);
  if(pools.length!==4||pools.some(pool=>pool.storyIds.length!==3||pool.dates.length!==7)||
    ids.length!==PREVIEW_CAPS.P6||ids.some((id,i)=>id!=='P6-'+String(i+1).padStart(3,'0'))||
    JSON.stringify(dates)!==JSON.stringify(datesBetween('2029-06-02','2029-06-29')))
    throw new Error('P6 approved summary must cover four exact H4 weeks, each with three fixed IDs');
  return [group('after-graduation','畢業後生活事件',pools,PREVIEW_CAPS.P6)];
}
export function planTaxonomy({includeP6=false}={}) {
  // Read the four dedicated rules too. Refuse silent drift instead of minting substitute pools.
  for(const [c,n,anchors] of [
    ['P2',63,['寒假 30','暑假 33']], ['P3',87,['春節 54','其他節日 33']], ['P4',111,['17 個獨立抽選池','80 個適用日']], ['P5',102,['34 天','29 小類']]
  ]) {
    const source=read(c+'事件.md');
    if(!source.includes(n+' 篇')||!anchors.every(a=>source.includes(a)))throw new Error('Planning authority changed: '+c);
  }
  return [
    {category:'P1',label:'一般休假',groups:p1Groups()},
    {category:'P2',label:'一般寒暑假',groups:[group('winter','寒假',[topic('winter','寒假',30)],30),group('summer','暑假',[topic('summer','暑假',33)],33)]},
    {category:'P3',label:'特定節日與春節',groups:[
      group('festival','特定節日本日',[topic('mid-autumn','中秋節'),topic('teachers-day','教師節'),topic('new-year','元旦'),topic('dragon-boat','端午節')],33),
      group('spring-festival','春節',[topic('spring-festival','除夕至初五',54)],54)
    ]},
    {category:'P4',label:'考試、家長日、週六自習等',groups:p4Groups()},
    {category:'P5',label:'校園活動',groups:p5Groups()},
    ...(includeP6?[{category:'P6',label:'畢業後生活事件',groups:p6Groups()}]:[])
  ];
}
export function classificationIn(taxonomy, category, {groupId, topicId}) {
  const group=taxonomy.find(row=>row.category===category)?.groups.find(g=>g.id===groupId);
  const topic=group?.topics.find(t=>t.id===topicId);
  if(!topic)throw new RangeError('classification: not in the P planning/calendar index');
  return {group,topic};
}
