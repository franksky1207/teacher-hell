/** Build-time integrity evidence for the authorized G direct-state-only migration. */
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {basename,join} from 'node:path';
import {fileURLToPath} from 'node:url';

const root=fileURLToPath(new URL('../',import.meta.url));
const studySHA256='9ad7a1efe456f310de15d37ab1c5e8da190ee30870f3c0445074479f2b988760';
const proofSetSHA256='362a12ddabfec203e805157a24d3724e75046a274af727e605688351662b6a1c';
const sha=x=>createHash('sha256').update(x).digest('hex');
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const rid=['R1','R2','R3','R4'];
let cache;

function migrationData(){
 if(cache)return cache;
 const study=readFileSync(join(root,'simulation/g1752-balanced-study.json'));
 if(sha(study)!==studySHA256)throw Error('G1752 approved balance study digest mismatch');
 const byStory=new Map();
 for(const r of JSON.parse(study).outcomes){
  const records=byStory.get(r.storyId)??new Map();
  if(records.has(r.resultId)||!rid.includes(r.resultId))throw Error('duplicate G migration outcome');
  records.set(r.resultId,r);byStory.set(r.storyId,records);
 }
 const proofs=[],byId=new Map();
 for(let i=1;i<=1752;i++){
  const id=n=>'G'+String(n).padStart(4,'0');
  const storyId=id(i), first=Math.floor((i-1)/24)*24+1;
  const folder='content/events-v1/G/'+id(first)+'-'+id(first+23);
  const raw=readFileSync(join(root,folder,'驗收紀錄','evidence',storyId+'.json'),'utf8');
  const {directStateBalanceMigration:p,...history}=JSON.parse(raw);
  const outcome=byStory.get(storyId);
  if(!p||p.storyId!==storyId||p.sourcePath!==folder+'/'+storyId+'.md'||p.studySHA256!==studySHA256||
    p.originallyApprovedSHA256!==history.stages?.stage3?.sourceVersion||sha(JSON.stringify(history))!==p.previousEvidenceRecordSHA256||
    !outcome||outcome.size!==4)throw Error('G balance evidence or unchanged history mismatch: '+storyId);
  proofs.push(p);byId.set(storyId,{proof:p,outcome});
 }
 if(byStory.size!==1752||sha(JSON.stringify(proofs))!==proofSetSHA256)throw Error('G balance migration proof set digest mismatch');
 return cache=byId;
}

export function verifyG1752BalanceMigration(markdown,evidence,filePath,{historicalEvidence=true}={}){
 const {directStateBalanceMigration:proof,...history}=evidence??{};
 if(!proof)return null;
 const id=basename(filePath??'', '.md');
 const approved=migrationData().get(id);
 if(!approved||!same(approved.proof,proof)||!String(filePath).replaceAll('\\','/').endsWith(proof.sourcePath)||
   evidence.storyId!==id||sha(markdown)!==proof.afterSHA256||
   historicalEvidence&&sha(JSON.stringify(history))!==proof.previousEvidenceRecordSHA256)
  throw Error('G balance migration is not bound to this exact approved manuscript and Evidence: '+id);
 return approved;
}

export function migratedG1752States(migration,states){
 return rid.every(id=>same(states[id],migration.outcome.get(id).balanced));
}
export function originalG1752States(migration){
 return Object.fromEntries(rid.map(id=>[id,migration.outcome.get(id).original]));
}
