/** One-variable extension of the isolated negative-only-v1 experiment. */
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {constants,copyFileSync,existsSync,mkdirSync,mkdtempSync,readFileSync,readdirSync,rmSync,symlinkSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {numericChooseRescue,numericSupplyRescue,newNumericRescueInventory} from './phase21d-numeric-rescue.mjs';

const root=fileURLToPath(new URL('../',import.meta.url));
const sim=join(root,'simulation');
const prior='phase21d-negative-only-v1.mjs';
const version='negative-only-no-card-v1';
const tested='1f5c953045ab67aaaff6ec56d93acd84ad9d950d';
const args=process.argv.slice(2), proof=args[0]==='--preflight';
assert.ok(args.length===0||args.length===1&&proof);
const filename='paired-100-'+version+'-'+(proof?'preflight':'results')+'.json';
const out=join(sim,'phase21d',filename);
assert.ok(!existsSync(out),'Candidate output already exists');
const replaceOne=(text,before,after)=>{
 assert.equal(text.split(before).length,2,'Upstream runner differs: '+before);
 return text.replace(before,after);
};

// The card must be usable in this snapshot under lowest, and inert under never.
const inv=newNumericRescueInventory('negative-only-no-card-v1-check');
assert.equal(inv.count,20);
const states=Float64Array.of(9,8,30,40);
const copy=states.slice(), held=structuredClone(inv);
assert.equal(numericChooseRescue(inv,states,{dayLegal:true,strategy:'never'}),null);
assert.deepEqual(states,copy);
assert.deepEqual(inv,held);
assert.equal(numericChooseRescue(held,copy,{dayLegal:true,strategy:'lowest'}),1);
assert.equal(copy[1],13); assert.equal(held.count,19);
assert.equal(numericSupplyRescue(held,{target:5,finished:5,states:copy}).eligible,true);
console.log('NO_CARD_POLICY_PROOF '+JSON.stringify({underTenUnchanged:true,availableCardsRetained:20,lowestPositiveControl:true,supplyStillEligibleWhenNotFull:true}));

const runner='phase21d-paired-100.mjs';
const originalRunner=readFileSync(join(sim,runner),'utf8');
let experimentRunner=replaceOne(originalRunner,"const strategy='lowest';","const strategy='never';");
// Evidence-only assertion and field; no model state is written.
experimentRunner=replaceOne(experimentRunner,' verify(r);',' verify(r);\n assert.equal(r.cards.used,0);');
experimentRunner=replaceOne(experimentRunner,'diagnostics:{actorEffects:', 'diagnostics:{rescueCardsUsed:r.cards.used,actorEffects:');
let candidate=readFileSync(join(sim,prior),'utf8');
candidate=replaceOne(candidate,"const profile='negative-only-v1';","const profile='"+version+"';");
candidate=replaceOne(candidate,"const tested='b9a74c43f9ac93760a186493e17136b89303e032';","const tested='"+tested+"';");
for(const mode of ['preflight','results']){
 candidate=replaceOne(candidate,'paired-100-negative-only-v1-'+mode,'paired-100-'+version+'-'+mode);
}
const temp=mkdtempSync(join(tmpdir(),'phase21d-no-card-'));
try{
 mkdirSync(join(temp,'simulation'));
 // The previous candidate resolves its source data from this staged root.
 for(const ent of readdirSync(root,{withFileTypes:true})){
  if(ent.name==='simulation'||ent.name.startsWith('.'))continue;
  symlinkSync(join(root,ent.name),join(temp,ent.name),ent.isDirectory()?'dir':'file');
 }
 for(const ent of readdirSync(sim,{withFileTypes:true})){
  if(ent.name===runner||ent.name===prior||!ent.isFile()||!ent.name.endsWith('.mjs'))continue;
  copyFileSync(join(sim,ent.name),join(temp,'simulation',ent.name));
 }
 mkdirSync(join(temp,'simulation','phase21d'));
 writeFileSync(join(temp,'simulation',prior),candidate);
 writeFileSync(join(temp,'simulation',runner),experimentRunner);
 const child=spawnSync(process.execPath,[join(temp,'simulation',prior),...args],{cwd:root,stdio:'inherit'});
 if(child.error)throw child.error;
 assert.equal(child.status,0,'No-card worker failed: '+child.signal);
 copyFileSync(join(temp,'simulation','phase21d',filename),out,constants.COPYFILE_EXCL);
}finally{rmSync(temp,{recursive:true,force:true});}
