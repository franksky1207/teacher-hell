"""Render comparable UI, validator, memory and commit evidence, no save bodies."""
import json,sys
from pathlib import Path

def extract(d):
 rows={}
 for w in [d['schoolAction']]+d['verifyTransactions']:
  stages=w['stages']
  def duration(name,mode=None):
   return sum(x['ms'] for x in stages if x['stage']==name and (mode is None or x.get('mode')==mode))
  valid=[{'revision':x['revision'],'history':x['history'],'ms':x['ms']} for x in stages if x['stage']=='validateWorldState']
  assert w['ok']
  rows[w['ops'][0]]={'workerMs':w['elapsed'],'committed':w['token'],'history':w['history'],
   'oldStrictReadRestoreMs':duration('restoreOwnedText'),'idbReadTransactionsMs':duration('idb-transaction','readonly'),
   'inflateMs':duration('gzip-inflate-decode'),'parseMs':duration('v3-json-parse'),
   'draftMs':duration('prepareWorldDraftForStoredCommit'),'checkedProposalMs':duration('prepareVerifiedCommit'),
   'validationAcademicMs':duration('validateAcademicHistory'),'validators':valid,
   'serializeMs':duration('streamed-serialization'),'packIncludingSerializeMs':duration('pack-gzip-wall-includes-stringify'),
   'writeTxnMs':duration('idb-transaction','readwrite')}
 return {'uiMs':d['playerWindowsMs'],'rows':rows,'head':d['headEnd'],'headStart':d['headStart'],
  'pageErrors':d['pageErrors'],'pageCrashes':d['pageCrashes'],'peakSchoolRssMiB':d['peakSchoolActionRssMiB'],
  'peakSchoolPssMiB':d['peakSchoolActionPssMiB']}

b,a=(extract(json.loads(Path(p).read_text())) for p in sys.argv[1:3])
assert b['headStart']==a['headStart'] and b['head']==a['head']
assert all(b['rows'][k]['committed']==a['rows'][k]['committed'] for k in b['rows'])
assert all(len(b['rows'][k]['validators'])==4 and len(a['rows'][k]['validators'])==3 for k in b['rows'])
assert all(len([v for v in a['rows'][k]['validators'] if v['revision']==16396])==1 for k in b['rows'])
assert not b['pageErrors'] and not a['pageErrors'] and not b['pageCrashes'] and not a['pageCrashes']
Path(sys.argv[3]).write_text(json.dumps({'26J':b,'26K':a,'finalNativePhysicalHeadEqual':True},indent=2)+'\n')
