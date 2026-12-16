#!/usr/bin/env python3
"""Validate P-03 copy, without modifying story data. Python 3.10+, standard library."""
import argparse
from collections import Counter, defaultdict
from difflib import SequenceMatcher
from hashlib import sha256
import json
from pathlib import Path
import re
import sys
import unicodedata

FOLDER = Path("content/narration/transitions")
POOLS = {"weekday": 3600, "holiday-morning": 300, "holiday-afternoon": 300, "holiday-evening": 300}
REFERENCES = {
    "web/assets/zero-tg-day-lines.json": 100,
    "content/events-v1/P/P1/零事件旁白.json": 300,
    "content/events-v1/P/P4/零事件旁白.json": 104,
}
REFERENCE_SHA256 = dict(zip(REFERENCES, (
    "787a01dd52963e55572621784d714ce4c7997d7666d24187d0823e4baad5e69c",
    "bab242ebaf5af489b7569e1807a32eda4b17efa9a12a01cef91fb28d91c17337",
    "e27d5e7d119bbbf4c257fe820392558314f5edce524d7819a45fdcbe6fd4d2b2",
)))
SELECTION = {"mode": "sequential-cycle", "onExhausted": "wrap-to-first", "random": False, "shuffle": False, "indexScope": "per-pool"}
HAN = re.compile(r"[\u3400-\u4dbf\u4e00-\u9fff]")
# Integer half-seconds keep the editorial timing totals exact.
DURATION_BANDS = ((12, 15, 4), (16, 20, 5), (21, 25, 6), (26, 30, 7))
CONTRAST = re.compile(r"反倒|反而|倒比|總比|不一定|未必|只好|卻|才")
def duration_distribution(lengths):
    counts = {f"{a}–{b}": sum(lengths[n] for n in range(a,b+1))
              for a,b,_ in DURATION_BANDS}
    half_seconds = sum(h*counts[f"{a}–{b}"] for a,b,h in DURATION_BANDS)
    n = sum(counts.values())
    return dict(counts=counts, validLines=n, totalSeconds=half_seconds/2,
                averageSeconds=round(half_seconds/(2*n), 6) if n else None)

RISK = {
    "weekday": r"早自習|午休|午餐|中午|清晨|早晨|傍晚|深夜|凌晨|放學後|晚自習|第[一二三四五六七八九十]節|最後一堂|下雨|下雪|寒假|暑假|寒輔|暑輔|高[一二三]|期末|期初|春節|國定假日|全班都|你(?:走|看|吃|回|到|收到|已經|正在|剛才)|今天[一已沒被]|(?:家長|學生).{0,7}(?:投訴|打架|處分|住院|退學)",
    "holiday-morning": r"午睡後|晚餐後|剛吃完|已出門|睡過頭|明天一定|春節|除夕",
    "holiday-afternoon": r"(?:今天)?(?:上午|早上).{0,8}(?:已|剛|買|去過|回來|吃完)|明天一定|春節|除夕",
    "holiday-evening": r"剛回家|已經睡|已出門|明天(?:上課|要上課|是星期一|得上課)|春節|除夕",
}
NON_TW = re.compile(r"視頻|質量|程序員|鼠標|信息|屏幕|打印|軟件|哔|课|学|声|灯|听|时|间|还|这|电|门|发|说|写|业|纸|觉|别处|宽|钩|铃|张|边|条|将|墙|锁|显|过|进|个|实|态|数|归|断|变|远|线|组|种|开|备|对|样|术|网|则")
# Topic neighborhoods intentionally broad. Presence is not a defect; this report
# groups observations for editorial comparison, not a semantic pass/fail score.
THEMES = {
    "light-and-reflection": r"反光|倒影|玻璃.{0,5}照|窗.{0,5}(?:透光|光線)|照明|門縫.{0,4}光|燈.{0,5}影",
    "hearing-in-quiet": r"安靜.{0,10}聽|夜.{0,8}聲音|隔[著了]?牆|回音|平常.{0,8}聽不",
    "delayed-work": r"工作.{0,10}(?:明天|隔天|不急)|明天.{0,10}(?:工作|清單)|訊息.{0,8}(?:不急|再回)|晚點.{0,8}(?:再回|再想)",
    "time-and-schedules": r"課表|時間表|時刻表|行事曆|表定|末班|壓線|時間{1,2}不夠|報時",
    "affect-and-attention": r"精神|費神|耐心|想太多|注意力|累|疲倦|放空|分心",
    "labels-and-records": r"標籤|抬頭|表格|欄位|簽名|閱覽|便條|檔名|存檔|聯絡簿",
    "paper-and-writing": r"粉筆|原子筆|墨水|紙張|書頁|橡皮擦|白板筆|翻頁|影印",
    "walking-and-entries": r"走廊|樓梯|轉角|門牌|門把|出口|通道|騎樓",
}
PLACEHOLDER = re.compile(r"TODO|TBD|待補|佔位(?:文字|文案|符號)|占位(?:文字|文案|符號)|測試文案|示例文案|^\s*(?:第?[0-9０-９]+[、.．：:])", re.I)

