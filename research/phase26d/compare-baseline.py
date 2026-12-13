#!/usr/bin/env python3
"""Compare only passing, paired observations; crashed baseline values aren't timed reference points."""
import json
import sys
from pathlib import Path
baseline, candidate = Path(sys.argv[1]), Path(sys.argv[2])
old = {
    row['name']: row
    for name in ('browser-player.json','browser-reopened.json')
    for row in json.loads((baseline/name).read_text())['cases']
}
current = json.loads(candidate.read_text())
alias = {'player-export-first-large-slot':'player-export'}
for row in current['cases']:
    name = row['name']
    if (prev := old.get(alias.get(name, name))) is None or row.get('status')=='started':
        continue
    reduced = (
        round(100*(1-row['ms']/prev['ms']),2)
        if all(x.get('status')=='ok' for x in (prev, row)) else None
    )
    print(name, prev['status'], prev['ms'], row['status'], row['ms'], reduced)
