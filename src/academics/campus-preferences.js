/** Stable individual tastes for academically equivalent named offerings.
 * This is choice ordering only: it never sees classmates or seat counts. */
export const CAMPUS_PREFERENCE_POLICY='named-campus-individual-preferences-v1';
function mixedWord(parts){
 let n=2166136261;
 for(const c of JSON.stringify(parts))n=Math.imul(n^c.charCodeAt(0),16777619);
 // Avalanche related school/department IDs before comparing keys.
 n=Math.imul(n^(n>>>16),0x85ebca6b);
 n=Math.imul(n^(n>>>13),0xc2b2ae35);
 return (n^(n>>>16))>>>0;
}
export function campusPreferenceKey(seed,personId,programme){
 const base=[CAMPUS_PREFERENCE_POLICY,seed,personId];
 const {universityId,departmentId}=programme.binding;
 return 2*mixedWord([...base,'school',universityId])+
  3*mixedWord([...base,'department',departmentId])+
  mixedWord([...base,'pair',programme.id]);
}

/** Academic fit shapes new simulated preferences, not admission eligibility.
 * Existing cutoffs, seat counts, score formulas and submitted choices are
 * intentionally outside this module. */
export const CAMPUS_TIER_FIT_POLICY='named-campus-subject-tier-fit-v1';
export function academicTargetTier(score100,{percentile,technical=false}={}){
 if(!Number.isFinite(score100))return null;
 // Soft fit bands expressed in the route's own official score scale.
 const tier=score100>=70?2:score100>=60?1:0;
 return Math.min(tier,technical?1:2,Number.isFinite(percentile)&&percentile>25?1:2);
}
export function tierFitDistance(tier,target){
 if(target===null)return 0;
 // When equally far, prefer a realistic option, not an aspirational one.
 return Math.abs(tier-target)*2+Number(tier>target);
}
