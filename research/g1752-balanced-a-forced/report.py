import json,pathlib,sys,collections
d=pathlib.Path(sys.argv[1])
bs=[json.loads(p.read_text()) for p in sorted(d.glob('B*-summary.json'))]
done=sum(x['completed'] for x in bs)
grades=['high_fit','reasonable_fit','compromise_fit','minimum_conflict']
counts={k:sum(x['gradeCounts'][k] for x in bs) for k in grades}
def mean(v):return '／'.join('%+.3f'%x for x in v) if v is not None else '無'
def pool(selector):
 xs=[selector(x) for x in bs];count=sum(x['count'] for x in xs)
 return [sum(x['sum'][i] for x in xs)/count for i in range(4)] if count else None
oldNeg=sum(x['priorAllMentalNegative'] for x in bs);newNeg=sum(x['newAllMentalNegative'] for x in bs)
covered=sum(x['fixedPolicySample']['covered'] for x in bs)
l=['# G1752 方案 A｜強制候選研究 v2','',
 f'**正式原稿基準 383e754df7e4d0aa832d4233fbcdf9184263b131。新版審定 {done}／1,752 篇，未審定不計入。**','',
 '保留上一版預審原檔，這個資料夾獨立保存以新版重讀正式原稿、Evidence、首審與獨立複核得出的候選。不是正式修改授權。未改正式 G/T/P 稿、Evidence、SOP、抽決策或 21-D 模擬。','',
 '## 73 批清冊','',
 '| 批 | 首末篇 | 審定／24 | 高度 | 合理 | 折衷 | 最低衝突 | 尚未審定 |',
 '| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: |']
for b in bs:
 n=b['batch'];v=b['gradeCounts'];i='B%02d'%n
 l.append(f"| [{i}]({i}.jsonl.gz) | {'–'.join(b['range'])} | {b['completed']}/24 | "+' | '.join(str(v[k]) for k in grades)+f" | {24-b['completed']} |")
l+=['',f'未列批次屬未開始。累計分級：高度 {counts["high_fit"]}；合理 {counts["reasonable_fit"]}；折衷 {counts["compromise_fit"]}；最低衝突 {counts["minimum_conflict"]}。','',
 '## 硬條件、評分與雙審','',
 '- 固定使用原 V1 快取 (SHA-256 9d087fbee7aaf2098d5408b2c675d9a74fc663ab9fa2b3eeddd331b509de0408)。逐篇完整掃描 35,184 個現成矩陣，使用原 setIndex/orderIndex，保留前三個不同候選及原值差，沒有以語意條件刪除任何合法矩陣。驗四列均合計 −2、各至少一正一負且最多一零、列互異、四欄各合計 −2。',
 '- 兩位審查者分別以原文和 Evidence 建立每 R 因果、四軸分階與相對排序；第一輪與盲審各自封存後才看少數排名。每格分理想、合理替代、牽強、明顯衝突並有 1–3 權重。不是詞頻或原值距離單獨決定。',
 '- 雙審合成排序依序最小化：兩審較大的重大衝突／其合計、較大的牽強／其合計、較大的相對排序缺口／其合計、理想值距離合計、原值距離、固定索引。任何重大衝突一律最低衝突；牽強或仍有相對排序缺口至少為折衷。分歧保留各自首選、四 R 評註及暫定聯合首選；需要使用者複核不是無候選。',
 '- 審定須有兩份獨立來源評分和兩份候選閱讀註記。每組記錄數值、單格衝突嚴重度、R、軸、四 R 因果；評語若針對另選的矩陣，不能套成對聯合首選的背書。缺件標 pending_review。來源 SHA 錯誤才標 source_error。','',
 '## 新舊比較（只計本階段實際完成的篇章）','',
 f'- 舊版 7,008 正式結果全庫等權參考：精神 −1.438／熱忱 −0.080／情緒 −0.702／掌控 +0.220。新版已審子集同篇對照：舊 {mean(pool(lambda b:b["confirmedOriginal"]))}；新 {mean(pool(lambda b:b["confirmedCandidate"]))}。新版 −0.5 是數學條件，不等於正式遊戲體驗。',
 f'- 本階段同篇比較：四選項都扣精神，原本 {oldNeg} 篇、新候選 {newNeg} 篇。每批 summary.json 保留精確正零負、改幾個 R、改幾格及矩陣頻次。',
 f'- 固定政策權重重用歷史 21-D 1,201 次 G 結算，不重跑、不改事實；與已審篇目相交 {covered} 次，舊 {mean(pool(lambda b:b["fixedPolicySample"]["prior"]))}；新 {mean(pool(lambda b:b["fixedPolicySample"]["candidate"]))}。為固定已遇篇目與原選項下替換 R 數值的描述，不是全庫估計或改版通關率。','',
 '## 接續／重現','',
 '~~~sh',
 'node research/g1752-balanced-a-forced/rank.mjs --self-test data/g1752-balanced-a-combinations-v1.json',
 'node research/g1752-balanced-a-forced/checkpoint.mjs --unpack research/g1752-balanced-a-forced/B01.jsonl.gz /tmp/G-force-B01-check',
 'node research/g1752-balanced-a-forced/checkpoint.mjs data/g1752-balanced-a-combinations-v1.json research/g1752-balanced-a/sources-and-status.jsonl.gz . /tmp/G-force-B01-check /tmp/G-force-B01-out 1 simulation/phase21d/mental-traces.jsonl.gz',
 'python3 research/g1752-balanced-a-forced/report.py research/g1752-balanced-a-forced',
 'node research/g1752-balanced-a-forced/audit-library.mjs data/g1752-balanced-a-combinations-v1.json research/g1752-balanced-a/sources-and-status.jsonl.gz . research/g1752-balanced-a-forced /tmp/G-force-audit.json simulation/phase21d/mental-traces.jsonl.gz',
 '~~~','',
 '讀取原有 1,752 份來源清冊時只使用路徑及 SHA，不沿用舊 no_fit 狀態。從第一個未完成批的檢查點續作，已完成且原稿 SHA 不變的新版批次不重審。候選正式採用及劇情是否需要重驗由使用者另行裁決。']
(d/'README.md').write_text('\n'.join(l)+'\n')
