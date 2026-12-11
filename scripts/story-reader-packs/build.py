from pathlib import Path
import gzip,hashlib,json,sys
fast,projection,formal,base,out=map(Path,sys.argv[1:])
out=out/'stories'
out.mkdir(parents=True,exist_ok=True)
b=lambda x:json.dumps(x,ensure_ascii=False,separators=(',',':')).encode()
sha=lambda x:hashlib.sha256(x).hexdigest()
indexfile=next(fast.glob('reader-index-*.json'))
rawindex=indexfile.read_bytes(); index=json.loads(rawindex)
config=json.loads((base/'three-page-release.json').read_bytes())
assert index['releaseId']==config['releaseId'] and index['sourceCommit']==config['sourceCommit']
assert len(index['rows'])==2400==len(set(x[0] for x in index['rows']))
entries=[]
for id,title,topic,pool,seed,d,source_digest in index['rows']:
 p=index['dirs'][d]+'/'+id+'.md'
 original=(formal/p).read_bytes()
 assert sha(original)==source_digest
 x=json.loads((projection/(id+'.json')).read_bytes())
 assert x['sourceCommit']==config['sourceCommit'] and x['storyId']==id and x['seedId']==seed and x['title']==title
 assert 'previewIssue' not in x and sha(x.pop('sourceMarkdown').encode())==source_digest
 # The complete source is only rendered by this reader for invalid partial drafts;
 # no draft is included. Keep all player-facing and technical fields unchanged.
 x['sourceSHA256']=source_digest
 entries.append(x)
# Fixed ordering, first two frequent entry packs modest; limit each pack to 40.
ordered=sorted(entries,key=lambda x:x['storyId'])
chunk_starts=list(range(0,len(ordered),40))
outpack=out/'reader-packs'
outpack.mkdir(exist_ok=True)
items=[]
for i,n in enumerate(chunk_starts):
 group=ordered[n:n+40]; packed=gzip.compress(b(group),compresslevel=9,mtime=0)
 assert json.loads(gzip.decompress(packed))==group
 name=f'p{i:02d}.'+sha(packed)[:16]+'.bin'
 (outpack/name).write_bytes(packed)
 items.append(dict(file='reader-packs/'+name,sha256=sha(packed),first=group[0]['storyId'],last=group[-1]['storyId'],bytes=len(packed)))
 assert len(packed)<150000,(name,len(packed))
pack_index=b(dict(releaseId=config['releaseId'],sourceCommit=config['sourceCommit'],packs=items))
# The short pack map is embedded in a versioned script; no index fetch between click and details.
token=sha(pack_index)[:16]
prefix='reader-details-'+token
template=Path(__file__).with_name('packed-data.js').read_text()
assert template.count('/*PACKS*/null')==1 and template.count('/*FAST_DATA*/')==1
loader=template.replace('/*PACKS*/null',pack_index.decode()).replace('/*FAST_DATA*/','')
(out/(prefix+'.js')).write_text(loader,encoding='utf8')
entry=(fast/'reader-fast-entry.js').read_text().replace('./reader-fast.js','./'+prefix+'-ui.js')
(out/(prefix+'-entry.js')).write_text(entry,encoding='utf8')
ui=(fast/'reader-fast.js').read_text()
ui=ui.replace('import {loadFastStory,loadFastIndex,loadFastSummaries,loadPinnedPResponse}', 'import {loadFastIndex,loadFastSummaries,loadPinnedPResponse}')
ui=("import {loadPackedStory,prefetchPackedStory} from './"+prefix+".js';\n")+ui
assert ui.count('loadFastStory(record,PREVIEW_BASE)')==1
ui=ui.replace('loadFastStory(record,PREVIEW_BASE)','loadPackedStory(record,PREVIEW_BASE)')
target='  presentStory(detail,record);'
assert ui.count(target)==1
ui=ui.replace(target,target+'''
  const neighbors=neighboringIds(state.filtered,id);
  const idle=globalThis.requestIdleCallback??(fn=>setTimeout(fn,350));
  if(!navigator.connection?.saveData&&!["slow-2g","2g"].includes(navigator.connection?.effectiveType))
   idle(()=>{if(seq===state.request)prefetchPackedStory(id,[neighbors.next,neighbors.previous].filter(Boolean));});
''')
(out/(prefix+'-ui.js')).write_text(ui,encoding='utf8')
html=(fast/'index.html').read_text()
old='./reader-fast-entry.js?v='+sha(rawindex)[:16]
assert html.count(old)==1
html=html.replace(old,'./'+prefix+'-entry.js')
(out/'index.html').write_text(html,encoding='utf8')
print(json.dumps(dict(packCount=len(items),bytes=sum(x['bytes'] for x in items),maxPack=max(x['bytes'] for x in items),records=len(entries),prefix=prefix)))
