#!/usr/bin/env node
// Read-only cross-reference current manuscript Git blobs with previously signed evidence.
// Does not renew an approval or rewrite sourceBlobSha.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
const root='content/events-v1/T', manuscripts=new Map(), audits=[];
function walk(dir){
 if(!fs.existsSync(dir))return;
 for(const e of fs.readdirSync(dir,{withFileTypes:true})){
   const p=path.join(dir,e.name);
   if(e.isDirectory()){walk(p);continue}
   if(/T[1-6]-\d{3}\.md$/.test(e.name)){
      const name=path.basename(e.name,'.md');
      const raw=fs.readFileSync(p);
      const h=crypto.createHash('sha1').update('blob '+raw.length+'\0').update(raw).digest('hex');
      manuscripts.set(name,{sha:h,path:p});
   }
   if(/\.json$/.test(e.name)&&e.name.startsWith('T')){
      let j;try{j=JSON.parse(fs.readFileSync(p,'utf8'))}catch{continue}
      if(typeof j.sourceBlobSha!=='string')continue;
      const storyId=e.name.match(/T[1-6]-\d{3}/)?.[0]??'';
      const m=manuscripts.get(storyId);
      // Must resolve lookup only after directory traversal.
      audits.push({storyId,path:p,recorded:j.sourceBlobSha});
   }
 }
}
walk(root);
const outcome={manuscripts:manuscripts.size,evidenceFiles:audits.length,matching:0,stale:0,missingStory:0,examples:[]};
const grouped=new Map();
for(const a of audits){
 const m=manuscripts.get(a.storyId);
 let kind=!m?'missingStory':m.sha===a.recorded?'matching':'stale';
 outcome[kind]++;
 if(outcome.examples.length<18&&kind!=='matching')outcome.examples.push({...a,kind,current:m?.sha??null});
 let row=grouped.get(a.storyId)||{matching:0,stale:0,missingStory:0};
 row[kind]++;grouped.set(a.storyId,row);
}
outcome.storiesWithEvidence=grouped.size;
outcome.storiesWithStaleEvidence=[...grouped.values()].filter(x=>x.stale>0).length;
outcome.storiesAllEvidenceCurrent=[...grouped.values()].filter(x=>x.stale===0&&x.missingStory===0).length;
fs.mkdirSync('work',{recursive:true});
fs.writeFileSync('work/second-round-evidence-sha-audit.json',JSON.stringify({summary:outcome,staleEvidence:audits.filter(a=>{let m=manuscripts.get(a.storyId);return !m||m.sha!==a.recorded;})},null,2)+'\n');
console.log(JSON.stringify(outcome,null,2));
