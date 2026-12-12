#!/usr/bin/env python3
import gzip
"""Inventory only official T/G result deltas. No writes unless --apply. Output is deterministic."""
import argparse, collections, hashlib, json, pathlib, re, sys

AP=argparse.ArgumentParser()
AP.add_argument('root',type=pathlib.Path)
AP.add_argument('out',type=pathlib.Path)
AP.add_argument('--apply',action='store_true')
a=AP.parse_args()
H=r'^## ([1-9][0-9]*)｜[^\r\n]*(?:\r?\n|\Z)'
RH=r'^### R([1-9][0-9]*)｜[^\r\n]*(?:\r?\n|\Z)'
F=r'^- \*\*合法底層增減\*\*：([^\r\n]*)'
S=r'^[ \t]*[-*+]\s+\*\*常駐數值角色槽位\*\*[：:]?[ \t]*(?:\r?\n[ \t]*)+((?:\|[^\r\n]*\r?\n[ \t]*)+)'
D=r'([a-z][a-z0-9_]*):((?:[1-9]|1[0-2])-[1-4]):([+-]?\d+)'
K=r'[a-z][a-z0-9_]*'
PARENT=r'(?:家長|照顧者|監護人)'
PUPIL=r'(?:學生|同學|班長|幹部|股長|組長|自願編輯)'
NPC=r'教師|教職|職員|組長|職務|科任|校護|同事|人員|護理|校安|教官|行政|主任|輔導|警衛|司機|教練|學務|老師|前導師|專家|社工|總務技工|工友|設備組員|管理員|助教|教學資料承辦'
def sha(s):return hashlib.sha256(s).hexdigest()
def require(val,msg):
 if not val:raise ValueError(msg)
def read_slots(sec):
 m=re.search(S,sec,re.M);require(m,'No slot table')
 entries={}
 for line in m[1].splitlines():
  parts=[x.strip() for x in line.strip().strip('|').split('|')]
  key=parts[0].strip('`')
  if not re.fullmatch(K,key):continue
  require(len(parts)==4 and key not in entries,f'Bad/duplicate slot {key}')
  entries[key]=parts[1:]
 return entries

def classify(k,slot):
 if slot is None:
  return ('keep','player','內建 teacher 是玩家導師，並非故事代入槽') if k=='teacher' else ('ambiguous','unknown','未宣告槽位')
 kind, condition, *_=slot
 identity=re.split('[：:，、。；（(]',kind)[0]
 primary=f'{identity}；{condition}'
 if re.search('玩家導師本人|^玩家導師|^玩家教師|^教師本人（玩家',identity):
  return 'keep','player','槽位明示玩家導師本人'
 if '本班' in identity and re.search(PARENT,identity):
  return 'keep','guardian','槽位身分明示本班學生家長／照顧者'
 if re.search(r'非本班|外班|他班|畢業生|已退學',identity) and re.search(PUPIL,identity):
  return 'drop','context-student','槽位身分非本班現任學生'
 if '本班' in identity and re.search(PUPIL,identity) and not re.search(NPC,identity.replace('本班在籍組長','本班在籍學生組長').replace('學生組長','學生')):
  return 'keep','student','槽位明示本班學生或本班學生幹部'
 if identity=='代按確認的數位熟手學生' and condition.startswith('現任在籍，實際轉檔上傳及越權代按'):
  return 'keep','student','槽位明示學生且必要資格為現任在籍（G1240）'
 if re.search(NPC,identity):
  return 'drop','context-npc','槽位身分明示為非玩家的教師／教職員／支援NPC'
 return 'ambiguous','unknown',f'槽位明示依據不足：{primary}'

def parse_field(v):
 direct=v.strip()
 if direct=='無':return []
 if direct.count(chr(96))==2 and direct.startswith(chr(96)) and direct.endswith(chr(96)) and re.search('[；;]',direct):
  v=v.replace(chr(96),'')
 tokens=[]
 for raw in re.split(r'([；;])',v):
  if raw in (';', '；'):
   tokens[-1][1]=raw
  else:
   value=raw.strip()
   if value.startswith('`') and value.endswith('`'):value=value[1:-1]
   m=re.fullmatch(D,value)
   require(m,f'Invalid delta: {raw!r}')
   tokens.append([raw,'',*m.groups()])
 return tokens

def new_value(v,kept):
 if not kept:return re.match(r'^\s*',v)[0]+'無'+re.search(r'\s*$',v)[0]
 # Preserve all kept token text as-is; only separators/edge whitespace of
 # removed tokens relocate to keep the field's original boundary spacing.
 out=''
 for j,(raw,sep,*_) in enumerate(kept):
  if j==0:raw=re.match(r'^\s*',v)[0]+raw.lstrip()
  if j==len(kept)-1:raw=raw.rstrip()+re.search(r'\s*$',v)[0]
  out+=raw+(sep if j<len(kept)-1 else '')
 if v.strip().count(chr(96))==2 and v.strip().startswith(chr(96)) and v.strip().endswith(chr(96)) and re.search('[；;]',v):
  out=re.match(r'^\s*',v)[0]+chr(96)+out.strip()+chr(96)+re.search(r'\s*$',v)[0]
 return out

