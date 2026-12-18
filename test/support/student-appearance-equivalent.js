import assert from 'node:assert/strict';
const K='teacher-hell/world';
const isP29=c=>JSON.parse(c.request).operations.some(op=>op.type.startsWith('p29-'));
export function equivalent(w0,w1){
 const a=structuredClone(w0),b=structuredClone(w1);
 const ar=a.extensions[K],br=b.extensions[K];
 delete ar.studentAppearance;delete br.studentAppearance;
 delete ar.revision;delete br.revision;
 ar.history=ar.history.filter(h=>h.type!=='student-appearance-v1');
 br.history=br.history.filter(h=>h.type!=='student-appearance-v1');
 ar.commits=ar.commits.filter(c=>!isP29(c));br.commits=br.commits.filter(c=>!isP29(c));
 assert.equal(ar.history.length,br.history.length,'Non-P29 history row count changed');
 assert.equal(ar.commits.length,br.commits.length,'Non-P29 transaction count changed');
 // Only map mechanically generated identifiers at their corresponding original
 // ordinal; compare every remaining field (including numeric draws, RNG streams,
 // complete world values, row data and formal operation payload).
 const map=new Map(),orders=new Map();
 for(const [i,h] of br.history.entries()){map.set(h.id,ar.history[i].id);orders.set(h.order,ar.history[i].order);}
 for(const [i,h] of br.commits.entries())map.set(h.id,ar.commits[i].id);
 const normalize=value=>{
   if(typeof value==='string'){
    if(map.has(value))return map.get(value);
    if(value.startsWith('{')){
      try{const parsed=JSON.parse(value);if(parsed.operations&&parsed.expectedRevision!==undefined){delete parsed.expectedRevision;return JSON.stringify(normalize(parsed));}}catch{}
    }
    const idx=value.indexOf(':[');
    if(idx>=0){
     try{return value.slice(0,idx+1)+JSON.stringify(JSON.parse(value.slice(idx+1)).map(normalize));}catch{}
    }
    return value;
   }
   if(Array.isArray(value))return value.map(normalize);
   if(value&&typeof value==='object')return Object.fromEntries(Object.entries(value).map(([k,v])=>[normalize(k),normalize(v)]));
   return value;
 };
 // Existing formal row order is preserved with P29-only insertions removed.
 for(const key of ['history','facts','claims','knowledge','disclosures','stages','effects'])
  for(const row of br[key]??[])if(Object.hasOwn(row,'order')&&orders.has(row.order))row.order=orders.get(row.order);
 for(const w of [ar,br])for(const c of w.commits){delete c.revision;const r=JSON.parse(c.request);delete r.expectedRevision;c.request=r;}
 const diffs=[];function diff(x,y,path='$'){if(diffs.length>=20||Object.is(x,y))return;if(x&&y&&typeof x==='object'&&typeof y==='object'&&Array.isArray(x)===Array.isArray(y)){const keys=new Set([...Object.keys(x),...Object.keys(y)]);for(const k of keys){if(!Object.hasOwn(x,k)||!Object.hasOwn(y,k))diffs.push({path:path+'.'+k,actual:x[k],expected:y[k]});else diff(x[k],y[k],path+'.'+k);}return;}diffs.push({path,actual:x,expected:y});}
 diff(normalize(b),a);assert.equal(diffs.length,0,JSON.stringify(diffs).slice(0,5000));
}
