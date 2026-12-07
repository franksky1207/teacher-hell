/** Keep previously approved P2/P3/P4 scene scope while using formal V1 asset bytes.
 * P5 was authored against the complete V1 catalogue. Legacy proof entries
 * only allow archival tests to replay with a pre-unification catalogue.
 */
import {P2_PREVIEW_BACKGROUNDS,p2Entries} from './p2-story-backgrounds-p5-a2779bc5a64a-38c1907b61c9.js';
import {P3_PREVIEW_BACKGROUNDS,p3Entries} from './p3-story-backgrounds-p5-a2779bc5a64a-38c1907b61c9.js';
import {P4_PREVIEW_BACKGROUNDS,p4Entries} from './p4-story-backgrounds-p5-a2779bc5a64a-38c1907b61c9.js';

const key=({scene,variant})=>scene+'/'+variant;
const limited=new Set([...P2_PREVIEW_BACKGROUNDS,...P3_PREVIEW_BACKGROUNDS,...P4_PREVIEW_BACKGROUNDS].map(key));

function approved(story){
 return p4Entries(p3Entries(p2Entries([],story),story),story);
}

export function scopedPBackgroundEntries(entries,story){
 if(story.category==='P5')return entries;
 const byKey=new Map(entries.map(entry=>[key(entry),entry]));
 const allowed=approved(story);
 return [...entries.filter(entry=>!limited.has(key(entry))),
  ...allowed.map(entry=>byKey.get(key(entry))??entry)];
}

export function scopedPBackgroundCatalog(catalog,story){
 if(story.category==='P5')return catalog;
 const next=new Map();
 for(const [scene,record] of catalog){
  const variants=record.variants.filter(variant=>!limited.has(key({scene,variant})));
  if(variants.length)next.set(scene,{...record,variants});
 }
 for(const {scene,group,variant} of approved(story)){
  const record=next.get(scene)??{...catalog.get(scene),group,variants:[]};
  if(!record.variants.includes(variant))next.set(scene,{...record,variants:[...record.variants,variant]});
 }
 return next;
}
