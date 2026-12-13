import {createHash} from 'node:crypto';
import {mkdirSync,readdirSync,readFileSync,writeFileSync} from 'node:fs';
import {dirname,join} from 'node:path';
import {buildPlayerPacks} from '../../scripts/player-download-packs.mjs';
const [site,out]=process.argv.slice(2);
const catalog='preview/'+readdirSync(join(site,'preview')).find(p=>/^player-resources-.*\.json$/.test(p));
const manifest=JSON.parse(readFileSync(join(site,catalog)));
const digest=b=>createHash('sha256').update(b).digest('hex');
mkdirSync(out,{recursive:true});
const packs=buildPlayerPacks(manifest.files,p=>readFileSync(join(site,p)),(path,data)=>{
 const dest=join(out,path);mkdirSync(dirname(dest),{recursive:true});writeFileSync(dest,data);
});
const bytes=Buffer.from(JSON.stringify({...manifest,packs})+'\n');
writeFileSync(join(out,catalog),bytes);
writeFileSync(join(out,catalog+'.sha256'),digest(bytes)+'\n');
console.log(JSON.stringify({catalog,manifest:manifest.files.length,packs:packs.length,packedFiles:packs.flatMap(x=>x.files).length,packedBytes:packs.reduce((s,x)=>s+x.size,0)}));
