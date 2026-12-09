export const LEGACY_RULES='n1-n8-v1';
export const DIRECT_RULES='phase20-direct-v1';
export const isDirectCareer=world=>world.versions.rules===DIRECT_RULES;

// Prepared 20-B–D openings intentionally remain read-only. A full-flow
// opening must own both real calendar lifecycles, not a transient UI flag.
export const isIntegratedDirectCareer=w=>isDirectCareer(w)&&
 !!w.extensions['teacher-hell/annual-observations']&&!!w.extensions['teacher-hell/homeroom-continuity'];