def normalize(s):
    return "".join(c for c in unicodedata.normalize("NFKC", s)
                   if not (c.isspace() or unicodedata.category(c)[0] in "PZ"))

def grams(s, n):
    return {s[i:i+n] for i in range(len(s)-n+1)}

def main():
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("--root", type=Path, default=Path("."))
    cli.add_argument("--report", type=Path, help="Optional detailed JSON receipt")
    cli.add_argument("--partial", action="store_true", help="Allow checkpoint counts smaller than target, not final acceptance")
    args = cli.parse_args()
    errors, prompts, docs, occurrences, rows = [], [], {}, defaultdict(list), []
    for relative, target in REFERENCES.items():
        raw = (args.root / relative).read_bytes()
        doc = json.loads(raw.decode("utf-8"))
        seq = doc["lines"] if "lines" in doc else [s for p in doc["pools"] for s in p["lines"]]
        docs[relative] = dict(count=len(seq), sha256=sha256(raw).hexdigest())
        if len(seq) != target or docs[relative]["sha256"] != REFERENCE_SHA256[relative]:
            errors.append(f"{relative}: original reference count or SHA-256 changed (expected {target} lines)")
        for i, s in enumerate(seq, 1):
            key = normalize(s)
            row = (relative, i, s, key, True)
            rows.append(row)
            occurrences[key].append(row)
    all_lengths = Counter()
    contrasts = {}
    for pool, target in POOLS.items():
        relative = FOLDER / (pool + ".json")
        f = args.root / relative
        if args.partial and not f.exists():
            continue
        try:
            raw = f.read_bytes()
            d = json.loads(raw.decode("utf-8"))
            seq = d["lines"]
            if not isinstance(seq, list) or not seq:
                raise ValueError("nonempty lines array required")
        except (OSError, ValueError, KeyError, TypeError) as e:
            errors.append(f"{relative}: {e}")
            continue
        need = dict(version=1, id=pool, category=pool, lineCount=len(seq), selection=SELECTION)
        if any(d.get(k) != v for k, v in need.items()) or set(d) != set(need) | {"lines"}:
            errors.append(f"{relative}: schema or selection")
        if len(seq) > target or not args.partial and len(seq) != target:
            errors.append(f"{relative}: expected {target}, got {len(seq)}")
        exact_length = Counter()
        contrast_lines = Counter()
        contrast_count = 0
        for i, s in enumerate(seq, 1):
            loc = f"{pool}:{i}"
            if not isinstance(s, str) or not s.strip() or s != s.strip() or PLACEHOLDER.search(s):
                errors.append(f"{loc}: invalid string or placeholder")
                continue
            n = len(HAN.findall(s))
            exact_length[n] += 1
            mentions = set(CONTRAST.findall(s))
            contrast_count += bool(mentions)
            contrast_lines.update(mentions)
            if not 12 <= n <= 30 or not re.fullmatch(r"[^。！？?!\r\n]+。", s):
                errors.append(f"{loc}: sentence count, punctuation or Han length {n}")
            m = re.search(RISK[pool], s) or NON_TW.search(s)
            if m:
                prompts.append(dict(pool=pool, line=i, match=m.group(), text=s))
            key = normalize(s)
            row = (pool, i, s, key, False)
            rows.append(row)
            occurrences[key].append(row)
        short = sum(v for k,v in exact_length.items() if 12 <= k <= 24)
        if short / len(seq) < .8:
            errors.append(f"{relative}: fewer than 80% of lines in 12–24 Han chars")
        docs[pool] = dict(count=len(seq), sha256=sha256(raw).hexdigest(), preferredLength=short,
                          lengths=dict(sorted(exact_length.items())), duration=duration_distribution(exact_length))
        all_lengths.update(exact_length)
        contrasts[pool] = dict(any=contrast_count, perTerm=dict(contrast_lines))
    dup = [[r[:3] for r in group] for group in occurrences.values() if len(group) > 1 and any(not r[4] for r in group)]
    prefixes, suffixes, inverted = defaultdict(list), defaultdict(list), defaultdict(list)
    near, adjacent, recurring, folds = [], [], [], []
    themes = {k: [] for k in THEMES}
    pool_size = {pool: docs.get(pool, {}).get("count", 0) for pool in POOLS}
    def position(r):
        return dict(pool=r[0], line=r[1], text=r[2])
    row_index = {(row[0], row[1]): j for j,row in enumerate(rows) if not row[4]}
    local_pairs = Counter()
    for j, row in enumerate(rows):
        pool, index, s, key, legacy = row
        if not legacy:
            prefixes[(pool, key[:4])].append(row)
            suffixes[(pool, key[-4:])].append(row)
        for topic, pattern in THEMES.items():
            if re.search(pattern, s):
                themes[topic].append(position(row))
        # A masked-clause view catches similar framing with near-synonyms even
        # where exactly matching trigrams are sparse. Emit buckets for review.
        if not legacy and "，" in s:
            a, b = map(normalize, s.split("，",1))
            prefix = re.match(r"(?:有些|有的|不是|不必|不用|越|假日|午後|下午|晚上|夜裡|早晨|早上|在|同一)",a)
            hinge = re.search(r"反而|才|倒|卻|就|還是|一樣|不一定|未必|更",b)
            if prefix and hinge:
                folds.append(dict(pool=pool, line=index, frame=prefix.group()+"…，…"+hinge.group()+"…", text=s))
        g3 = grams(key, 3)
        g2 = grams(key, 2)
        possible = set()
        for token in g3:
            possible.update(inverted[token])
            inverted[token].append(j)
        if not legacy:
            length = pool_size[pool]
            local = {row_index[(pool, (index-1+offset) % length + 1)]
                     for offset in range(-10,11)
                     if (pool, (index-1+offset) % length + 1) in row_index}
            local = {i for i in local if i < j}
            possible.update(local)
            local_pairs[pool] += len(local)
        else:
            local = set()
        for i in sorted(possible):
            old = rows[i]
            if legacy and old[4] or old[3] == key:
                continue
            other = old[3]
            if i not in local and not .65 <= len(key)/max(1, len(other)) <= 1/.65:
                continue
            g_old = grams(other, 3)
            jac = len(g3 & g_old)/max(1, len(g3 | g_old))
            g_old2 = grams(other, 2)
            bi = len(g2 & g_old2)/max(1, len(g2 | g_old2))
            if i not in local and jac < .18 and bi < .40 and key[:4] != other[:4] and key[-4:] != other[-4:]:
                continue
            diff = SequenceMatcher(None,key,other,autojunk=False)
            ratio = diff.ratio()
            longest = diff.find_longest_match().size
            left, right = position(old), position(row)
            same_pool = not legacy and pool == old[0]
            delta = abs(index-old[1])
            near_order = same_pool and min(delta, pool_size[pool]-delta) <= 10
            metrics = dict(bigramJaccard=round(bi,3), trigramJaccard=round(jac,3), sequenceRatio=round(ratio,3), longestPhrase=longest)
            pair = dict(a=left,b=right,**metrics)
            if bi >= .58 or jac >= .45 or ratio >= .78 or (longest >= 10 and ratio >= .63) or (key[:4] == other[:4] and key[-4:] == other[-4:] and ratio >= .65):
                near.append(pair)
            if near_order and (ratio >= .60 or jac >= .25 or longest >= 7):
                adjacent.append(pair)
    # A shared complete half-sentence is useful evidence of template reuse,
    # even when punctuation changed or the other clause is unrelated.
    clauses = defaultdict(list)
    for row in rows:
        for fragment in re.split(r"[，：；。！？]", row[2]):
            key = normalize(fragment)
            if len(key) >= 9:
                clauses[key].append(row)
    repeated_clauses = [
        dict(fragment=key, locations=[position(r) for r in matches])
        for key, matches in sorted(clauses.items())
        if len({(r[0],r[1]) for r in matches}) >= 2 and any(not r[4] for r in matches)
    ]
    for side,mapping in (("prefix",prefixes),("suffix",suffixes)):
        for (pool, fragment), found in sorted(mapping.items()):
            if len(found) >= 5:
                recurring.append(dict(pool=pool, side=side, fragment=fragment, lines=[r[1] for r in found]))
    result = dict(mode="checkpoint" if args.partial else "final-structure", files=docs, errors=errors,
                  exactDuplicates=dup, highSimilarity=near, nearInPlayback=adjacent, repeatedAffixes=recurring, sharedClauses=repeated_clauses,
                  contextFlags=prompts, editorialTopicGroups=themes, clauseFrames=folds,
                  plannedDuration=duration_distribution(all_lengths), contrastMarkers=contrasts,
                  cyclicPairsScanned=dict(local_pairs), manualReviewRequired=True)
    if args.report:
        args.report.write_text(json.dumps(result, ensure_ascii=False, indent=2)+"\n", encoding="utf-8")
    print(json.dumps(dict(count=sum(pool_size.values()), referenceCount=sum(x["count"] for k,x in docs.items() if k in REFERENCES),
                          errors=errors, exactDuplicates=len(dup), highSimilarity=len(near), nearInPlayback=len(adjacent),
                          repeatedAffixes=len(recurring), sharedClauses=len(repeated_clauses), contextFlags=len(prompts),
                          plannedDuration=result["plannedDuration"], cyclicPairsScanned=result["cyclicPairsScanned"]),ensure_ascii=False,indent=2))
    return 1 if errors or dup else 0

if __name__ == "__main__":
    sys.exit(main())
