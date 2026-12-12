import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const load = file => JSON.parse(readFileSync(new URL(file, import.meta.url)));
const july = load("./ceec-ast-111-115.json");
const gsat = load("./ceec-gsat-distribution-111-115.json");
const gsatSource15 = load("./ceec-111-115.json");
const roundWidth = (meanInCents, max) => Math.floor((meanInCents * 1000 + max / 2) / max) / 1e5;

// Compare published open-lower, closed-upper intervals using integer cents.
// width5 is an official five-decimal width in units of 10^-5 raw points.
export function roundedBoundaryCents(width, grade) {
  const width5 = Math.round(width * 1e5);
  return Math.floor((width5 * grade + 500) / 1000);
}
export function gradeAtRawCents(rawCents, width, maxGrade) {
  assert(Number.isInteger(rawCents) && rawCents >= 0 && width > 0);
  if (rawCents === 0) return 0;
  for (let g = 1; g < maxGrade; g++) {
    if (rawCents <= roundedBoundaryCents(width, g)) return g;
  }
  return maxGrade;
}
export function gradeAtGamePercent(score, normalizedWidth, maxGrade = 60) {
  assert(Number.isFinite(score) && score >= 0 && score <= 100 && normalizedWidth > 0);
  return score === 0 ? 0 : Math.min(maxGrade, Math.ceil(score / normalizedWidth));
}

// A second, independently spot-checked pair of non-top endpoints from the 114 table.
assert.equal(gradeAtRawCents(9208,1.58750,60),58);
assert.equal(gradeAtRawCents(9209,1.58750,60),59);
assert.equal(gradeAtGamePercent(92.08,1.58750),59);
assert.equal(gradeAtRawCents(9833,1.66667,60),59);
assert.equal(gradeAtRawCents(9834,1.66667,60),60);
const astCases = [];
let ceilDiffs = 0;
assert.deepEqual(july.years.map(row => row.year), [111,112,113,114,115]);
assert.deepEqual(july.years.slice(0,3).map(row => [row.width[1],row.rawMax[1],row.fiveMarks[1]]), Array.from({length:3},()=>[null,null,null]));
for (const {year, width, rawMax, officialGrade60Lower} of july.years) {
  if (!officialGrade60Lower) continue; // not replaced with guessed table bounds
  for (const [i, cutoff] of officialGrade60Lower.entries()) {
    if (cutoff === null) continue;
    const w=width[i], n=Math.round(cutoff*100);
    assert.equal(roundedBoundaryCents(w,59),n);
    assert.equal(gradeAtRawCents(n,w,60),59);
    assert.equal(gradeAtRawCents(n+1,w,60),60);
    assert.equal(gradeAtRawCents(0,w,60),0);
    assert.equal(gradeAtRawCents(rawMax[i]*100,w,60),60);
    assert.equal(gradeAtGamePercent(0,w),0);
    assert.equal(gradeAtGamePercent(100,w),60);
    const z=gradeAtGamePercent(cutoff,w);
    if (z!==59) ceilDiffs++;
    astCases.push({year,subject:july.subjects[i],raw59Upper:cutoff,officialGrade:59,plainCeilAtBoundary:z});
  }
}

const grade15Cutoffs=[[74.76,86.92,77.86,92.38,115.67,112.72],[73.07,85.61,89.25,89.33,109.81,106.01],[74.06,86.74,86.34,86.10,113.91,112.55],[74.06,86.39,85.77,88.06,107.65,110.25],[71.48,85.36,80.13,87.00,109.22,110.67]];
assert.equal(roundWidth(9235,15),6.15667);
assert.equal(roundWidth(9235,60),1.53917);
const gsatCases=[];
const near=(x,y)=>assert(Math.abs(x-y)<1e-10);
for (const [y,r] of gsat.years.entries()) for(const [i,w] of r.width.entries()) {
  assert.equal(w,gsatSource15.years[y].width[i]);
  assert.equal(r.rawMax[i],gsatSource15.years[y].rawMax[i]);
  const cents=Math.round(w*1500);
  assert.equal(roundWidth(cents,15),w);
  assert.equal(roundWidth(cents,60),r.width60[i]);
  assert.equal(roundedBoundaryCents(w,14),Math.round(grade15Cutoffs[y][i]*100));
  near(r.normalizedWidth60[i],r.width60[i]*100/r.rawMax[i]);
  gsatCases.push({year:r.year,subject:gsat.subjects[i],topMeanRaw:cents/100,grade15Width:w,grade60Width:r.width60[i]});
}
july.subjects.forEach((_,i)=>{
  const rows=july.years.filter(r=>r.width[i]!==null);
  assert.equal(rows.length,july.sampleCounts[i]);
  near(july.normalizedMean[i],rows.reduce((s,r)=>s+r.width[i]*100/r.rawMax[i],0)/rows.length);
});
gsat.subjects.forEach((_,i)=>near(gsat.normalizedMean60[i],gsat.years.reduce((s,r)=>s+r.normalizedWidth60[i],0)/gsat.years.length));
const gsExample={year:115,subject:"國文",score100:70,grade15:gradeAtGamePercent(70,gsat.years[4].width[0],15), grade60:gradeAtGamePercent(70,gsat.years[4].normalizedWidth60[0])};
assert.equal(gsExample.grade15,14);assert.equal(gsExample.grade60,55);
console.log(JSON.stringify({astTopBoundaryCases:astCases.length,astPlainCeilBoundaryDifferences:ceilDiffs,astCases:astCases.filter(x=>x.plainCeilAtBoundary!==59),gsat15BoundaryCases:gsatCases.length,gsat60RecoveredWidths:gsatCases.length,gsatAnnualExample:gsExample,astUnverifiedTableYears:july.years.filter(y=>!y.officialGrade60Lower).map(y=>y.year)},null,2));
