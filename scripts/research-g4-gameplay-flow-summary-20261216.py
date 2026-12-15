import json,collections as C,sys,re
from pathlib import Path
base=Path(sys.argv[1] if len(sys.argv)>1 and sys.argv[1]!='--print' else '..')
load=lambda file:json.loads((base/file).read_text())
names=[f'fl-{d}-{s}.json' for d in ('easy','normal','hard') for s in (25025,1207)]
runs=[load(n) for n in names if (base/n).stat().st_size]
assert len(runs)==6 and all(r['end']=='2026-08-22' and len(r['days'])==33 for r in runs)
draws=[x for r in runs for x in r['days'] if 'draw' in x]
def sumdata(days):
 ds=[r['draw'] for r in days if 'draw'in r]; allp=[q for r in days for q in r['p'] if q['type']=='p-career-complete']
 slots=[C.Counter(d['selected'][i]['slot'] for d in ds if len(d['selected'])>i) for i in range(5)]
 n=len(ds)
 histogram=lambda fn:dict(sorted(C.Counter(map(fn,ds)).items()))
 return dict(dates=len(days),tgDays=n,pCompleted=len(allp),targetSum=sum(d['target'] for d in ds),
  targets=histogram(lambda x:x['target']), actual=histogram(lambda x:len(x['selected'])),
  t=sum(s['type']=='T' for d in ds for s in d['selected']),g=sum(s['type']=='G' for d in ds for s in d['selected']),
  slots=slots, multiSlot=sum(len(s['eligibleSlots'])>1 for d in ds for s in d['selected']),
  rejectionStoryDays={t:dict(sum((C.Counter(d['rejected'][t]) for d in ds),C.Counter())) for t in ['T','G']},
  zeroLine=sum(bool(r['zeroViews']) for r in days),tgFinished=sum(len(r['completedTG']) for r in days),
  protectedDailyOps=sum(r['ops'].get('phase21d-narration-page',0) for r in days))
def longest(rows, includeP):
 best=cur=0
 for r in rows:
  if not r.get('draw',{}).get('selected') and (not includeP or not any(p['type']=='p-career-complete' for p in r['p'])):
   cur+=1;best=max(cur,best)
  else:cur=0
 return best
weeks=[sumdata([r for w in runs for r in w['days'][i:i+7]]) for i in (0,7,14,21,28)]
total=sumdata([r for w in runs for r in w['days']]); total['weeks']=weeks
miss=C.Counter(); md=C.Counter()
for row in draws:
 d=row['draw']; filled={s['position'] for s in d['selected']}; one=C.Counter()
 for i,t in enumerate(d['categories']):
  if i in filled:continue
  k=('no-T-after-window' if t=='T' and not d['hasTWindow'] else ('no-G-T-window' if d['hasTWindow'] else 'no-G-after-T-window') if t=='G' else 'no-T-in-window') if d['candidates'][t]==0 else 'positive-initial-'+t+'-pool'
  miss[k]+=1;one[k]+=1
 md.update(one.keys())
total['unfilledSlots']=miss;total['unfilledDates']=md
total['longestCivilNoTGPByRun']=[longest(r['days'][:28],True) for r in runs]
total['longestCampNoTGPByRun']=[longest([x for x in r['days'] if x['kind']=='summer-camp'],True) for r in runs]
total['streakAtLeast']={i:sum(s>=i for s in total['longestCivilNoTGPByRun']) for i in (2,3,4,5)}
total['zeroCampClickRange']=sorted(C.Counter(r['routinePresses']+r['progressPresses'] for w in runs for r in w['days'] if r['kind']=='summer-camp' and not r.get('draw',{}).get('selected')).items())
total['zeroWeekendClickRange']=sorted(C.Counter(r['routinePresses']+r['progressPresses'] for w in runs for r in w['days'] if r['kind']=='weekend' and not any(p['type']=='p-career-complete' for p in r['p'])).items())
total['candidateRanges']=[{t:[min([r['draw']['candidates'][t] for w in runs for r in w['days'][i:i+7] if 'draw'in r]),max([r['draw']['candidates'][t] for w in runs for r in w['days'][i:i+7] if 'draw'in r])] for t in ('T','G')} for i in (0,7,14,21)]
if '--print' in sys.argv:
 print(json.dumps(total,ensure_ascii=False,indent=1));sys.exit()
