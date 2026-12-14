from pathlib import Path
import hashlib,json,sys,re
prefix=sys.argv[1]
def H(path):
 with path.open('rb') as h:return hashlib.file_digest(h,'sha256').hexdigest()
def inv(root):
 return {p.relative_to(root).as_posix():[p.stat().st_size,H(p)] for p in sorted(root.rglob('*')) if p.is_file()}
root=Path(prefix+'-www')/'teacher-hell'
out={}
for label,p in [('assembly',Path(prefix+'-site')),('overlay',Path(prefix+'-overlay')),('verifiedPagesClosure',root)]:
 m=inv(p);out[label]={'files':len(m),'bytes':sum(x[0] for x in m.values()),'inventorySha256':hashlib.sha256(json.dumps(m,sort_keys=True,separators=(',',':')).encode()).hexdigest()}
 if label=='verifiedPagesClosure':
  expected=Path('web/player-download-ui.js').read_text()
  ui=[name for name in m if re.fullmatch(r'preview/web/player-download-ui\.r-[a-f0-9]{16}\.js',name)]
  assert len(ui)==1,ui
  text=(root/ui[0]).read_text()
  # The Pages overlay rewrites import specifiers only; all behavioral code must match.
  first=lambda s:s.splitlines()[0]
  norm=lambda l:re.sub(r'\.r-[a-f0-9]{16}(?=\.js)', '', l).replace(chr(34), chr(39))
  assert norm(first(text))==norm(first(expected)),(first(text),first(expected))
  assert text.split('\n',1)[1]==expected.split('\n',1)[1],ui
  out['resolvedDownloadUi']={'path':ui[0],'sha256':m[ui[0]][1],'matchesPinnedSourceExceptVersionedImports':True}
  rel=json.loads((root/'three-page-release.json').read_text())
  release=rel['releaseId']; gate='release-entry-'+release[:16]+'.js'
  for pth in ['index.html','preview/index.html','stories/index.html','studio/index.html']:
   assert gate in (root/pth).read_text(),pth
  assert '<base href="./preview/">' in (root/'index.html').read_text()
  assert './'+ui[0].removeprefix('preview/') in (root/'preview'/gate).read_text() and 'preparePlayerResources' in (root/'preview'/gate).read_text()
  assert all(x in text for x in ["state === 'redundant'", "workerRequest(await control()", "await waitForActivation(registration)"])
  out['resolvedDownloadUi']['entries']=['/','/preview/']
  out['resolvedDownloadUi']['bootGate']='preview/'+gate
  sc=json.loads((Path(prefix+'-input')/'source-contract.json').read_text())
  assert len(sc['stories'])==len({x['id'] for x in sc['stories']})==3018
  assert sc['counts']['T']==648 and sc['counts']['G']==1752 and sum(v for k,v in sc['counts'].items() if k.startswith('P'))==618
  out['storyCounts']=sc['counts']
  out['sourceStoryFingerprints']=sc['fingerprints']
  out['keyFileSHA256']={p:m[p][1] for p in m if p in ('index.html','preview/index.html','stories/index.html','studio/index.html','player-resource-sw.js','preview/player-resource-sw.js','three-page-release.json') or p.endswith('/release.json') or p.endswith('.sha256')}
print(json.dumps(out,ensure_ascii=False,sort_keys=True,indent=2))