expected={g:set(f'{g}{i:04d}' for i in range(1,1753)) if g=='G' else set(f'T{k}-{i:03d}' for k,n in enumerate((174,42,90,54,138,150),1) for i in range(1,n+1)) for g in 'TG'}
stats={g:collections.Counter() for g in 'TG'}
rows=[];changes=[];all_hashes=[];unknown=[]; identities=collections.Counter(); processed=set()
for group,exp in expected.items():
 paths=sorted((a.root/'content/events-v1'/group).rglob('*.md'))
 pg=set()
 for p in paths:
  if not re.fullmatch(r'G\d{4}|T[1-6]-\d{3}',p.stem):continue
  sid=p.stem; rel=p.relative_to(a.root).as_posix()
  try:
   require(sid in exp and sid not in pg,f'Unexpected or duplicate ID {sid}')
   pg.add(sid); stats[group]['stories']+=1
   before=p.read_bytes(); src=before.decode()
   require(re.search(r'\|\s*`story_id`[^|\r\n]*\|\s*'+re.escape(sid)+r'\s*\|',src),'story_id does not match filename')
   headings=list(re.finditer(H,src,re.M)); pos={int(m[1]):j for j,m in enumerate(headings)}
   require(set(range(1,6))<=set(pos), 'Missing official section')
   sec3=src[headings[pos[3]].end():headings[pos[4]].start()]
   sec5start=headings[pos[5]].end()
   sec5=src[sec5start:headings[pos[5]+1].start() if pos[5]+1<len(headings) else len(src)]
   slots=read_slots(sec3)
   results=list(re.finditer(RH,sec5,re.M)); nums=[int(m[1]) for m in results]
   require(nums==list(range(1,9 if group=='T' else 5)),f'Unexpected result headings {nums}')
   replacements=[]
   for iu,res in enumerate(results):
    rs=sec5[res.end():results[iu+1].start() if iu+1<len(results) else len(sec5)]
    fields=list(re.finditer(F,rs,re.M));require(len(fields)==1,f'Wrong field count R{res[1]}')
    fld=fields[0]; val=fld[1]; offset=sec5start+res.end()+fld.start(1)
    tokens=parse_field(val)
    stats[group]['results']+=1
    if not tokens:stats[group]['originallyEmptyResults']+=1
    rr={'storyId':sid,'resultId':f'R{res[1]}','path':rel,'line':src.count('\n',0,offset)+1,'entries':[]}
    kept=[]
    for t in tokens:
     raw,sep,k,c,n=t
     slot=slots.get(k)
     decision,role,reason=classify(k,slot)
     stats[group][decision]+=1
     identities[(group,role,k,slot[0] if slot else '')]+=1
     item={'slot':k,'code':c,'delta':int(n),'decision':decision,'role':role,'basis':reason,'declaration':slot}
     rr['entries'].append(item)
     if decision!='drop':kept.append(t)
     if decision=='ambiguous':unknown.append(dict(item,storyId=sid,path=rel,resultId=rr['resultId'],line=rr['line']))
    if len(kept)<len(tokens):
     nv=new_value(val,kept);rr['before']=val;rr['after']=nv
     reread=parse_field(nv)
     require([t[2:] for t in reread]==[t[2:] for t in kept],f'Preservation failed R{res[1]}')
     replacements.append((offset,offset+len(val),nv))
     stats[group]['changedResults']+=1
     if not kept:stats[group]['newlyEmptyResults']+=1
    rows.append(rr)
   require(len(list(re.finditer(F,src,re.M)))==len(results),'Unexpected delta field outside section 5')
   after=src
   for start,stop,value in reversed(replacements):after=after[:start]+value+after[stop:]
   require(re.sub(F,'<delta>',src,flags=re.M)==re.sub(F,'<delta>',after,flags=re.M),'Mutation outside allowed field')
   modified=after.encode()
   all_hashes.append({'storyId':sid,'path':rel,'beforeSHA256':sha(before),'afterSHA256':sha(modified),'deltaFieldsModified':len(replacements)})
   if modified!=before:
    changes.append((p,modified))
    stats[group]['changedStories']+=1
  except Exception as e:raise RuntimeError(rel) from e
 require(pg==exp,f'Missing IDs {sorted(exp-pg)}')
require(sum(group['results'] for group in stats.values())==12192,'Expected exactly 12192 official results')
a.out.mkdir(parents=True,exist_ok=True)
def jwrite(name,data): (a.out/name).write_text(json.dumps(data,indent=2,ensure_ascii=False)+'\n',encoding='utf-8')
def jlwrite(name,data): (a.out/(name+".gz")).write_bytes(gzip.compress("".join(json.dumps(r,ensure_ascii=False)+"\n" for r in data).encode("utf-8"),mtime=0))
for st in stats.values():
 for k in ('keep','drop','ambiguous','stories','results','changedResults','changedStories','newlyEmptyResults','originallyEmptyResults'):st[k]+=0
summary={'summary':{g:dict(st) for g,st in stats.items()},'roles':dict(collections.Counter(e['role'] for r in rows for e in r['entries'])),'idCounts':{'T':len(expected['T']),'G':len(expected['G'])}}
jlwrite('outcomes.ndjson',rows);jlwrite('sources.ndjson',all_hashes);jwrite('summary.json',summary);jwrite('uncertainties.json',unknown)
jlwrite('role-audit.ndjson',(dict(group=g,role=role,slot=k,identity=ident,entries=n) for (g,role,k,ident),n in sorted(identities.items())))
print(json.dumps(summary,ensure_ascii=False))
if a.apply:
 require(not unknown,'Refusing --apply while ambiguous entries remain')
 for p,modified in changes:p.write_bytes(modified)
