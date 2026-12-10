import json,sys,hashlib
from pathlib import Path
root=Path(sys.argv[1])
def edit(p, fn):
 f=root/p;b=fn(f.read_text());f.unlink();f.write_text(b)
def replace(p,src,new):
 def x(s):
  assert s.count(src)==1,(p,src)
  return s.replace(src,new)
 edit(p,x)
folder=root/'stories/formal-data';folder.mkdir()
old=root/'stories/data/index.json';idx=json.loads(old.read_bytes());old.unlink()
idx['sourceMode']='sha256-pinned-markdown'
p=folder/'index.json';p.write_text(json.dumps(idx,ensure_ascii=False,separators=(',',':')))
common=root/'three-page-release.json'; data=json.loads(common.read_bytes())
data['tgIndexSHA256']=hashlib.sha256(p.read_bytes()).hexdigest(); data['tgDetailMode']='sha256-pinned-markdown'
common.unlink();common.write_text(json.dumps(data,ensure_ascii=False,indent=2)+'\n')
for x in ('stories','studio','preview'):
 replace(x+'/candidate-entry.js','../stories/data/index.json','../stories/formal-data/index.json')
replace('preview/web/studio.js',"const local=new URL('data/',storyReaderUrl);","const local=new URL('formal-data/',storyReaderUrl);")
adapter="""import {loadTGCareerManuscript,tgCareerStory} from '../src/runtime/tg-career-catalog.js';
import {parseReaderStory,readStoryMetadata,readerRecord} from '../src/runtime/story-manuscript.js';

const sha256=async bytes=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),n=>n.toString(16).padStart(2,'0')).join('');
export async function loadPinnedStoryDetail(summary,previewBase,{fetcher=fetch}={}){
 const meta=tgCareerStory(summary.storyId);
 if(!meta||summary.sourceMode!=='sha256-pinned-markdown'||meta.sha256!==summary.sourceSHA256)throw Error('正式故事索引與目錄不同版本');
 const md=await loadTGCareerManuscript(meta.id,{sha256, async readBytes(path){
  const url=new URL(path,previewBase);url.searchParams.set('sha256',meta.sha256);
  const r=await fetcher(url,{cache:'no-store',mode:'same-origin',redirect:'error'});
  if(!r.ok)throw Error('無法取得正式原稿（'+r.status+'）');
  return new Uint8Array(await r.arrayBuffer());
 }});
 const entry=readStoryMetadata(md,meta.id,meta.sourcePath);
 if(entry.declaredId!==meta.id||entry.type!==meta.type||entry.seedId!==meta.seedId)throw Error('正式故事基本資料不符');
 const stamp={sourceCommit:summary.sourceCommit,sourceBranch:summary.sourceBranch};
 try{return {...parseReaderStory(md,entry),...stamp};}
 catch(error){
  if(entry.type==='G')throw error;
  return {...readerRecord(entry),sourceMarkdown:md,previewIssue:error.message,...stamp};
 }
}
"""
# The index additionally pins each story hash rather than trusting only the browser catalog.
contract=json.loads((root/'source-contract.json').read_bytes())
sha={r['id']:r['sha256'] for r in contract['stories'] if r['kind'] in ('T','G')}
assert len(sha)==len(idx['stories'])==2400
for s in idx['stories']:s['sourceSHA256']=sha[s['storyId']]
p.write_text(json.dumps(idx,ensure_ascii=False,separators=(',',':')))
data['tgIndexSHA256']=hashlib.sha256(p.read_bytes()).hexdigest()
common.write_text(json.dumps(data,ensure_ascii=False,indent=2)+'\n')
(root/'preview/web/pinned-tg-story.js').write_text(adapter)
# Patch only publication copies, not the still-supported legacy isolated preview path.
replace('preview/web/story-performance-preview.js',"import {contextMusic", "import {loadPinnedStoryDetail} from './pinned-tg-story.js';\nimport {contextMusic")
replace('preview/web/story-performance-preview.js',"sourceBranch:index.sourceBranch}));","sourceBranch:index.sourceBranch,sourceMode:index.sourceMode}));")
replace('preview/web/story-performance-preview.js',"for(let attempt=0;attempt<3;attempt++){","if(summary.sourceMode==='sha256-pinned-markdown')detail=await loadPinnedStoryDetail(summary,new URL('../../preview/',base));\n else for(let attempt=0;attempt<3;attempt++){")
replace('stories/reader.js',"import {\n filterStories", "import {loadPinnedStoryDetail} from '../preview/web/pinned-tg-story.js';\nimport {\n filterStories")
replace('stories/reader.js',"const DATA_BASE=new URL('./data/',import.meta.url);", "const PREVIEW_BASE=new URL('../preview/',import.meta.url);")
replace('stories/reader.js',"""   const url=new URL(safeDetailPath(record.detail),DATA_BASE);
   if(state.sourceCommit)url.searchParams.set('source',state.sourceCommit);
   const response=await fetch(url,{cache:'no-store'});
   if(!response.ok)throw Error('HTTP '+response.status);
   detail=validateReaderDetail(await response.json(),record);""","""   detail=validateReaderDetail(await loadPinnedStoryDetail({...record,sourceCommit:state.sourceCommit,sourceBranch:state.sourceBranch,sourceMode:state.sourceMode},PREVIEW_BASE),record);""")
replace('stories/reader.js',"new URL('./data/index.json',import.meta.url)","new URL('./formal-data/index.json',import.meta.url)")
replace('stories/reader.js'," state.sourceCommit=index.sourceCommit;"," if(index.sourceMode!=='sha256-pinned-markdown')throw Error('缺少正式原稿來源版本');\n state.sourceMode=index.sourceMode;\n state.sourceCommit=index.sourceCommit;")
