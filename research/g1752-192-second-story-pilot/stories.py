"""Full pinned G candidate scan, one story draw and replay. No topic filtering."""
from matrix import P,PACK,SHA,tickets,utc
from pathlib import Path
import hashlib,json,sys,re,subprocess,platform,secrets
def blob(b):return hashlib.sha1(f'blob {len(b)}\0'.encode()+b).hexdigest()
def scan(repo,base):
    t=subprocess.check_output(['git','-C',str(repo),'-c','core.quotepath=false','ls-tree','-zr',base,'content/events-v1/G'])
    repo=Path(repo); tree={}
    for ln in t.decode().strip('\0').split('\0'):
        if not ln:continue
        a,p=ln.split('\t');tree[p]=a.split()[-1]
    files={Path(p).stem:p for p in tree if re.fullmatch(r'content/events-v1/G/[^/]+/G\d{4}\.md',p)}
    assert set(files)=={f'G{i:04d}' for i in range(1,1753)}
    valid={};excluded={};assets=[]
    for sid,p in sorted(files.items()):
        f=Path(p); e=(f.parent/'驗收紀錄'/'evidence'/f'{sid}.json').as_posix()
        if e not in tree:excluded[sid]='missing Evidence';continue
        sraw=(repo/p).read_bytes();eraw=(repo/e).read_bytes()
        assert blob(sraw)==tree[p] and blob(eraw)==tree[e],(sid,'not pinned bytes')
        s=sraw.decode();o=json.loads(eraw)
        title=s.splitlines()[0].removeprefix('# ').strip()
        start,sep,rest=s.partition('### 四個最終教師選項')
        codes=re.search(r'^- \*\*本篇四碼\*\*\s*：\s*(.+)$',start,re.M)
        m=re.search(r'^\| `seed_id`[^|]*\|\s*(S\d+)\s*\|',start,re.M)
        identity=re.search(r'^\| `story_id`[^|]*\|\s*(G\d{4})\s*\|',start,re.M)
        trigger=re.search(r'^\| `required_conditions`[^|]*\|\s*([^|]+)\|',start,re.M)
        window=re.search(r'^\| `required_window`[^|]*\|\s*([^|]+)\|',start,re.M)
        slab=start.partition('- **常駐數值角色槽位**')[2].split('- **無數值情境角色**')[0]
        staged=o.get('stages',{})
        start_clean=re.sub(r'```avg\n[\s\S]*?\n```\n\n','',start)
        tests={
          'identity':bool(identity and identity[1]==sid and m and m[1]==o.get('seedId') and o.get('storyId')==sid and o.get('sourcePath')==p),
          'codes':bool(codes and re.findall(r'\b\d{1,2}-[1-4]\b',codes[1])==o.get('codes') and len(set(o['codes']))==4),
          'eligibility':bool(trigger and window and trigger[1].strip() and window[1].strip() and len(re.findall(r'^\|[^\n]+\|$',slab,re.M))>=2 and '四碼的必要因果用途' in start),
          'opening':bool(re.search(r'^### 開場\n[\s\S]*?\bP\d+',start_clean,re.M)),
          'fourOptions':bool(sep and {x for x in re.findall(r'^\| ([ABCD]) \| .+ \| (?:true|false) \|',rest,re.M)}==set('ABCD')),
          'fourResults':(set(re.findall(r'^### (R[1-4])｜',rest,re.M))=={f'R{i}' for i in range(1,5)} and len(re.findall(r'^- \*\*玩家可見結果\*\*：\S',rest,re.M))==4 and len(re.findall(r'^- \*\*客觀後果\*\*：\S',rest,re.M))==4),
          'approvedEvidence':o.get('status')=='stage3-passed' and all(staged.get(i,{}).get('status')=='passed' for i in ('stage1','stage2','stage3')) and all(staged.get(i,{}).get(f) is True for i,f in (('stage1','semanticReviewed'),('stage2','semanticReviewed'),('stage3','avgValidated'),('stage3','semanticApproved')))
        }
        if not all(tests.values()):
            excluded[sid]=';'.join(k for k,v in tests.items() if not v);continue
        assets.append([sid,tree[p],tree[e]])
        if sid=='G0001':excluded[sid]='explicitly excluded by study';continue
        valid[sid]=dict(path=p,evidence=e,title=title,storyBlob=tree[p],evidenceBlob=tree[e])
    ids=list(valid)
    return valid,dict(source=base,totalTreeStories=len(files),candidateCount=len(ids),excluded=excluded,
        rosterSHA256=SHA(('\n'.join(ids)+'\n').encode()),approvedBlobPairsSHA256=SHA(PACK(assets)),scope='no topic, cast count, difficulty or anticipated-fit filtering')
def main():
    mode,repo,base=sys.argv[1:]; valid,audit=scan(repo,base)
    ids=list(valid);roster=('\n'.join(ids)+'\n').encode()
    if mode=='inventory':
        (P/'story-roster.txt').write_bytes(roster)
        (P/'roster-audit.json').write_text(json.dumps(audit,ensure_ascii=False,indent=2)+'\n');print(audit);return
    assert roster==(P/'story-roster.txt').read_bytes() and audit==json.loads((P/'roster-audit.json').read_bytes())
    lock=P/'story-lock.json'
    def rec(seed):
        i,k=tickets(seed,len(ids),b'G1752-192-second-story-v1')
        return dict(base=base,n=len(ids),rosterSHA256=audit['rosterSHA256'],seed=seed.hex(),index=i,rejected=k,id=ids[i],
            **valid[ids[i]], algorithm='OS CSPRNG 32 bytes, SHA256 counter, integer rejection')
    if mode=='freeze':
        with lock.open('x') as fp:
            x=rec(secrets.token_bytes(32));x.update(utc=utc(),host=platform.system()+' '+platform.machine())
            json.dump(x,fp,ensure_ascii=False,indent=2);fp.write('\n')
    elif mode=='replay':
        x=json.loads(lock.read_bytes())
        assert rec(bytes.fromhex(x['seed']))=={k:v for k,v in x.items() if k not in ('utc','host')}
    else:raise SystemExit(mode)
    print(json.dumps(x,ensure_ascii=False,indent=2))
if __name__=='__main__':main()
