/** Isolated 21-D candidate; creates temporary modules, never edits shared settings. */
import assert from 'node:assert/strict';
import {spawnSync,execFileSync} from 'node:child_process';
import {copyFileSync,constants,mkdirSync,mkdtempSync,readFileSync,readdirSync,rmSync,symlinkSync,writeFileSync,existsSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
const root=fileURLToPath(new URL('../',import.meta.url));
const tested='b9a74c43f9ac93760a186493e17136b89303e032';
const profile='negative-only-v1';
const runner='phase21d-paired-100.mjs', engine='phase21d-three-year-numeric-exploratory.mjs';
const hash=b=>createHash('sha256').update(b).digest('hex');
const args=process.argv.slice(2);
assert.ok(args.length===0||args.length===1&&args[0]==='--preflight');
const source=join(root,'simulation');
const mode=args.length?'preflight':'results';
const filename='paired-100-'+profile+'-'+mode+'.json';
const output=join(source,'phase21d',filename);
assert.ok(!existsSync(output),'Candidate output already exists; move it before replaying');
function one(s,from,to){
 assert.equal(s.split(from).length,2,'Upstream stage differs: '+from);
 return s.replace(from,to);
}
const originalEngine=readFileSync(join(source,engine),'utf8');
const originalRunner=readFileSync(join(source,runner),'utf8');
let model=one(originalEngine,
 " 'amplified-v1':Object.freeze({negativeDenominator:80,positiveDenominator:160})",
 " 'amplified-v1':Object.freeze({negativeDenominator:80,positiveDenominator:160}),\n 'negative-only-v1':Object.freeze({negativeDenominator:80,positiveDenominator:null})");
model=one(model,"raw>0?1+(abilityAverage-60)/settings.positiveDenominator:1;",
 "raw>0&&settings.positiveDenominator!==null?1+(abilityAverage-60)/settings.positiveDenominator:1;");
let launcher=one(originalRunner,"const multiplierProfile='amplified-v1';","const multiplierProfile='negative-only-v1';");
launcher=one(launcher,"paired-100-amplified-v1-preflight","paired-100-negative-only-v1-preflight");
launcher=one(launcher,"paired-100-amplified-v1-results","paired-100-negative-only-v1-results");
launcher=one(launcher,"sourceCommit:'e5054c15470a08dc49acfc479f192883b4c49a98'","sourceCommit:'"+tested+"'");
const temp=mkdtempSync(join(tmpdir(),'phase21d-negative-only-'));
try{
 mkdirSync(join(temp,'simulation'));
 symlinkSync(join(root,'src'),join(temp,'src'),'dir');
 for(const ent of readdirSync(source,{withFileTypes:true})){
  if(ent.name===runner||ent.name===engine||!ent.isFile())continue;
  symlinkSync(join(source,ent.name),join(temp,'simulation',ent.name),'file');
 }
 writeFileSync(join(temp,'simulation',runner),launcher);
 writeFileSync(join(temp,'simulation',engine),model);
 if(mode==='preflight'){
  const check=`
    import assert from 'node:assert/strict';
    import {numericStoryFactor as f,dateCoverage} from './${engine}';
    for (const A of [0,45,60,75,100]){
     assert.equal(f(-2,A,'negative-only-v1'),1+(60-A)/80);
     assert.equal(f(2,A,'negative-only-v1'),1);
     assert.equal(f(0,A,'negative-only-v1'),1);
     assert.equal(f(-2,A,'amplified-v1'),f(-2,A,'negative-only-v1'));
     assert.equal(f(2,A,'amplified-v1'),1+(A-60)/160);
     assert.equal(f(-2,A),1+(60-A)/200);
     assert.equal(f(2,A),1+(A-60)/400);
    }
    assert.equal(dateCoverage.covered,2400);
    console.log('NEGATIVE_ONLY_FORMULA_PROOF '+JSON.stringify({status:'PASS',abilityAverages:[0,45,60,75,100],dateCoverage}));
  `;
  const checkFile=join(temp,'simulation','formula-proof.mjs');
  writeFileSync(checkFile,check);
  execFileSync(process.execPath,[checkFile],{cwd:root,stdio:'inherit'});
 }
 console.log('NEGATIVE_ONLY_SOURCE_PROOF '+JSON.stringify({tested,upstreamEngineSha256:hash(originalEngine),upstreamRunnerSha256:hash(originalRunner),candidateEngineSha256:hash(model),candidateRunnerSha256:hash(launcher)}));
 const child=spawnSync(process.execPath,[join(temp,'simulation',runner),...args],{cwd:root,stdio:'inherit'});
 if(child.error)throw child.error;
 assert.equal(child.status,0,'Candidate worker process did not finish: '+child.signal);
 copyFileSync(join(temp,'simulation','phase21d',filename),output,constants.COPYFILE_EXCL);
}finally{rmSync(temp,{recursive:true,force:true});}
