import hashlib,json,pathlib,re,sys
if len(sys.argv)!=4:
    raise SystemExit('Usage: build.py PAGES_ROOT SOURCE_CONTRACT_JSON NEW_OVERLAY_ROOT')
r,contract_path,o=map(pathlib.Path,sys.argv[1:]); o=o/'stories'
templates=pathlib.Path(__file__).parent
o.mkdir(parents=True,exist_ok=True)
if any(o.iterdir()):raise SystemExit('Output stories directory must be new')
def read(p):return (r/p).read_text()
def sha(b):return hashlib.sha256(b).hexdigest()
def out(p,v): (o/p).write_bytes(v.encode() if isinstance(v,str) else v)
common=(r/'three-page-release.json').read_bytes(); C=json.loads(common)
base=(r/'stories/data/index.json').read_bytes(); delta=(r/'stories/formal-data/index.json').read_bytes()
assert sha(base)==C['tgBaseIndexSHA256'] and sha(delta)==C['tgIndexSHA256']
old=json.loads(base); config=json.loads(delta); rows=[config['overrides'].get(x['storyId'],x) for x in old['stories']]
compact_separators={'ensure_ascii':False,'separators':(',',':')}
def compact(value):return json.dumps(value,**compact_separators).encode()
assert sha(compact(rows))==config['catalogRecordsSHA256']
contract=json.loads(contract_path.read_bytes())
m={x['id']:x for x in contract['stories'] if x['kind'] in ('T','G')}
assert len(m)==len(rows)==2400
assert sha(compact([[x['storyId'],m[x['storyId']]['sha256']] for x in rows]))==C['tgCatalogPinsSHA256']
dirs=sorted(set(x['path'].rsplit('/',1)[0] for x in m.values()))
columns=['storyId','title','topicId','poolId','seedId']
rec={'schema':1,'sourceCommit':C['sourceCommit'],'releaseId':C['releaseId'],'sourceBranch':config['sourceBranch'],'count':2400,'warnings':config['warnings'],'dirs':dirs,
'rows':[[*(x[k] for k in columns),dirs.index(m[x['storyId']]['path'].rsplit('/',1)[0]),m[x['storyId']]['sha256']] for x in rows]}
payload=compact(rec)
data_hash=sha(payload)
out('reader-index-'+data_hash[:16]+'.json',payload)
conf=compact({'releaseId':C['releaseId'],'sourceCommit':C['sourceCommit'],'commonSHA256':sha(common),'indexSHA256':data_hash,'pIndexSHA256':C['pIndexSHA256'],'tgBaseIndexSHA256':C['tgBaseIndexSHA256'],'tgIndexSHA256':C['tgIndexSHA256']}).decode()
for n in ('reader-fast-data.js','reader-fast-entry.js'):
 s=(templates/n).read_text().replace('/*RELEASE-CONFIG*/null',conf)
 out(n,s)
s=read('stories/reader.js')
def replace(a,b):
 global s
 assert s.count(a)==1,a
 s=s.replace(a,b)
replace("import {loadPinnedStoryDetail,loadPinnedStoryIndex} from '../preview/web/pinned-tg-story.js';","import {loadFastStory,loadFastIndex,loadFastSummaries,loadPinnedPResponse} from './reader-fast-data.js';")
replace('loadPinnedStoryDetail({...record,sourceCommit:state.sourceCommit,sourceBranch:state.sourceBranch,sourceMode:state.sourceMode},PREVIEW_BASE)','loadFastStory(record,PREVIEW_BASE)')
replace("const index=await loadPinnedStoryIndex(new URL('./formal-data/',import.meta.url));","const index=await loadFastIndex();")
replace(" if(index.sourceMode!=='sha256-pinned-markdown')throw Error('缺少正式原稿來源版本');\n state.sourceMode=index.sourceMode;","")
replace("const state={previewSubject:","const LIST_SIZE=60;\nconst state={listPage:0,byId:new Map(),summaryStatus:'idle',previewSubject:")
replace(" state.all=validateReaderIndex(index);"," state.all=validateReaderIndex(index);\n state.byId=new Map(state.all.map(row=>[row.storyId,row]));\n document.documentElement.dataset.releaseId=index.releaseId;")
replace(" const first=state.all.find(x=>x.storyId===fromHash)?.storyId||"," if(isPHash(initialReaderHash)){setStatus('請從目錄選擇 T／G 故事。');return;}\n const first=state.all.find(x=>x.storyId===fromHash)?.storyId||")
replace(" state.selected=id;\n updateSelectionInList();"," state.selected=id;\n const at=state.filtered.findIndex(row=>row.storyId===id);\n if(at>=0&&Math.floor(at/LIST_SIZE)!==state.listPage){state.listPage=Math.floor(at/LIST_SIZE);drawList();}\n else updateSelectionInList();")
replace(" button.type='button';"," button.type='button';\n button.dataset.storyId=record.storyId;")
replace(" for(const record of state.filtered)fragment.append(storyButton(record));", """ const total=Math.max(1,Math.ceil(state.filtered.length/LIST_SIZE));
 state.listPage=Math.max(0,Math.min(total-1,state.listPage));
 const start=state.listPage*LIST_SIZE;
 for(const record of state.filtered.slice(start,start+LIST_SIZE))fragment.append(storyButton(record));
 $('tg-list-previous').disabled=state.listPage===0;
 $('tg-list-next').disabled=state.listPage>=total-1;
 setText('tg-list-page',(state.listPage+1)+' / '+total);""")
