"""Prepare a studio-only addon to a pinned Pages tree; never writes refs or deploys."""
import base64
import hashlib
import json
import posixpath
import re
import subprocess
import sys
from pathlib import Path

base, source, dest = sys.argv[1:]
out = Path(dest)
assert not out.exists()
for rev in (base, source):
    assert re.fullmatch(r'[0-9a-f]{40}',rev), 'pin a commit SHA, not a moving branch'

def git(*args):
    return subprocess.check_output(['git',*args])

def show(rev,path):
    return git('show',rev+':'+path).decode()

def once(s,old,new):
    assert s.count(old)==1, old
    return s.replace(old,new)

def digest(data):
    return hashlib.sha256(data if isinstance(data,bytes) else data.encode()).hexdigest()

def sri(data):
    return 'sha256-'+base64.b64encode(bytes.fromhex(digest(data))).decode()

def tree(rev):
    return dict((r.split(b'\t',1)[1].decode(),r.split(b'\t',1)[0].split()[2].decode())
                for r in git('ls-tree','-rz',rev).split(b'\0') if r)

before, main = tree(base),tree(source)
seal = show(base,'three-page-release.json')
release = json.loads(seal)
meta = json.loads(show(base,'studio/release.json'))
assert meta['page']=='studio' and meta['releaseId']==release['releaseId']
assert meta['commonSHA256']==digest(seal)
assert digest(show(base,release['moduleManifest']))==release['moduleManifestSHA256']
for key,path in [('tgBaseIndexSHA256','stories/data/index.json'),('tgIndexSHA256','stories/formal-data/index.json'),('pIndexSHA256','stories/p-data/index.json')]:
    assert digest(show(base,path))==release[key]
# Reuse byte-identical art, sound, and presentation dependencies. No assets
# are written to the addon or re-published.
media = [f'web/assets/characters/students/student-{n:03}/student-{n:03}-full-sheet-casual.png' for n in range(1,45)]
media += [f'web/assets/characters/students/student-{n:03}/student-{n:03}-full-sheet-uniform-summer.png' for n in (1,2)]
media += [f'web/assets/backgrounds/{o}/school-classroom-day.webp' for o in ('mobile','desktop')]
media += ['web/assets/music/school.ogg','web/student-portrait-layout.js','src/runtime/story-music.js']
for path in media:
    assert main[path]==before['preview/'+path],path

html=show(base,'studio/index.html')
entry_path,=re.findall(r'src="../(studio/release-entry-[\w-]+\.js)"',html)
entry=show(base,entry_path)
assert release['releaseId'] in entry
script_path,=re.findall(r'await import\(new URL\("\./(web/studio[\w.-]+\.js)"',entry)
original=show(base,'preview/'+script_path)
updated=show(source,'web/studio.js')
state=updated[updated.index("let waitingScope;"):updated.index('// Only shorten')]
handler=updated[updated.index(" if(ui4PreviewCase==='loading'){"):]
handler=handler[:handler.index('\n}\n')]
original=once(original,"let screen='',tab='art',drawerOpen=true;\n","let screen='',tab='art',drawerOpen=true;\n"+state)
sign="function set(html,track='school'){"
original=once(original,sign,sign+'stopWaiting();')
original=once(original,"['warning','不可逆操作']];","['warning','不可逆操作'],['loading','等待動畫']];")
old='${ui4FixtureBody(ui4PreviewCase)}'
original=once(original,old,"${ui4PreviewCase==='loading'?'<div data-studio-waiting>正在載入等待動畫…</div>':ui4FixtureBody(ui4PreviewCase)}")
index=original.index('\n}\n',original.index('function showUi4Preview(){'))
original=original[:index]+'\n'+handler+original[index:]
def rebase_import(match):
    prefix,quote,target=match.groups()
    path=posixpath.normpath(posixpath.join('preview/web',target))
    assert path in before,path
    return prefix+quote+'../../'+path+quote
original=re.sub(r'( from )(["\'])(\.{1,2}/[^"\']+)\2',rebase_import,original)
original=once(original,"from '../../preview/web/music-player.js';","from './music-player.js';")
original=once(original,'const music=new MusicPlayer({store:null});',"""const cacheReader=document.studioAnimationAsset;
const music=new MusicPlayer({store:null,readAsset:(url,opts)=>cacheReader?.(url,opts)});""")
files={'studio.js':original}
for name in ('studio-waiting.js','studio-waiting.css','loading-overlay.js','loading-overlay.css','full-sheet-preview.js','student-portrait-calibration.js','studio-media.js','music-player.js'):
    files[name]=show(source,'web/'+name).replace("'./student-portrait-layout.js'","'../../preview/web/student-portrait-layout.js'").replace("'../src/runtime/story-music.js'","'../../preview/src/runtime/story-music.js'")
manifest={'scope':'studio-waiting-only','sourceCommit':source,'pagesBase':base,'baseReleaseId':release['releaseId'],
          'baseCommonSHA256':digest(seal),'files':{k:digest(v) for k,v in sorted(files.items())}}
sealed=json.dumps(manifest,indent=2)+'\n'
addon='waiting-r-'+digest(sealed)[:16]
# Keep the authoritative base verifier, create a new immutable studio entrypoint
# and pin the addon separately. Published player/stories metadata remain exact.
old_import=' await import(new URL("./'+script_path+'",document.baseURI).href);'
new_import=f""" const addon=new URL('./{addon}/',import.meta.url);
 const addonMeta=await load('../studio/{addon}/manifest.json').then(r=>r.arrayBuffer());
 if(await hex(addonMeta)!=='{digest(sealed)}')throw Error('等待動畫附加清冊不符');
 const addonSpec=JSON.parse(new TextDecoder().decode(addonMeta));
 if(addonSpec.baseReleaseId!==r.releaseId||addonSpec.baseCommonSHA256!==meta.commonSHA256)throw Error('等待動畫附加版本不符');
 const studioURL=new URL('studio.js',addon).href;
 const preload=document.createElement('link');preload.rel='modulepreload';
 preload.href=studioURL;preload.integrity='{sri(files["studio.js"])}';
 await new Promise((resolve,reject)=>{{
  preload.onload=resolve;preload.onerror=()=>reject(Error('工作室附加程式驗證失敗'));document.head.append(preload);
 }});
 await import(studioURL);"""
entry=once(entry,old_import,new_import)
entry_out='studio/release-waiting-'+digest(entry)[:16]+'.js'
html=once(html,'../'+entry_path,'../'+entry_out)
files['manifest.json']=sealed
files={f'studio/{addon}/{k}':v for k,v in files.items()}
files.update({'studio/index.html':html,entry_out:entry})
assert [k for k in files if k in before]==['studio/index.html']
for path,text in files.items():
    f=out/path
    f.parent.mkdir(parents=True,exist_ok=True)
    f.write_text(text,encoding='utf-8')
print(json.dumps({'addon':addon,'entry':entry_out,'files':sorted(files),'reusedMedia':len(media),'baseReleaseId':release['releaseId']},ensure_ascii=False))
