import json,math,sys
from pathlib import Path
W=Path(sys.argv[1])
def read(name):return json.loads((W/(name+'.json')).read_text())
def stats(a):
 if not a:return None
 a=sorted(a)
 return [len(a),*[round(a[math.ceil(len(a)*q)-1],2) for q in [.5,.95,1]]]
def summarize(j):
 t=j['trace'];rows=j['rows'];times=[round(r['visible']-r['start'],2) for r in rows]
 s=dict(first=times[0],initial=times[1:4],repeat=times[-1],wire=j['size'],maxHeap=max(m for x,m in t['memory'] if x>=rows[0]['start']))
 for key,start,n in [('idle',4,6),('busy',40,2)]:
  entries=rows[start:start+6*n]
  seq=lambda off:[rows[k+2]['visible']-rows[k]['start'] for k in range(start+off,start+n*6,6)]
  dom=[];draw=[];long=[];jobs=[];cache=[];render=[]
  for r in entries:
   a,b=r['start'],r['visible']
   jobs.extend(x for x in t['jobs'] if a<=x['sent']<=b)
   for x,y in t['dom']:
    if a<=x<=b:
     dom.append(y-x)
     req=[z for z in t['jobs']if a<=z['sent']<=x]
     render.append(y-(req[-1]['parsed'] if req else a))
   draw.extend(d['end']-d['at'] for d in t['draws']if a<=d['at']<=b and not d['tile'])
   long.extend(ms for at,ms in t['long'] if a<=at<=b)
  s[key]=dict(ABA=stats(seq(0)),ABC=stats(seq(3)),visible=stats([r['visible']-r['start']for r in entries]),enabled=stats([r['enabled']-r['start']for r in entries]),postToParsed=stats([x['parsed']-x['posting'] for x in jobs]),postToEvent=stats([x['arrival']-x['posting'] for x in jobs]),eventData=stats([x['parsed']-x['arrival'] for x in jobs]),roundTrip=stats([x['parsed']-x['sent']for x in jobs]),worker=stats([x['posting']-x['incoming'] for x in jobs]),render=stats(render),html=stats(dom),draw=stats(draw),long=stats(long),images=sum(entries[0]['start']<=x['start']<=entries[-1]['visible'] for x in t['images']))
 s['full']=sum(bool(x['count'])for x in t['jobs']);s['fences']=sum(x['mode']=='fence'for x in t['jobs'])
 s['workerHits']=sum(x['mode']=='compact'for x in t['jobs'])
 s['initialProject']=t['jobs'][0]['projectMs']
 s['rosterLong']=stats([d for at,d in t['long']if rows[0]['start']<=at<rows[1]['start']])
 s['assets']=stats([x['load']-x['start'] for x in t['images'] if 'student-' in x['url'] and 'load'in x])
 s['rosterLastDraw']=round(max(d['end']for d in t['draws']if d['tile']and d['at']<rows[1]['start'])-rows[0]['start'],2)
 return s
out={'seed':read('seed'),'runs':{},'summary':{},'columns':['n','p50','p95','max']}
for mode in ['','cpu']:
 for slot in ['2','1']:
  for v in ['base','next']:
   name=v+mode+slot
   j=read(name);base=read('base'+mode+slot)
   assert j['authorityHash']==base['authorityHash'] and j['unchanged']
   assert [r['i']for r in j['rows']]==[r['i']for r in base['rows']]
   assert j['audits']==base['audits'],name
   s=summarize(j)
   out['runs'][name]=j;out['summary'][name]=s
   print(name,'first/repeat',s['first'],s['repeat'],'heap',s['maxHeap'],'ABA/ABC',s['idle']['ABA'],s['idle']['ABC'],'busy',s['busy']['visible'],'visible',s['idle']['visible'],'long',s['idle']['long'])
out.update(base='4e109c446cae0b14e3e407f6a453bd6e36918144',candidate=sys.argv[2],integrity=read('integrity'),
 method='See CV5-NEXT-03 report. Main timestamps in ms relative to page. Worker cross-clock values within rounding of zero may be negative. Rows 4-39 idle, 40-51 +35ms busy. Each triplet includes click A. Independent image probe uses decode() after load.',
 fullImports=1,hardwareGPU=False,safety={},art={},artStats={},tests=(W/'tests.log').read_text().splitlines()[-8:])
for slot in ['1','2']:
 a=read('auditpairbase'+slot);b=read('auditpairnext'+slot)
 for k in ('projection','charts','roster','fast','count','last','recovered','fallback','stale','mobile'):
  assert a[k]==b[k],(slot,k,a[k],b[k])
 assert a['last']['pixels']==out['runs']['base'+slot]['audits'][0]['pixels']
 assert a['recovered']['pixels']==out['runs']['base'+slot]['audits'][2]['pixels']
 out['safety'][slot]=dict(base=a,next=b)
for v in ['base','next']:
 for mode in ['','cpu']:
  rows=read('art'+v+mode)
  out['art'][v+mode]=rows
  out['artStats'][v+mode]={k:stats([x['decode'] for x in rows if x['pass']==k])for k in ['first','sameImage']}
print(out['artStats'])
out['diagnostics']={'earlierArchiveMenu':'Control opened slot 2 first, passed rapid and fallback checks, timed out waiting for menu-choose-slot. Paired tests switched slots 1 to 2 instead.','earlierAudit':read('auditbase2') if (W/'auditbase2.json').exists() else None}
path=Path('test/performance/codex-v5-next-03-results.json')
s=json.dumps(out,ensure_ascii=False,separators=(',',':'))
path.write_text(s.replace('},{','},\n{').replace('],[','],\n[')+'\n')
assert json.loads(path.read_text())==out
