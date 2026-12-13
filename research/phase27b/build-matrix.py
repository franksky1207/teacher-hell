#!/usr/bin/env python3
"""Run from report directory: python3 research/phase27b/build-matrix.py REPOSITORY [exact-tree local ref]."""
import collections,csv,hashlib,io,json,pathlib,subprocess,sys
BASE='a81ce94df915e2a3fcf6b1a35ff743c134eb9cac'
TREE='0866753e5a602bab6676c4057a0e1d0887d374b2'
PAGES='83a05b462d52ee881137e5351fc615e684b52df2'
E25='66e63b4ebd70e92e26a2ded0dca8d008900fab65'
LAST25='61f6cda73df948e6b4e8c5c0d18a7abecb83ec40'
NATURAL='e349f29a4622ce140826c7de209e8f85fc19e90d'
repo=sys.argv[1]
ref=sys.argv[2] if len(sys.argv)>2 else BASE
def git(*args):return subprocess.check_output(['git','-C',repo,*args]).decode()
assert git('rev-parse',ref+'^{tree}').strip()==TREE
def plist(*args):return {p for p in git(*args).split('\0') if p}
names=plist('ls-tree','-r','-z','--name-only',ref)
diff25=plist('diff','--name-only','-z',E25,LAST25)
diff26=plist('diff','--name-only','-z',LAST25,ref)
pa='docs/25-A-功能索引.tsv';pe='docs/25-E-功能覆核矩陣.tsv'
def ledger(path):
 raw=git('show',ref+':'+path)
 rows=list(csv.DictReader(io.StringIO(raw),delimiter='\t'))
 assert len(rows)==313 and len({r['稽核ID'] for r in rows})==313 and all(None not in r for r in rows)
 return {r['稽核ID']:(idx,r) for idx,r in enumerate(rows,2)},hashlib.sha256(raw.encode()).hexdigest()
a,ha=ledger(pa);e,he=ledger(pe)
assert set(a)==set(e) and all(a[i][1]['功能']==e[i][1]['功能'] for i in a)
def ids(p,ss):return {p+'-'+s for s in ss.split()}
def r(p,a,b):return {f'{p}-{v:02d}' for v in range(a,b+1)}
groups={
 'A':r('UI',14,35)|r('UI',40,46)|ids('UI','05 10')|ids('CAREER','14 35 39 40 42 46 47 48 49 50 51 67')|ids('CORE','57')|ids('ANIM','A09 C10 C11 C12 C13 C14 C15 C16 C20'),
 'S':r('CAREER',52,68)|ids('CAREER','44 71')|ids('CORE','01 05 07 09 18 43')|ids('UI','01 02 03 06 07')|ids('ANIM','C06 C17')|ids('STORY','34'),
 'R':r('REL',1,33)|ids('UI','11 12 13 50 51')|ids('STORY','19 25 29 30 31 32 33')|r('EXTRA',1,7),
 'T':r('CAREER',1,13)|r('CAREER',15,34)|ids('CAREER','38 41 43 45 69 70')|ids('CORE','06 10 11 13 16 17 19 20 21 22 23 24 45 46 47 48')|ids('ANIM','A07 B14 B17'),
 'C':r('STORY',1,8)}
scope=ids('CAREER','36 37')|r('DUTY',1,3)
support=scope|ids('ANIM','C07')
unauth=ids('REL','34')
natural=ids('CORE','18')|ids('CAREER','44 68')
basefail=ids('CORE','10')|ids('CAREER','11 13 43')
gates={'A','S','R'}
browser_release=ids('REL','01 05 06 07 08 09 10 12 13 14 15 16 17 18 19 20 21 22 23 24 25 27 28 29 31 33')|(groups['R']-r('REL',1,33))
methods={
 'A':('隔離 Chromium 正式 DOM：同一自然封存 v3，真等 30／120 秒後切換、查閱、回焦及跨槽','公開界線與結果不變；同槽續讀不重解析大存檔；量時間／記憶體與權威檢查'),
 'S':('隔離 Chromium 正式三槽、匯出／跨槽匯入／重開／兩分頁、CAS ABA、Worker 重建；只讀複本','revision、永久 generation、實體 token 及原 v3 SHA 一致；不誤寫／重送'),
 'R':('同版正式建置、資源清單與差異；有 Chromium 標記者驗公開路徑的隔離入口、離線或版本守門','各入口與 SHA 同版；v3、舊預覽及有效資源共存；錯版拒絕'),
 'T':('依本項入口與正式來源跑校曆、學業、轉入、升學或交易最短定向案例','資格、期界、公告、教師／學業結算及收據不變；受控分科不冒充自然實際應考'),
 'C':('npm run content:verify-current，候選依賴閉包及錯版守門，代表篇對照兩工具','T648／G1752／P618 不換稿、3,018 篇全量驗證，不做逐篇語意重審')}
