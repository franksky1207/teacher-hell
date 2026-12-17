// Research-only probes. Run against an untouched checkout of the audited commit.
// node research/seven-preexisting-regression-failures-probe-20261218.mjs [checkout root] [story|rescue|both]
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';
const root=pathToFileURL(resolve(process.argv[2]??'.')+'/');
const mode=process.argv[3]??'both';
const from=p=>import(new URL(p,root));
const report=(name,data)=>console.log(JSON.stringify({name,...data}));
if (['both','story'].includes(mode)){
 const {beginDemo,completeRoute}=await from('test/support/story-scenario.js');
 const {requireValue}=await from('src/numeric/record.js');
 const {deriveWorldPanel}=await from('src/social/reputation.js');
 const initial=beginDemo(),a=completeRoute('listen'),b=completeRoute('angry');
 const snapshots=[['before',initial],['listen',a],['angry',b]].map(([name,o])=>{
  const n=o.world.numeric.evolution.world,t=o.world.identity.playerId,p=o.world.events.find(e=>e.id===o.eventId).participantIds[0],k=JSON.stringify([p,t]),v=(r,c)=>r?requireValue(r,c):null;
  return {name,teacher:v(n.player.current.person,'2-1'),student:v(n.people[p].values,'1-3'),relationship:['5-1','5-4'].map(c=>v(n.relationships[k]?.values,c)),rep:['8-1','8-2'].map(c=>v(n.reputations[k]?.values,c)),direct:!!n.player.abilities,panel:deriveWorldPanel(n),sameEvent:o.eventId===initial.eventId};
 });
 assert.deepEqual(snapshots[1].panel,snapshots[2].panel);
 assert.notEqual(snapshots[1].teacher,snapshots[2].teacher);
 assert.notEqual(snapshots[1].student,snapshots[2].student);
 report('engineering-story-branch',{snapshots});
}
if (['both','rescue'].includes(mode)){
 const {prepareWorldOperation}=await from('src/runtime/transactions.js');
 const {createSave,restoreSave}=await from('src/storage/format.js');
 const {projectRescueHistory}=await from('web/notebook-rescue.js');
 const {projectPhase20Journal,renderPhase20Journal}=await from('web/phase20-journal.js');
 // Only an in-memory copy of the TEST helper is changed for the causal contrast.
 // It still uses test-owned low-value and date-isolation setup, not natural play.
 const u=new URL('test/support/rescue-supply.js',root);
 const original=readFileSync(u,'utf8');
 const old='lock.selected.slice(0,limit)';
 assert.ok(original.includes(old));
 const s=original.replace(/from '(\.[^']+)'/g,(_,p)=>"from '"+new URL(p,u).href+"'")
  .replaceAll('import.meta.url',JSON.stringify(u.href))
  .replace(old,'[...lock.selected].sort((a,b)=>formalSlot(w).day.slots.findIndex(x=>x.id===a.slotId)-formalSlot(w).day.slots.findIndex(x=>x.id===b.slotId)).slice(0,limit)');
 const {fiveEventDay,ackSupply,supplyRequest}=await import('data:text/javascript;base64,'+Buffer.from(s).toString('base64'));
 const {closed,opening}=await fiveEventDay();
 const cold=w=>restoreSave(JSON.stringify(createSave(w,opening))).world;
 const pending=cold(prepareWorldOperation(closed,supplyRequest(closed)).world);
 const done=cold(ackSupply(pending));
 for (const [phase,w] of [['pending',pending],['acknowledged',done]]) report('rescue-chronological-contrast',{phase,when:w.position,history:projectRescueHistory(w),journal:renderPhase20Journal(projectPhase20Journal(w),{search:'小確幸'}).includes('獲得救命卡 1 張')});
}
