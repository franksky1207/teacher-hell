// Final post-fix audit: read only, does not rewrite AVG or Evidence.
import {readFile} from 'node:fs/promises';
import {resolve,join} from 'node:path';
import {gBatchInfo} from './story-catalog.js';
const root=resolve(import.meta.dirname,'..'),out={remote:[],location:[],exit:[],dialogue:[],invalid:[]};
let count=0,totalDialogue=0;
for(let n=361;n<=720;n++){
 const id='G'+String(n).padStart(4,'0'),b=gBatchInfo(id);
 const md=await readFile(join(root,'content/events-v1/G',b.folder,id+'.md'),'utf8');
 const opening=md.match(/^### 開場\r?\n- \*\*P01[^\r\n]*?：[ \t]*([^\r\n]+)/m)?.[1]??'';
 const block=md.match(/^\x60\x60\x60avg\r?\n([\s\S]*?)^\x60\x60\x60[ \t]*$/m);
 if(!block){out.invalid.push({id,kind:'missing_avg'});continue;}
 const avg=JSON.parse(block[1]),cue=avg.opening?.P01??{},enter=cue.enter??[],scene=cue.scene??null;
 const actor=[...md.matchAll(/^\| ((?:student|teacher|guardian|staff|parent)_[a-z0-9]+) \|/gm)][0]?.[1]??null;
 const note={id,actor,scene,text:opening.slice(0,110)};
 if(actor?.startsWith('guardian')&&enter.includes(actor)&&/(來電|打來|電話裡|通話|接起電話|電話中)/.test(opening))out.remote.push(note);
 if(/校門外|校門口|在校門/.test(opening)&&!['school:gate','outside:street','outside:neutral'].includes(scene))out.location.push(note);
 if(/花市|唱片行|早餐店|咖啡店/.test(opening)&&scene?.startsWith('school:'))out.location.push(note);
 const source=new Map([...md.matchAll(/^### (R[1-4])｜[^\r\n]+\r?\n- \*\*對應選項\*\*：[^\r\n]+\r?\n- \*\*玩家可見結果\*\*：([^\r\n]+)/gm)].map(m=>[m[1],m[2]]));
 let quotes=0,dialogues=0;
 for(const [rid,r] of Object.entries(avg.results??{})){
  const text=source.get(rid)??'';
  quotes+=(text.match(/「[^」]+」/g)??[]).length;
  dialogues+=(r.pages??[]).filter(p=>['dialogue','phone','chat'].includes(p.presentation)).length;
  if(enter.length&&/(同事離開|家長離開|學生離開|各自離開|先行離開)/.test(text)&&!(r.pages??[]).some(p=>p.exit?.length))out.exit.push({id,rid,actor,excerpt:text.slice(-100)});
 }
 if(quotes&& !dialogues)out.dialogue.push({id,actor,quotes,scene});
 count++;totalDialogue+=dialogues;
}
console.log('BATCH2_SCENE_AUDIT '+JSON.stringify({stories:count,totalDialogue,flags:Object.fromEntries(Object.entries(out).map(([k,v])=>[k,{count:v.length,examples:v.slice(0,60)}]))}));
