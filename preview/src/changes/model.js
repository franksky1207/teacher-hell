import { finite, probability } from '../numeric/math.js';
import { assertShape, identifier } from '../player/panel.js';

export const SHOCK_RANGES = Object.freeze(Object.fromEntries(Object.entries({daily:[1,5],ordinary:[5,12],major:[12,25],extreme:[25,50]}).map(([k,v])=>[k,Object.freeze(v)])));
/** Reference-centered triangular magnitude with explicit small and heavy-tail components. */
export function validateShock({severity,direction,scale}) {
  if (!Object.hasOwn(SHOCK_RANGES,severity) || ![-1,0,1].includes(direction)) throw new RangeError('Invalid shock classification');
  finite(scale); if (scale<0) throw new RangeError('Negative shock scale');
}
export function shockDelta(parameters,rng) {
  validateShock(parameters);
  const {severity,direction,scale}=parameters;
  if (direction===0 || scale===0) return 0;
  const [lo,hi]=SHOCK_RANGES[severity], branch=rng.next();
  let magnitude;
  if (branch<.1) magnitude=lo*rng.next();
  else if (branch<.95) magnitude=lo+(hi-lo)*(rng.next()+rng.next())/2;
  else magnitude=hi*(1+2*rng.next());
  const result=direction*magnitude*scale*(direction<0?1.15:1);
  finite(result); return result;
}

// Read-only compatibility for existing v3 numerical receipts, not a recovery engine.
export const LEGACY_RECOVERY_KINDS=Object.freeze(['rest','weekend','hobby','family','travel','leave','support','counseling','holiday']);
export function validateRecovery(context) {
  assertShape(context,['kind','periodId','startHour','hours','availableHours','resources','permitted']);
  identifier(context.kind);identifier(context.periodId);
  if (!LEGACY_RECOVERY_KINDS.includes(context.kind)) throw new RangeError('Unknown recovery context');
  for(const key of ['startHour','hours','availableHours']) finite(context[key]);
  probability(context.resources);
  if (context.permitted!==true || context.resources===0 || context.startHour<0 || context.hours<=0 || context.availableHours>24 || context.hours>context.availableHours || context.startHour+context.hours>24) throw new RangeError('Recovery lacks time, permission or resources');
  return context;
}