replace(" setText('list-meta','符合條件 '+state.filtered.length+' 篇');"," setText('list-meta','符合條件 '+state.filtered.length+' 篇'+(state.filters.query&&state.summaryStatus==='loading'?'，正在搜尋摘要…':state.filters.query&&state.summaryStatus==='error'?'，摘要暫時無法讀取，再輸入可重試':''));")
replace("button,i)=>\n  button.setAttribute('aria-current',String(state.filtered[i]?.storyId===state.selected))","button)=>\n  button.setAttribute('aria-current',String(button.dataset.storyId===state.selected))")
replace("$('search').addEventListener('input',e=>{state.filters.query=e.target.value;syncFilters()});","""$('search').addEventListener('input',e=>{state.filters.query=e.target.value;state.listPage=0;void ensureSummaries();syncFilters();});
async function ensureSummaries(){
 if(!state.filters.query.trim()||!['idle','error'].includes(state.summaryStatus))return;
 state.summaryStatus='loading';
 try{
  const full=await loadFastSummaries();
  for(const row of full){
   const current=state.byId.get(row.storyId);
   if(current)current.summary=row.summary;
  }
  state.summaryStatus='ready';
 }catch(error){state.summaryStatus='error';}
 syncFilters();
}
for(const [id,op] of [['tg-list-previous',-1],['tg-list-next',1]])$(id).addEventListener('click',()=>{
 state.listPage+=op;drawList();
 $('story-list').firstElementChild?.focus();
});""")
replace(" state.filters.semester=e.target.value;", " state.listPage=0;state.filters.semester=e.target.value;")
replace(" state.filters.topic=e.target.value;", " state.listPage=0;state.filters.topic=e.target.value;")
replace("state.filters.pool=e.target.value;syncFilters()","state.listPage=0;state.filters.pool=e.target.value;syncFilters()")
replace(" state.filters={query:'',semester:'',topic:'',pool:''};"," state.listPage=0;state.filters={query:'',semester:'',topic:'',pool:''};")
a=s.index('// Optional, separately versioned P library.')
s=s[:a]+"""// Load the independent P index only when the reader is opened on P.
function isPHash(hash){return /^#P[1-6]-\\d{3}$/.test(hash);}
let pLoading=null;
$('reader-mode').hidden=false;
function openP(hash){
 if(!pLoading)pLoading=import('./p-reader-fast.js').then(({bootPReader})=>bootPReader({
  renderText:text=>renderStoryText(text,state.previewSubject),mobileClose,
  currentTGId:()=>state.selected,initialHash:hash,openImmediately:true,fetcher:loadPinnedPResponse
 })).catch(e=>{pLoading=null;setStatus('無法載入 P 事件：'+e.message+'。可再次點選 P 事件。',{error:true});});
 return pLoading;
}
$('reader-mode-p').addEventListener('click',()=>{if(!pLoading)void openP('');});
if(isPHash(initialReaderHash))void openP(initialReaderHash);
window.addEventListener('hashchange',()=>{if(isPHash(location.hash)&&!pLoading)void openP(location.hash);});
"""
out('reader-fast.js',s)
ps=read('stories/p-reader.js').replace('initialHash=location.hash})','initialHash=location.hash,openImmediately=false,fetcher})').replace("{allowSynthetic:allowSyntheticP()}","{allowSynthetic:allowSyntheticP(),fetcher}").replace('if(direct)changeMode(true,direct);','if(direct||openImmediately)changeMode(true,direct);')
out('p-reader-fast.js',ps)
html=read('stories/index.html')
html=html.replace('src="./release-entry-'+C['releaseId'][:16]+'.js"','src="./reader-fast-entry.js?v='+data_hash[:16]+'"')
a='<div id="story-list" class="story-list" role="list" data-tg-reader></div>'
assert html.count(a)==1
html=html.replace(a,a+'''\n        <div class="p-pagination" data-tg-reader aria-label="T／G 故事清單分頁"><button type="button" id="tg-list-previous" disabled>上一頁</button><span id="tg-list-page">1 / 1</span><button type="button" id="tg-list-next" disabled>下一頁</button></div>''')
out('index.html',html)
print(json.dumps({'count':len(rows),'compactBytes':len(payload),'originalBytes':len(base),'indexSHA256':data_hash}))
