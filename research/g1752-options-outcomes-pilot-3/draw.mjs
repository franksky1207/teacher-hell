/* Research-only: one round; exclusive creation prevents rerolls. */
import {readFile,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {resolve,join,dirname} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
const p=dirname(fileURLToPath(import.meta.url)), repo=resolve(process.argv[2]??'.');
const {selectAndShuffleChoices,replayChoiceSelection,computeOptionsDigest,replaceOptionsTableInMarkdown,parseOptionsTableFromMarkdown}=await import(pathToFileURL(join(repo,'scripts/g1752-stage1.js')).href);
const poolBytes=await readFile(join(p,'pools.json'));
const pools=JSON.parse(poolBytes);
const hash=createHash('sha256').update(poolBytes).digest('hex');
const file=join(p,'draw.json');
if(process.argv[3]==='--draw-once'){
 const check=await import('node:fs/promises').then(fs=>fs.stat(file).then(()=>true).catch(e=>{if(e.code!=='ENOENT')throw e;return false;})); if(check)throw Error('Already sealed: use replay');
 const cards={};
 for(const [id,pool] of Object.entries(pools)){
  const selection=selectAndShuffleChoices(pool);
  const opts=Object.entries(selection.choices).map(([id,c])=>({id,...c,emotional:String(c.emotional)}));
  cards[id]={...selection,optionsDigest:computeOptionsDigest(opts)};
 }
 const when=new Date().toISOString();
 await writeFile(file,JSON.stringify({poolSHA256:hash,createdAtUTC:when,selection:cards},null,2)+'\n',{flag:'wx'});
}
const record=JSON.parse(await readFile(file,'utf8'));
if(record.poolSHA256!==hash)throw Error('Pool changed after sealing');
const corpus=resolve(process.argv[4]??join(repo,'content/events-v1/G/G0001-G0024'));
for(const [id,s] of Object.entries(record.selection)){
 const r=replayChoiceSelection(s);
 if(JSON.stringify(r.choices)!==JSON.stringify(s.choices))throw Error('Replay differs');
 const md=await readFile(join(corpus,id+'.md'),'utf8');
 const prefix=replaceOptionsTableInMarkdown(md,s.choices).split(/^## 5｜/m)[0];
 if(computeOptionsDigest(parseOptionsTableFromMarkdown(prefix))!==s.optionsDigest)throw Error('Digest differs');
 if(process.argv[5]==='--render-prefix')await writeFile(join(p,id+'-opening-options.md'),prefix);
 console.log(id,JSON.stringify(s.finalChoiceMap),s.rng.seed);
}
