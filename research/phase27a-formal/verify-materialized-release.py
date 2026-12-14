import json,pathlib as p,hashlib,sys
root=p.Path(sys.argv[1]); H=lambda v:hashlib.sha256(v).hexdigest()
commonfile=root/'three-page-release.json'
common=json.loads(commonfile.read_bytes())
read=lambda p:json.loads((root/p).read_bytes())
rid=common['releaseId']; lp=common['sourceCommit']; pm='preview/player-resources-'+rid[:16]+'.json'
paths=['index.html','preview/index.html','stories/index.html','studio/index.html','three-page-release.json','preview/release.json','stories/release.json','studio/release.json','preview/preview-release.json','player-resource-sw.js','preview/player-resource-sw.js',common['moduleManifest'],pm,pm+'.sha256']
observed={f:H((root/f).read_bytes()) for f in paths}
ra={f:read(f) for f in paths if f.endswith('/release.json')}
assert all(x['releaseId']==rid and x['sourceCommit']==lp and x['commonSHA256']==observed['three-page-release.json'] for x in ra.values())
assert observed[common['moduleManifest']]==common['moduleManifestSHA256']
modules=read(common['moduleManifest'])
assert all(H((root/f).read_bytes())==h for f,h in modules.items())
for f,k in [('stories/formal-data/index.json','tgIndexSHA256'),('stories/p-data/index.json','pIndexSHA256')]:
 assert H((root/f).read_bytes())==common[k]
player=read(pm)
from collections import Counter
packs=player.get('packs',[])
counts=dict(Counter(v['category'] for v in player['files']))
assert packs and all((root/x['path']).is_file() for x in packs)
assert "entryMode = 'preview'" in (root/'preview/player-resource-sw.js').read_text()
assert observed[pm]==(root/(pm+'.sha256')).read_text().strip()
assert '<base href="./preview/">' in (root/'index.html').read_text()
assert "entryMode = 'root'" in (root/'player-resource-sw.js').read_text()
print(json.dumps({'hashes':observed,'sourceCommit':lp,'releaseId':rid,'common':common,'playerManifest':pm,'threeEntriesShareSourceReleaseAndDigest':True,'rootEntryReusesPreviewBase':True,'independentModuleEntriesRehashed':len(modules),'playerFiles':len(player['files']),'playerCategories':counts,'transportPacks':len(packs),'transportPackBytes':sum(x['size'] for x in packs)},ensure_ascii=False,indent=2))
