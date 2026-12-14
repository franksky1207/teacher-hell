/** Research-only, no formal validation. Feed a separately validated legal v3.
 * No escaping of the source through receipt or persistence. Full journals are restored.
 * For complete terminal saves, this preserves other envelope fields but does not simulate
 * teacher-freeze/July-August; the shared-prefix requirement is still enforced.
 */
import assert from 'node:assert/strict';
const runtime=w=>w.extensions['teacher-hell/world'];
export function withJournal(w,history,commits){
 const ex=w.extensions;
 return {...w,extensions:{...ex,'teacher-hell/world':{...runtime(w),history,commits}}};
}
export function splitAtOpening(v3){
 assert(v3?.kind==='teacher-hell-save'&&v3.version===3&&v3.world&&v3.opening,'Require a v3 with opening');
 const {world,opening,...envelope}=v3;
 const a=runtime(world),b=runtime(opening);
 for(const field of ['history','commits']){
  assert(Array.isArray(a[field])&&Array.isArray(b[field]));
  assert(b[field].every((r,i)=>JSON.stringify(r)===JSON.stringify(a[field][i])),field+' differs at opening prefix');
 }
 return {envelope,keys:Object.keys(v3),hot:withJournal(world,a.history.slice(b.history.length),a.commits.slice(b.commits.length)),
  retry:withJournal(opening,[],[]),archives:[{history:b.history,commits:b.commits}]};
}
export function reassembleSplit({envelope,keys,hot,retry,archives}){
 const history=archives.flatMap(a=>a.history),commits=archives.flatMap(a=>a.commits);
 const existing={...envelope,world:withJournal(hot,history.concat(runtime(hot).history),commits.concat(runtime(hot).commits)),
  opening:withJournal(retry,history,commits)};
 return Object.fromEntries(keys.map(k=>[k,existing[k]]));
}
