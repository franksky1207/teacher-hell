/** P art-preview only. The game/AVG catalog is never modified. */
export const groupsInOrder=['school','home','outside','leisure','travel','overseas','fieldtrip','graduation'];
const labels={school:'校園',graduation:'畢業旅行',home:'私人居家',outside:'一般校外',leisure:'休閒與娛樂',travel:'交通與國內旅遊',overseas:'海外旅遊'};
export const dimensions={desktop:[1920,1080],mobile:[1080,1920]};
export const imagePath=(d,filename)=>'web/assets/backgrounds/'+d+'/'+filename;
export const statuses={formal:'正式素材',approved:'候選測試（美術已核准，未接入）',candidate:'候選測試（未核准）',pending:'尚未製作'};
const season=new Set(['leisure-forest-trail','leisure-coast','leisure-park-path']);
const assert=(yes,msg)=>{if(!yes)throw Error(msg);};
export function parseRoster(markdown){
 const seen=new Set();
 const rows=markdown.split(/\r?\n/).filter(l=>/^\|\s*\d{2}\s*\|/.test(l)).map((line,index)=>{
  const [n,category,name,rawId,rawKey,rawVariant,rawFilename,usage,...extra]=line.trim().split('|').slice(1,-1).map(c=>c.trim());
  const unquote=s=>s?.replace(/^`([^`]+)`$/,'$1');
  const [id,key,variant,filename]=[rawId,rawKey,rawVariant,rawFilename].map(unquote);
  const group=id?.split('-')[0];
  const categoryParts=/^`([a-z]+)`\s+(.+)$/.exec(category);
  const label=categoryParts?.[2]??category;
  if(Number(n)>=51)assert(categoryParts?.[1]===group&&['school','graduation'].includes(group)&&variant==='day','Invalid P5 category or variant: '+line);
  else assert(!categoryParts,'Unexpected category tag in prior roster: '+line);
  assert(Number(n)===index+1&&name&&usage&&!extra.length&&labels[group]===label&&/^[a-z0-9-]+$/.test(id),'Invalid roster row: '+line);
  assert(['day','night','shared','winter'].includes(variant)&&key===group+':'+id.slice(group.length+1)&&filename===id+'-'+variant+'.webp','Invalid roster variant or mapping: '+line);
  assert(!seen.has(filename),'Duplicate roster variant: '+filename);seen.add(filename);
  if(variant==='winter')assert(season.has(id),'Unexpected winter variant: '+id);
  return {number:Number(n),id,group,label,name,key,variant,filename};
 });
 assert(rows.length>0&&[...season].every(id=>seen.has(id+'-winter.webp')),'Missing seasonal roster rows');
 return rows;
}
export function mergeCatalog(original,rows){
 const groups=structuredClone(original); const seen=new Map();
 for(const g of groups)for(const s of g.scenes){
  assert(!seen.has(s.id),'Duplicate main scene: '+s.id);seen.set(s.id,g.id);
  assert(new Set(s.variants).size===s.variants.length,'Duplicate main version: '+s.id);
 }
 for(const r of rows){
  if(r.variant==='winter')assert(original.some(g=>g.scenes.some(s=>s.id===r.id&&s.variants.includes('day'))),'Cannot attach winter to a missing main day scene: '+r.id);
  let g=groups.find(x=>x.id===r.group);
  if(!g){g={id:r.group,label:r.label,scenes:[]};groups.push(g);}
  assert(!seen.has(r.id)||seen.get(r.id)===r.group,'Scene group conflict: '+r.id);
  let s=g.scenes.find(x=>x.id===r.id);
  if(!s){s={id:r.id,label:r.name,variants:[]};g.scenes.push(s);seen.set(r.id,r.group);}
  if(!s.variants.includes(r.variant))s.variants.push(r.variant);
 }
 if(groups.find(g=>g.id==='home'))groups.find(g=>g.id==='home').label='私人居家';
 const cafe=groups.find(g=>g.id==='outside')?.scenes.find(s=>s.id==='outside-cafe');if(cafe)cafe.label='咖啡廳';
 for(const g of groups)for(const s of g.scenes)if(season.has(s.id)&&s.variants.includes('day')&&s.variants.includes('winter'))s.seasonal=true;
 assert(groups.length===groupsInOrder.length&&groups.every(g=>groupsInOrder.includes(g.id)),'Unexpected category tree');
 return groups.sort((a,b)=>groupsInOrder.indexOf(a.id)-groupsInOrder.indexOf(b.id));
}
export const entriesFor=groups=>groups.flatMap(g=>g.scenes.flatMap(s=>s.variants.map(variant=>({group:g.id,groupLabel:g.label,scene:s.id,sceneLabel:s.label,variant,filename:s.id+'-'+variant+'.webp',seasonal:s.seasonal===true}))));
export const labelFor=(e,labels)=>e.seasonal&&e.variant==='day'?'夏季':labels[e.variant]??e.variant;
