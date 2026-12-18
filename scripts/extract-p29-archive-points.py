"""Read-only extraction of exact historical rows from the existing older-calendar
natural V3 archive for verify-p29-senior-points.mjs. Does not validate or mutate an
archive, and does not synthesize current-calendar play history."""
import gzip,hashlib,json,sys
from pathlib import Path
source,target=map(Path,sys.argv[1:])
with gzip.open(source,'rt',encoding='utf-8') as stream:v=json.load(stream)
w=v['world'];r=w['extensions']['teacher-hell/world']
dates=['2029-01-20','2029-01-21','2029-01-22','2027-07-18','2028-07-23','2029-01-26','2029-02-02','2029-02-09','2029-02-11']
result={'sourceCompressedSHA256':hashlib.sha256(source.read_bytes()).hexdigest(),
 'position':w['position'],'calendarVersion':r['plan']['calendarVersion'],'dates':{}}
for date in dates:
 result['dates'][date]=[x for x in r['history'] if x['at']['date']==date and x['type'] in
  ['slot-complete','p-career-draw','tg-career-draw','event-selection']]
target.write_text(json.dumps(result,ensure_ascii=False),encoding='utf-8')
