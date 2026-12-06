import { readFileSync } from 'node:fs';
import { calendarDay, gradeAt } from '../../src/calendar/calendar.js';

const read = filename => readFileSync(new URL('../../docs/story-production-v1/' + filename, import.meta.url), 'utf8');
export const CAPS = Object.freeze({P1:243,P2:63,P3:87,P4:80,P5:102});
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
function p4Groups() {
  // Names from the P4 dedicated rules and the detailed calendar qualification table.
  const base=[topic('regular-exam','段考'),topic('parents','家長日')];
  const senior=[...base,topic('graduation-exam','畢業考'),topic('grade3-saturday','高三週六自習'),
    topic('mock-gsat','學測模考'),topic('mock-subject','分科模考'),topic('formal-gsat','正式學測'),topic('gsat-eve','學測考前放假')];
  return [group('grade-1','高一',base,16),group('grade-2','高二',base,16),group('grade-3','高三',senior,48)];
}
export function planTaxonomy() {
  // Read the four dedicated rules too. Refuse silent drift instead of minting substitute pools.
  for(const [c,n,anchors] of [
    ['P2',63,['寒假 30','暑假 33']], ['P3',87,['春節 54','其他節日 33']], ['P4',80,['高一 16','高二 16','高三 48']], ['P5',102,['34 天','29 小類']]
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
    {category:'P5',label:'校園活動',groups:p5Groups()}
  ];
}
export function classificationIn(taxonomy, category, {groupId, topicId}) {
  const group=taxonomy.find(row=>row.category===category)?.groups.find(g=>g.id===groupId);
  const topic=group?.topics.find(t=>t.id===topicId);
  if(!topic)throw new RangeError('classification: not in the P planning/calendar index');
  return {group,topic};
}
