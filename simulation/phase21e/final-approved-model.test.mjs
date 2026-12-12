import assert from 'node:assert/strict';
import {test} from 'node:test';
import {readFileSync} from 'node:fs';
import {GSAT,SUBJECT,astScale,gsatScale,gradeFromPercent,gsatGrade,subjectGrade,scoreGsat,backupState} from './final-approved-model.mjs';
import {run} from './final-approved-replay.mjs';
const read=p=>JSON.parse(readFileSync(new URL(p,import.meta.url),'utf8'));
test('approved formulas use exact coefficients and not a generic grade conversion',()=>{
 assert.deepEqual(Object.values(GSAT),[[44.49,2.19],[35.9572,3.30],[45.44,2.07],[36.18,3],[42.10,3],[55.7287,3.15]]);
 assert.deepEqual(Object.values(SUBJECT),[55,1.2,75,[-5,5],2,[.65,.2,.15]]);
 assert.equal(scoreGsat('英文',75,0),35.9572);
 assert.equal(scoreGsat('數學B',0,-5),0);
 assert.equal(scoreGsat('數學B',100,5),100);
 assert.throws(()=>scoreGsat('數學B',75,5.1));
 assert.equal(gsatScale['社會'].rawMax,144);
 assert.equal(gsatScale['自然'].rawMax,128);
 assert.notEqual(gsatGrade(70,'國文',60),gsatGrade(70,'國文')*4);
});
test('verified-year fallback uses official table and does not ingest the 115 transcriptions',()=>{
 assert.deepEqual(astScale['數學乙'].years,[114]);
 assert.deepEqual(astScale['數學甲'].years,[111,112,113,114]);
 assert.deepEqual(Object.values(astScale).map(s=>+s.width.toFixed(8)),[1.4885425,1.66667,1.5724175,1.5271225,1.536835,1.493,1.52096,1.45583]);
 assert.equal(gradeFromPercent(92.08,1.58750,100,60),58);
 assert.equal(gradeFromPercent(92.09,1.58750,100,60),59);
 assert.equal(subjectGrade(98.33,'數學乙'),59);
 assert.equal(subjectGrade(98.34,'數學乙'),60);
 assert.equal(subjectGrade(100,'數學乙'),60);
 assert.equal(subjectGrade(0,'數學乙'),0);
 assert.equal(subjectGrade(null,'數學乙'),null);
 assert.equal(subjectGrade(60,'英文'),null);
 // On real raw scale 144, the first threshold 1.5% maps to 2.16 raw points.
 assert.equal(gradeFromPercent(2.16/144*100,1.5,144,60),1);
 assert.equal(gradeFromPercent(2.17/144*100,1.5,144,60),2);
});
const planned={acceptedPath:true,routeVerified:true}, enrolled={inTime:true,validChoice:true};
const docs={verified:true,routeAccepts:true,equivalenceVerified:true,supportingEvidence:true,diploma:false};
const review={completed:true,published:true,meetsMinimum:true,decision:'regular',withinCapacity:true};
test('backup cannot bypass route consent, timely application, eligibility or selection',()=>{
 assert.equal(backupState({...planned,confirmedOther:true}),'ineligible');
 assert.equal(backupState({...planned,employment:true}),'ineligible');
 assert.equal(backupState({...planned,acceptedPath:false}),'ineligible');
 assert.equal(backupState(planned),'planned');
 assert.equal(backupState({...planned,registration:{...enrolled,inTime:false}}),'invalid-registration');
 assert.equal(backupState({...planned,registration:enrolled}),'registered');
 assert.equal(backupState({...planned,registration:enrolled,documents:{...docs,supportingEvidence:false},selection:review,confirmed:{inTime:true,receipt:'x'}}),'documents-not-approved');
 assert.equal(backupState({...planned,registration:enrolled,documents:docs}),'documents-approved');
 assert.equal(backupState({...planned,registration:enrolled,documents:docs,selection:{...review,published:false}}),'review-pending');
});
test('backup distinguishes rejected, waitlist, capacity, unconfirmed and proven confirmation',()=>{
 const b={...planned,registration:enrolled,documents:docs};
 assert.equal(backupState({...b,selection:{...review,meetsMinimum:false}}),'rejected');
 assert.equal(backupState({...b,selection:{...review,decision:'waitlist'}}),'waitlist');
 assert.equal(backupState({...b,selection:{...review,decision:'waitlist',promoted:true,withinCapacity:false}}),'unconfirmed');
 assert.equal(backupState({...b,selection:review,confirmed:{inTime:true}}),'admitted-pending');
 assert.equal(backupState({...b,selection:review,confirmed:{inTime:true,receipt:'x'}}),'confirmed');
});
test('approved four-seed result replays exactly with all 30 fixed models, one seat and no official receipts invented',()=>{
 const {scores,...r}=run();assert.deepEqual(r,read('./final-approved-results.json'));assert.equal(Object.keys(r.compiledAdmission).length,30);
 assert.deepEqual(r.earlier,{stars:14,application:84,technical:34,special:1});
 assert.equal(r.compiledAdmission['technical-2'].screenFloor,4);
 assert.equal(r.compiledAdmission['group1-tier2'].meritFloor,70);
 assert.deepEqual(r.compiledAdmission['group4-tier2'].weights,[.3,.35,.35]);
 assert.equal(r.distribution['distribution-admitted'],12);
 assert.equal(r.distribution['internal-protection'],15);
 assert.equal(r.evidence.verifiedOfficialAugustPreferences,0);
 assert.equal(r.gsatGradeChanges.length,1);
 assert.equal(r.admissionConfirmationChanges.length,2);
});