allids=set().union(*groups.values(),scope,support,unauth,natural,basefail,browser_release)
assert allids<=set(a),allids-set(a)
tally=collections.Counter();statuses=collections.Counter();areas=collections.defaultdict(collections.Counter);trace={};rows=[]
def matches(paths,p):return p in paths or any(x.startswith(p.rstrip('/')+'/') for x in paths)
for i,(n,src) in a.items():
 m,ev=e[i];tag=ev['本次證據代碼'];name=src['功能'];area=src['領域']
 paths=ev['候選程式定位'].split('、')
 anchored=[p for p in paths if matches(names,p)]
 unresolved=[p for p in paths if p not in anchored]
 d25=[p for p in anchored if matches(diff25,p)];d26=[p for p in anchored if matches(diff26,p)]
 lanes=[g for g,group in groups.items() if i in group]
 if not lanes and any(p.startswith(('src/','web/')) and p not in ('web/game.js','web/progress-worker.js') for p in d25+d26):lanes=['T']
 if i in support|unauth:lanes=[]
 required=bool(lanes)
 browser=bool({'A','S'}&set(lanes)) or i in browser_release
 f26=('直接／共用唯讀投影、槽位或 Worker 契約（待最終差異）' if {'A','S'}&set(lanes) else
     '傳遞／候選資源内容位址、離線入口（不等於改內容）' if 'R' in lanes else '未見直接依賴／最終差異待核')
 old=(tag not in ('not-authorized','natural-gap','fixture-gap') and src['證據與限制'] not in ('','—'))
 evidence='25-E '+tag+'：'+ev['本次證據或限制'];version=ev['本次候選SHA']
 if i in natural:
  version=NATURAL+'；'+BASE
  evidence='唯一自然 v3／正式 Chromium 收據；26-E 同原件嚴格讀檔、各槽及指紋。'+ev['本次證據或限制']
 elif i in scope:
  version=LAST25
  evidence='CAREER-DUTY 五項底層結案裁決、轉入生與校務期限整合收據；'+ev['本次證據或限制']
 elif tag=='transfer-academics-directed':version=LAST25+'；4bef112f3f08719293a4faf05557cd1f6b244827'
 elif i in ids('UI','29 30 40 41 42 43 44 45 46')|ids('CAREER','46 47 48 49 50 51 52'):
  version+='；'+NATURAL+'；'+BASE
  evidence+='；若 25-E 原列記自然樣本未驗，該句是舊候選限制。另見自然完成槽 Chromium 收據與 26-E 同原件各分頁紀錄，僅依實際覆蓋沿用。'
 elif i in groups['A']|groups['S']:
  version+='；'+BASE
  evidence+='；26-E 機器收據僅支持實際已驗的原件、各槽與操作。'
 elif i in unauth:version=PAGES
 if i in scope:status,risk='底層已驗／現行故事不要求接線','零觸發合法；不新增故事、也不宣稱玩家可達'
 elif i in support:status,risk='僅工作坊／玩家入口依裁決退役','不因尚能展示而恢復舊玩家功能'
 elif i in unauth:status,risk='公開退役未授權／維持現況','保留正式站、preview 及兩工具，另需 G4 授權'
 elif browser:status,risk='待最終正式 Chromium','同版複驗仍待授權，舊版可當對照但不是新候選結果'
 elif required:status,risk='待最終定向回歸','只沿用已驗範圍；未重新證明全程'
 else:status,risk=('既有證據可沿用' if old else '目前限制待審'),'只有最終相依有改才重驗；不把歷史結果當成本輪實測'
 if i in natural:risk+='；同一原件不可重跑三年；自然樣本無實際分科應考學生'
 if i in basefail:risk+='；26-E 年度／同屆基準紅燈需核對，勿計通過'
 if i=='CAREER-67':risk+='；已量到 22 秒閒置後嚴格重讀約 27.6 秒；26-F 待終驗'
 if i=='CAREER-29':risk+='；可用受控實際應考證據，不要求另開自然場'
 if unresolved and i not in unauth:risk+='；未解析原指標見收據，不據此宣稱已驗'
 if not required:
  method,expected='核對原裁決、證據與最終 Git 差異；只在相依改變時做定向重驗','原合法規則、入口及輸出不變：'+src['合法觸發與結果或斷點']
 else:method,expected=methods[lanes[0]]
 if i in support|unauth:method,expected='核對正式裁決與入口可達性，不要求補自然觸發','原範圍不擴增；不改玩家入口及公開部署'
 blocker='待解除同版放行前置／非已證實缺陷' if gates&set(lanes) else '否／如重驗確認有功能缺陷重新判定'
 data=[i,name,ev['候選程式定位']+f'；25-A:{n}／25-E:{m}',ev['合法觸發與結果或斷點'],evidence,version,f26,
 '25-E 後 25 修補直接錨點：'+('、'.join(d25) or '未見')+'；26-A～E：'+('、'.join(d26) or '未見'),
 '可沿用覆蓋範圍／非新版放行' if old else '不得當成通過', '是：'+','.join(lanes) if required else '否／若最終相依變更補驗',
 method,expected,status,risk,blocker]
 assert all(data)
 rows.append(data)
 trace[i]={'paths':anchored,'unresolved':unresolved,'changedPost25':d25,'changed26AE':d26,'lanes':lanes,'evidenceCode':tag}
 statuses[status]+=1;areas[area][status]+=1
 tally.update(k for k,yes in {'historicalReusable':old,'testRequired':required,'chromium':browser,'nonBrowserTargeted':required and not browser,
 'scopeBackendOnly':i in scope,'workshopOnly':i=='ANIM-C07','notAuthorized':i in unauth,'direct26f':bool({'A','S'}&set(lanes)),
 'knownLimitRows':i in support|unauth|basefail|{'CAREER-67','CAREER-29'},'rowsWithOpenG3Prerequisite':bool(gates&set(lanes))}.items() if yes)
