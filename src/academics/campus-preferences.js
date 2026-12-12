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
