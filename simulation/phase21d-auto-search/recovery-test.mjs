import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {mkdtempSync,readFileSync,writeFileSync,rmSync,mkdirSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {fileURLToPath} from 'node:url';
import {journal} from './journal.mjs';
const [mode,dir]=process.argv.slice(2);
if(mode==='fixture-abort'){
 const j=journal(dir);j.add({type:'candidate',candidate:{id:'fixture'}});
 j.add({type:'pair',id:'fixture',index:1});
 writeFileSync(join(dir,'00000003.json.tmp-interrupted'),'{ incomplete write');
 process.kill(process.pid,'SIGKILL');
}else if(mode==='fixture-resume'){
 const j=journal(dir);
 assert.deepEqual(j.events.map(e=>[e.seq,e.type]),[[1,'candidate'],[2,'pair']]);
 assert.equal(j.events[1].index,1);
 j.add({type:'pair',id:'fixture',index:2});
 j.add({type:'round',id:'fixture'});
 j.close();
}else{
 const cwd=fileURLToPath(new URL('../../',import.meta.url)),self=fileURLToPath(import.meta.url);
 const fixture=mkdtempSync(join(tmpdir(),'21d-recovery-proof-'));
 function fixtureRun(m){return spawnSync(process.execPath,[self,m,fixture],{cwd});}
 try{
  const interrupted=fixtureRun('fixture-abort');assert.equal(interrupted.signal,'SIGKILL',interrupted.stderr?.toString());
  const recovered=fixtureRun('fixture-resume');assert.equal(recovered.status,0,recovered.stderr?.toString());
  const j=journal(fixture);assert.deepEqual(j.events.filter(e=>e.type==='pair').map(e=>e.index),[1,2]);j.close();
  const damaged=join(fixture,'00000002.json');
  writeFileSync(damaged,readFileSync(damaged,'utf8').replace('"index":1','"index":9'));
  assert.throws(()=>journal(fixture),/checksum/);
  const proof={status:'PASS',killedAfterPairCommit:true,unfinishedWriteIgnored:true,restoredPairIds:[1,2],duplicatePairs:0,corruptionRejected:true};
  console.log(JSON.stringify(proof));
  if(mode){mkdirSync(mode,{recursive:true});writeFileSync(join(mode,'recovery-proof.json'),JSON.stringify(proof,null,2)+'\n');}
 }finally{rmSync(fixture,{recursive:true,force:true});}
}
