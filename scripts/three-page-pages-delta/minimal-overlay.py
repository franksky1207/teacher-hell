import hashlib,json,os,re,sys,shutil
from pathlib import Path
base,candidate,out,legacy=[Path(p) for p in sys.argv[1:5]]
def sha(b):return hashlib.sha256(b).hexdigest()
def blob(b):return hashlib.sha1(b'blob '+str(len(b)).encode()+b'\0'+b).hexdigest()
inv=json.loads(base.read_bytes()); assert not inv['truncated']
assert all(x['type'] in ('tree','blob') for x in inv['tree'])
before={x['path']:x for x in inv['tree'] if x['type']=='blob'}
assert len(before)==sum(x['type']=='blob' for x in inv['tree'])
assert all(x['mode'] in ('100644','100755') for x in before.values())
after=dict(before); changes=[]; reused=[]
assert not out.exists()
common=json.loads((candidate/'three-page-release.json').read_bytes())
assert common['status']=='isolated-candidate-do-not-publish'
rid=common['releaseId']
assert re.fullmatch(r'[a-f0-9]{64}',rid)
assert blob(legacy.read_bytes())==before['stories/data/index.json']['sha']
common.update(schema='teacher-hell-three-page-release/1',status='verified-source-public-layout')
commonbytes=(json.dumps(common,ensure_ascii=False,indent=2)+'\n').encode()
releasefiles={}
def add(rel,b):
    old=before.get(rel); h=blob(b)
    if old and old['sha']==h:
        reused.append(rel); assert old['size']==len(b); return
    assert re.fullmatch(
        r'(?:preview/(?:index\.html|preview-release\.json|release\.json|release-entry-[a-f0-9]+\.js|src/[\w./-]+\.js|web/[\w./-]+\.(?:js|css|json)|content/events-v1/(?:T/.+/T[1-6]-\d{3}\.md|G/.+/G\d{4}\.md|P/P[1-6]/(?:P[1-6]-\d{3}|零事件旁白)\.json))'
        r'|stories/(?:index\.html|release\.json|release-entry-[a-f0-9]+\.js|(?:p-)?reader(?:-core)?\.(?:js|css)|p-story-library\.js|formal-data/index\.json|p-data/(?:index\.json|story/P[1-6]-\d{3}\.[a-f0-9]{64}\.json))'
        r'|studio/(?:index\.html|release\.json|release-entry-[a-f0-9]+\.js)|three-page-release\.json)', rel), rel
    assert not rel.startswith('preview-p/')
    assert not rel.startswith('preview/web/assets/') or (not old and rel=='preview/web/assets/zero-tg-day-lines.json')
    assert not re.match(r'studio/v-',rel)
    assert not old or old['mode']=='100644'
    if rel.startswith('stories/p-data/story/') and old: raise AssertionError('would overwrite immutable P story: '+rel)
    p=out/rel;p.parent.mkdir(parents=True,exist_ok=True);p.write_bytes(b)
    after[rel]={'path':rel,'size':len(b),'sha':h,'mode':'100644','type':'blob'}
    changes.append({'path':rel,'sha':h,'bytes':len(b),'oldSha':old['sha'] if old else None,'oldBytes':old['size'] if old else 0})
for page in ['preview','stories','studio']:
    p=candidate/page
    for f in sorted(p.rglob('*')):
        if not f.is_file():continue
        rel=page+'/'+f.relative_to(p).as_posix()
        if rel.startswith('stories/data/'):continue
        # No unrelated manual preview tools or documentation on the public site.
        if rel in ('stories/README.md','preview/web/health.html','preview/web/health.js','preview/web/health.css','preview/web/p-background-preview.html','preview/web/p-background-preview.css'):continue
        b=f.read_bytes()
        if rel.endswith('/candidate-entry.js'):
            s=b.decode()
            guard=" if(!['localhost','127.0.0.1','[::1]'].includes(location.hostname))throw Error('隔離候選版不得在公開站啟用');\n"
            assert s.count(guard)==1
            s=s.replace(guard,'').replace('候選版本驗證未通過：','發布版本驗證未通過：')
            s=s.replace('if(r.releaseId!==meta.releaseId', "if(r.status!=='verified-source-public-layout'||r.releaseId!==meta.releaseId")
            b=s.encode()
            rel=rel.replace('candidate-entry.js','release-entry-'+rid[:16]+'.js')
        elif rel.endswith('/index.html'):
            b=b.replace(b'candidate-entry.js',('release-entry-'+rid[:16]+'.js').encode())
        elif rel.endswith('/release.json'):
            m=json.loads(b);m['commonSHA256']=sha(commonbytes);b=(json.dumps(m,ensure_ascii=False,indent=2)+'\n').encode()
        elif rel=='preview/preview-release.json':
            m=json.loads(b);m['sourceBranch']='work/phase19-22-integration';b=(json.dumps(m,ensure_ascii=False,indent=2)+'\n').encode()
        elif rel in ['preview/web/game.js','preview/web/progress-worker.js']:
            anchor=b'three-page-formal-candidate-v1';assert b.count(anchor)==1
            b=b.replace(anchor,b'three-page-formal-v1')
        add(rel,b)
add('three-page-release.json',commonbytes)
assert all(x in after and after[x]['sha']==before[x]['sha'] for x in before if x.startswith(('preview-p/','preview/web/assets/','studio/v-')))
start=sum(x['size'] for x in before.values()); end=sum(x['size'] for x in after.values())
assert end<=1_000_000_000, 'Pages operational budget exceeded'
from collections import Counter
cats=Counter()
for x in changes:
    p=x['path']; cat=next((v for v in ('preview/content/events-v1/T','preview/content/events-v1/G','preview/content/events-v1/P','preview/web/assets','preview/web','preview/src','stories/data','stories/p-data','stories','studio') if p.startswith(v+'/')),'metadata')
    cats[cat]+=1
receipt={'base':inv['sha'],'releaseId':rid,'beforeBytes':start,'afterBytes':end,'growthBytes':end-start,'add':sum(x['oldSha'] is None for x in changes),'replace':sum(x['oldSha'] is not None for x in changes),'delete':0,'reuse':len(reused),'assetReuse':sum(p.startswith('preview/web/assets/') for p in reused),'changedByArea':dict(cats),'changes':changes,'reused':reused}
(out.parent/(out.name+'-plan.json')).write_text(json.dumps(receipt,ensure_ascii=False,indent=2))
print(json.dumps({k:v for k,v in receipt.items() if k not in ('changes','reused')},indent=2))
