/** Snapshot append-only journal for GitHub backup; does not change active run. */
import assert from 'node:assert/strict';
import {readFileSync,readdirSync,mkdirSync,writeFileSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {gzipSync,gunzipSync} from 'node:zlib';
import {sha} from './engine.mjs';
const checkpoint=resolve(process.argv[2]),out=resolve(process.argv[3]);
mkdirSync(out,{recursive:true});
if(process.argv[4]==='--restore'){
 const manifest=JSON.parse(readFileSync(join(checkpoint,'checkpoint.json')));
 const target=join(out,'events');mkdirSync(target,{recursive:true});
 assert.equal(readdirSync(target).length,0,'Only restore into an empty journal directory');
 let seq=0,prev=null;
 for(const part of manifest.parts){
  const bytes=readFileSync(join(checkpoint,part.file));
  assert.equal(sha(bytes),part.sha256);
  for(const line of gunzipSync(bytes).toString('utf8').trim().split('\n')){
   const {digest,...e}=JSON.parse(line);
   assert.equal(e.seq,++seq);assert.equal(e.prev,prev);assert.equal(digest,sha(JSON.stringify(e)));
   writeFileSync(join(target,String(seq).padStart(8,'0')+'.json'),line+'\n',{flag:'wx'});
   prev=digest;
  }
 }
 assert.equal(seq,manifest.count);console.log('RESTORED '+seq);process.exit(0);
}
const path=join(checkpoint,'events');
const list=readdirSync(path).filter(x=>/^\d{8}\.json$/.test(x)).sort();
const parts=[],rounds=[];let prev=null,total=0,active=null,pairs=0,finished=false;
for(let n=0;n<list.length;n+=80){
 const lines=[];
 for(const file of list.slice(n,n+80)){
  const line=readFileSync(join(path,file),'utf8').trim(), {digest,...e}=JSON.parse(line);
  assert.equal(e.seq,++total);assert.equal(e.prev,prev);assert.equal(digest,sha(JSON.stringify(e)));
  prev=digest;lines.push(line);
  if(e.type==='candidate'){active=e.candidate;pairs=0;}
  if(e.type==='pair')pairs++;
  if(e.type==='round'){rounds.push(e.report);active=null;pairs=0;}
  if(e.type==='finished')finished=true;
 }
 const file='events-'+String(n+1).padStart(8,'0')+'.jsonl.gz';
 const b=gzipSync(lines.join('\n')+'\n');writeFileSync(join(out,file),b);parts.push({file,sha256:sha(b)});
}
const view={status:finished?'COMPLETE':'IN_PROGRESS',count:total,parts,rounds,active,pairs,
 leaderBoard:rounds.filter(x=>x.summary.eligible).sort((a,b)=>a.summary.error-b.summary.error).slice(0,5)};
writeFileSync(join(out,'checkpoint.json'),JSON.stringify(view,null,2)+'\n');
for(const round of rounds)writeFileSync(join(out,'round-'+String(round.round).padStart(4,'0')+'-'+round.id+'.json'),JSON.stringify(round,null,2)+'\n');
console.log(JSON.stringify({events:total,rounds:rounds.length,pairs,eligible:view.leaderBoard.length,finished}));