path=pathlib.Path('docs/27-B-G3-313項功能驗收矩陣.tsv')
with path.open('w',encoding='utf-8',newline='') as f:
 w=csv.writer(f,delimiter='\t',lineterminator='\n')
 w.writerow('功能ID、功能名稱、正式程式或資料來源、玩家可達路徑、既有有效驗收證據、證據來源commit或版本、26-F影響、25-26其他修改影響、歷史證據可否沿用、必須重新測試、建議測試方式、預期結果、目前判定、剩餘風險、是否阻擋G3'.split('、'))
 w.writerows([[' '.join(x.split()) for x in row] for row in rows])
receipt={'baseline':BASE,'tree':TREE,'pagesBaseline':PAGES,'rows':len(rows),'sourceSha256':{pa:ha,pe:he},'matrixSha256':hashlib.sha256(path.read_bytes()).hexdigest(),
 'scope':dict(tally),'primaryStatus':dict(statuses),'domain':areas,'featureTrace':trace,
 'assetContentChangedPathsSince25e':sorted(p for p in diff25|diff26 if p.startswith(('content/events-v1/','web/assets/','story-reader/'))),
 'meaning':'Read-only traceability and classifications; not final candidate execution or sanction.'}
pathlib.Path('research/phase27b/matrix-receipt.json').write_text(json.dumps(receipt,ensure_ascii=False,sort_keys=True,indent=2)+'\n')
print(json.dumps({'scope':dict(tally),'primary':dict(statuses),'unresolved':{i:t['unresolved'] for i,t in trace.items() if t['unresolved']},
 'contentChangeCount':len(receipt['assetContentChangedPathsSince25e'])},ensure_ascii=False,indent=2))