paired=load('fl-paired.json')
def options(r):
 for sample in r['options'].values():
  for b in sample['sameBase']:
   b['personCount']=len(b.pop('personIds'));b['relationshipCount']=len(b.pop('relationshipIds'))
 return r['options']
def compact(r):
 return {'difficulty':r['difficulty'],'seed':r['seed'],'commands':r['steps'],'end':r['end'],'options':options(r),'days':r['days']}
r={
 'version':1,'mainAtStart':'6d6dd7d478c105b9905811f960fc6b7011ead529','source':'61bea556ed10b4bd2a6fdc972a0edd365c3b0b6a','ghPages':'cff50acc35f97441c0006285bea6e93784eed3d3',
 'release':'f501ebde25a1752928e5c45e38cab22b8424a48cfeea58fc5235886fd22ceb9f','node':'24.24.0',
 'reproduce':'node scripts/research-g4-gameplay-flow-20261216.mjs <easy|normal|hard> <25025|1207>; G4_PAIRED=1 with easy 25025',
 'samplingNotes':['Two fixed seeds per difficulty; separate careerKey per difficulty. No player save. No date jumps. No browser or IndexedDB in sampling.','Rows contain at most one TG draw per career-date. Last week is long vacation, not camp; the runner uses manual legal date progression, not the separate vacation fast-forward UI.','Rejections are first failure per story-day, not counts of lost draws. Scheduled story slots are not P. routinePresses/progressPresses count command-derived UI equivalents, not timed user taps.'],
 'targetPolicyPercent':{'G4Balanced':[9,15,25,31,15,5],'legacy':[10,15,25,30,15,5]},
 'formalPlannerProbe':load('fl-probe.json'),'catalogueSupply':runs[0]['supply'],'aggregate':total,
 'zeroEventNarration':{'pools':{'TG':100,'P1':300,'P4':104},'selection':'Rotation per pool, not RNG; TG index stored in day lock; current UI shows only at last eligible slot',
 'tgZeroRenderedByProjection':total['zeroLine'],'scope':'Current projection, not DOM or new Auto Advance tests; P1/P4 keep existing non-blocking narratives.'},
 'findingKeys':{'A':'legacy effects filtered for direct player; class-talk retains participant and edge','B':'earliest eligible carrier and cursor monotonic','C':'one saved transition per operation; repeated UI clicks','D':'no active G qualification allows summer-camp; T date window ends after July 31','E':'closing line exists but single-confirm day experience not wired'},
 'proposedCommitScope':'research only; no game-code or publication changes',
 'pairedOptions':options(paired),'runs':[compact(x) for x in runs]
}
if (base/'fl-school.json').stat().st_size:
 sc=load('fl-school.json')
 r['normalSchoolExtension']={'reproduce':'G4_SCHOOL=1 node scripts/research-g4-gameplay-flow-20261216.mjs normal 25025','end':sc['end'],'days':[x for x in sc['days'] if x['date']>='2026-08-22'],'stats':sumdata([x for x in sc['days'] if x['date']>='2026-08-22'])}
log=(base/'fl-tests.log').read_text()
r['existingTests']={'command':'node --test test/{tg-draw,tg-career-state,tg-eligibility,phase22-ordinary-campus,progression,progression-draft-index,p-career,p-career-state,calendar-integration,calendar-view,teacher-state-policy}.test.js','counts':{k:int(v) for k,v in re.findall(r'^(?:#|ℹ) (tests|pass|fail|skipped|todo) (\d+)',log,re.M)},'notOk':[s for s in log.splitlines() if s.startswith(('not ok', '✖'))]}
with open('research/g4-gameplay-flow-audit-20261216.json','w') as f:
 # Small metadata/summary and one JSON row per career day keep evidence diffable.
 f.write(json.dumps(r,ensure_ascii=False,separators=(',',':')).replace('},{"date"','},\n{"date"')+'\n')
