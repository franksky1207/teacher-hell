// Shared browser fetch contract for AVG and reader. TG release/paths are independent.
const hash=/^[a-f0-9]{64}$/;
const commit=/^[a-f0-9]{40}$/;
const key=/^[A-Za-z0-9][A-Za-z0-9:_-]*$/;
const categories=['P1','P2','P3','P4','P5','P6'];
const cap=[243,63,87,111,102,12];
const object=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
export function allowSyntheticP(location=globalThis.location) {
  return !!location&&['localhost','127.0.0.1','[::1]'].includes(location.hostname)&&
    new URLSearchParams(location.search).get('p-test')==='1';
}
const need=(ok,message)=>{if(!ok)throw new Error('P 故事：'+message);};
function pId(id,category,mode) {
  const i=categories.indexOf(category);
  if(i<0||typeof id!=='string')return false;
  if(mode==='synthetic-test')return new RegExp('^test:'+category.toLowerCase()+':[a-z0-9]+(?:-[a-z0-9]+)*$').test(id);
  const m=/^(P[1-6])-(\d{3})$/.exec(id);
  return !!m&&m[1]===category&&Number(m[2])>=1&&Number(m[2])<=cap[i];
}
function requiredKey(s){ return typeof s==='string'&&key.test(s); }
const utf8=new TextEncoder();
const hex=buf=>Array.from(new Uint8Array(buf),x=>x.toString(16).padStart(2,'0')).join('');
const digest=async bytes=>hex(await globalThis.crypto.subtle.digest('SHA-256',bytes));
const label=x=>typeof x==='string'&&!!x.trim();
const readJSON=bytes=>JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes));
export function validatePIndex(index,{allowSynthetic=false}={}) {
  need(object(index)&&index.kind==='teacher-hell-p-release'&&index.version===1&&
    (index.mode==='production'||index.mode==='synthetic-test'&&allowSynthetic)&&hash.test(index.releaseId)&&commit.test(index.sourceCommit)&&
      commit.test(index.backgroundCommit)&&commit.test(index.assetCommit),
  '索引格式或發行模式不支援');
  need(Array.isArray(index.groups)&&[5,6].includes(index.groups.length)&&Array.isArray(index.stories),'缺分類或故事清單');
  const pools=new Set(), seen=new Set();
  const choice=(x)=>object(x)&&requiredKey(x.id)&&label(x.label);
  for(const [i,section] of index.groups.entries()){
    need(object(section)&&section.category===categories[i]&&label(section.label)&&Array.isArray(section.groups),'類別次序不正確');
    const groupIds=new Set();
    for(const g of section.groups){
      need(choice(g)&&Array.isArray(g.topics)&&!groupIds.has(g.id),'無效分類');
      groupIds.add(g.id);
      for(const t of g.topics){
        need(choice(t),'無效主題');
        const id=JSON.stringify([section.category,g.id,t.id]);
        need(!pools.has(id),'重複主題'); pools.add(id);
      }
    }
  }
  for(const row of index.stories){
    need(object(row)&&pId(row.id,row.category,index.mode)&&!seen.has(row.id)&&label(row.title)&&
      pools.has(JSON.stringify([row.category,row.groupId,row.topicId]))&&typeof row.sha256==='string'&&hash.test(row.sha256)&&
      row.file===storyFile(row.id,row.sha256),'故事索引項目或路徑不合契約');
    if(row.category==='P6'&&index.mode==='production'){
      const week=Math.ceil(Number(row.id.slice(3))/3);
      need(row.groupId==='after-graduation'&&row.topicId==='week-'+week,'P6 故事與週別不符');
    }
    seen.add(row.id);
  }
  return index;
}
export function storyFile(id,sha256){return 'story/'+id.replaceAll(':','_')+'.'+sha256+'.json';}

export async function loadPRelease(baseURL,{allowSynthetic=false,fetcher=globalThis.fetch}={}) {
  const base=new URL(baseURL,globalThis.location?.href);
  need(base.pathname.endsWith('/')&&!base.search&&!base.hash,'無效資料目錄');
  const r=await fetcher(new URL('index.json',base),{cache:'no-store'});
  need(r.ok,'無法取得索引（'+r.status+'）');
  const index=readJSON(await r.arrayBuffer());
  validatePIndex(index,{allowSynthetic});
  const {releaseId,...unsigned}=index;
  need(await digest(utf8.encode(JSON.stringify(unsigned)))===releaseId,'索引版本不一致');
  return {...index,baseURL:base.href,fetcher};
}
export async function loadPStory(release,row){
  const listed=release.stories.find(item=>item.id===row.id);
  need(listed&&listed.file===row.file&&listed.sha256===row.sha256,'故事不在此次固定索引');
  need(listed.file===storyFile(listed.id,listed.sha256),'故事相對路徑不一致');
  const r=await (release.fetcher??globalThis.fetch)(new URL(listed.file,release.baseURL));
  need(r.ok,'無法取得固定版本故事（'+r.status+'）');
  const bytes=await r.arrayBuffer();
  need(await digest(bytes)===listed.sha256,'故事內容雜湊錯誤，未顯示混版內容');
  const story=readJSON(bytes);
  need(object(story)&&story.kind==='teacher-hell-p-story'&&story.version===1&&story.id===listed.id&&
    story.category===listed.category&&story.title===listed.title&&story.classification?.groupId===listed.groupId&&
    story.classification?.topicId===listed.topicId&&Array.isArray(story.pages)&&story.pages.length>0&&
    story.pages.every(p=>object(p)&&label(p.text)),'詳細故事和索引不相符');
  return story;
}
