#!/usr/bin/env node
/** Batch 3 only: source-preserving event/voice staging; never replaces existing AVG.
 * Automatic decisions are audit candidates, not a claim of manual semantic review.
 */
import{readFile,writeFile,mkdir}from'node:fs/promises';
import{createHash}from'node:crypto';
import{gBatchInfo}from'./story-catalog.js';
import{validateG1752Stage3Story}from'./g1752-stage3.js';
import{storyPreviewSlots}from'../src/runtime/story-preview-content.js';
const hash=t=>createHash('sha256').update(t).digest('hex');
const writing=process.argv.includes('--write');
const assignments=new Map(JSON.parse(await readFile('data/g1752-fixed-seed-assignments.json','utf8')).assignments.map(a=>[a.storyId,a]));
const report={mode:writing?'write-new-only':'dry-run',entries:[],preserved:[],failures:[]};
const voiceWords='說|問|道|答|喊|提醒|補充|反問|笑說|低聲說|坦白|抱怨|回答';
function initialScene(condition,opening,kind){
 const setting=condition.split('所有分支')[0];
 const privateTime=/下班後|私人(?:活動|練習|聚會|用餐|桌遊)|成人.*課/.test(setting);
 const concrete=opening.slice(0,95);
 if(/(?:你|兩人|你們).{0,10}(?:回到家|返家|走進家門)/.test(concrete))return'home:living-room';
 if(privateTime){if(/店|餐|麵|咖啡|用餐/.test(condition+concrete))return'outside:cafe';return'outside:neutral';}
 for(const[pattern,scene]of [[/校門|校門口/,'school:gate'],[/階梯|樓梯|平台/,'school:stairwell'],[/健康中心|護理室/,'school:health-room'],[/走廊|騎樓|門外/,'school:corridor'],[/操場|球場/,'school:field'],[/禮堂|舞台|廣播/,'school:auditorium'],[/辦公桌|辦公室/,'school:teachers-office'],[/會議室|校內會議/,'school:meeting-room']])if(pattern.test(concrete)||pattern.test(setting))return scene;
 if(/教室|課堂|課內|講桌|黑板|授課/.test(concrete+setting))return'school:classroom';
 if(/行政|招生|派工|承辦|核稿/.test(setting))return'school:administration';
 return kind==='staff'||kind==='guardian'?'school:teachers-office':'school:classroom';
}
function music(text,scene){
 if(/犬|危險|傷勢|跌|濕滑|隱私|羞辱|霸凌|健康|安全/.test(text))return'serious';
 if(/怒|生氣|吵|衝突|不滿|爭執|抱怨/.test(text))return'conflict';
 if(/思念|想念|懷念|捨不得|陪伴|信任|舊照片/.test(text))return'touching';
 if(/荒謬|滑稽|出糗|鬼臉|笑到|笑得|笑話|搞笑/.test(text))return /荒謬|滑稽|鬼臉/.test(text)?'absurd':'playful';
 if(scene.startsWith('home:')||scene.startsWith('outside:'))return'home';
 return'school';
}
function quoteVoice(before,after,actor,kind){
 const tail=before.slice(-42),close=after.slice(0,18);
 if(/(?:寫|標|註|圈|印|欄|標題|字樣|名為|叫作|所謂|意思是|例如)[^。！？：]{0,12}[：:]?$/.test(tail))return null;
 const teacher=new RegExp('你[^。！？；]{0,15}(?:'+voiceWords+')[：:，]?$');
 const afterYou=tail.slice(tail.lastIndexOf('你')+1);
 if((teacher.test(tail)&&!/[他她]|學生|孩子|家長|同事|老師|職員|校護|對方|有人/.test(afterYou))||/^你(?:說|問|答)/.test(close))return'teacher';
 if(!actor)return null;
 const nouns=kind==='student'?'學生|孩子|少年|少女|男生|女生':kind==='guardian'?'家長|父親|母親|爸爸|媽媽':'同事|任課教師|老師';
 const other=kind==='student'?/同事|家長|父親|母親|老師|朋友|好友|同伴|同桌|另一|旁人|有人|對方|組員|一位同學/:kind==='guardian'?/孩子|學生|同事|店員|主任|另一|對方/:/學生|孩子|家長|父親|母親|主任|店員|承辦|對方|畫友|路人/;
 const explicit=new RegExp('(?:'+nouns+')[^。！？；]{0,12}(?:'+voiceWords+')[：:，]?$');
 if(explicit.test(tail)&&!other.test(tail.slice(-20)))return actor;
 const pronoun=new RegExp('[他她][^。！？；]{0,10}(?:'+voiceWords+')[：:，]?$');
 if(pronoun.test(tail)&&!other.test(tail))return actor;
 if(/^[，。]?[他她](?:說|問|道|笑說|回答)/.test(close)&&!other.test(tail.slice(-25)))return actor;
 return null;
}
function units(text,actor,kind,flags,id,group){
 const tokens=[];let start=0;
 // Quote nesting is retained intact. Unknown authors stay in the narrated account.
 const q=/「(?:[^「」]|「[^「」]*」)*」|『[^『』]*』/g;
 for(const m of text.matchAll(q)){
  const speaker=quoteVoice(text.slice(0,m.index),text.slice(m.index+m[0].length),actor,kind);
  if(!speaker)continue;
  if(m.index>start)tokens.push({text:text.slice(start,m.index),speaker:null});
  tokens.push({text:m[0],speaker});start=m.index+m[0].length;
 }
 if(start<text.length)tokens.push({text:text.slice(start),speaker:null});
 const ret=[];
 for(const token of tokens){
  if(token.speaker){ret.push(token);continue;}
  let current='',depth=0;const sentences=[];
  for(const char of token.text){current+=char;if('「『'.includes(char))depth++;if('」』'.includes(char))depth--;if(depth===0&&'。！？'.includes(char)){sentences.push(current);current='';}}
  if(current)sentences.push(current);
  let pending='',lastTopic='';
  for(const sentence of sentences){
   const topic=/^(?:你|你們)/.test(sentence)?'player':/^(?:[他她]|學生|同事|家長|父親|母親)/.test(sentence)?'actor':'context';
   const transition=/^(?:隔天|翌日|第二天|隔週|一週後|晚上|放學後|下班後|回到|返家|最後|後來|這時|但|卻)|(?:回到家|趕回家|走出|離開|傳訊|來電|電話|訊息)/.test(sentence);
   const action=/(?:說|問|答|告知|回應)/.test(sentence.slice(0,28))?'communication':/(?:收|放|拿|交|整理|寫|畫)/.test(sentence.slice(0,28))?'handling':/(?:走|回到|離開|起身)/.test(sentence.slice(0,28))?'movement':/(?:笑|哭|愣|氣|失落)/.test(sentence.slice(0,28))?'emotion':'observation';
   const eventTopic=topic+':'+action;
   const actionBoundary=eventTopic!==lastTopic||transition||/(?:說|問|道|反問|低聲)[：:]$/.test(pending);
   if(pending&&actionBoundary){ret.push({text:pending,speaker:null});pending='';}
   pending+=sentence;lastTopic=eventTopic;
  }
  if(pending)ret.push({text:pending,speaker:null});
 }
 // Keep source punctuation with the prior spoken line, avoiding comma-only pages.
 for(let i=1;i<ret.length;i++)if(ret[i-1].speaker&&/^[，。；！？]/.test(ret[i].text)){ret[i-1].text+=ret[i].text[0];ret[i].text=ret[i].text.slice(1);}
 const clean=ret.filter(p=>p.text);
 if(clean.map(p=>p.text).join('')!==text)throw Error(id+group+' source reconstruction');
 return clean;
}
function remoteMode(text){
 const actual=text.replace(/(?:不|未|沒|不能|沒有|不會|不要|不必)[^。；]{0,10}(?:打電話|傳訊|私訊|回訊|傳來|發訊)/g,'');
 if(/打電話|接起電話|來電|電話裡|通話中|掛下電話|掛斷電話/.test(actual))return'phone';
 if(/傳來.{0,10}訊息|(?:他|她|家長|同事|學生|母親|父親|對方|你)[^。]{0,10}(?:傳訊|私訊|回訊|傳來|發訊)|(?:訊息|群組|簡訊)(?:裡|中|傳來|跳出|顯示)|(?:收到|看見|看著|讀到|點開)[^。]{0,8}(?:訊息|簡訊)/.test(actual))return'chat';
 return null;
}
function pageLook(text,kind){
 if(kind!=='student'){
  if(/(?:同事|家長|父親|母親|[他她])[^。]{0,15}(?:指著|攤開|說明|伸手)/.test(text))return{pose:'gesture'};
  if(/(?:同事|[他她])[^。]{0,12}(?:累|疲倦|揉眼|疲憊)/.test(text))return{pose:'weight-shift'};
  return null;
 }
 for(const[re,value]of [[/(?:學生|[他她])[^。]{0,14}(?:笑|開心|高興)/,'happy'],[/(?:學生|[他她])[^。]{0,14}(?:生氣|氣得|怒|不滿)/,'angry'],[/(?:學生|[他她])[^。]{0,14}(?:失落|低落|難過|落淚)/,'sad'],[/(?:學生|[他她])[^。]{0,14}(?:愣|驚訝)/,'surprised'],[/(?:學生|[他她])[^。]{0,14}(?:臉紅|尷尬|不好意思)/,'embarrassed']])if(re.test(text))return{expression:value};
 if(/(?:學生|[他她])[^。]{0,12}(?:放鬆|鬆開|放下|平靜|冷靜)/.test(text))return{expression:'calm'};
 return null;
}
function stage(pages,{actor,kind,scene,present=false},flags,group){
 let current=scene,here=present,look=kind==='student'?'calm':'neutral',remote=false;
 const out=[];
 for(const unit of pages){
  const t=unit.text,cue={speaker:unit.speaker,presentation:unit.speaker?'dialogue':'narration',text:t};
  if(out.at(-1)?._depart&&here){if(unit.speaker===actor)cue._depart=true;else{cue.exit=[actor];here=false;}}
  const homeMove=t.match(/你(?:們)?([^。；]{0,9})(?:趕回家|回到家|返家|回家時|回到住處|回到公寓)/);
  const playerHome=Boolean(homeMove&&!/讓|提醒|各家|學生|家長|[他她]|沒有|不必/.test(homeMove[1]));
  const newDay=/^(?:隔天|翌日|第二天|隔週|一週後)/.test(t);
  const backClass=/(?:你|你們)[^。]{0,10}(?:回到班上|回到教室|返回課堂)/.test(t);
  const backOffice=/(?:你|你們)[^。]{0,10}(?:回到辦公室|回到座位)/.test(t);
  const mode=unit.mode&&unit.mode!=='dialogue'?unit.mode:remoteMode(t);
  if(unit.mode==='dialogue')remote=false;
  if(playerHome||newDay){if(here){cue.exit=[actor];here=false;}if(playerHome)current='home:living-room';}
  if(backClass)current='school:classroom';if(backOffice)current='school:teachers-office';
  if(mode){remote=true;if(here){cue.exit=[actor];here=false;}flags.push({group,kind:'remote-context',text:t});}
  const actorReturn=actor&&new RegExp(kind==='student'?'(?:學生|[他她])[^。]{0,12}(?:回班|走進教室|回到座位|回來|來到你面前)':kind==='guardian'?'(?:家長|父親|母親)[^。]{0,12}(?:到校|走進|當面|來到)':'(?:同事|任課教師)[^。]{0,12}(?:回來|走進|當面|碰面)').test(t);
  if(actorReturn&&!playerHome&&!mode){remote=false;}
  if(unit.speaker===actor&&actor&&!here&&!remote){cue.enter=[actor];here=true;flags.push({group,kind:'speaker-reentry',text:t});}
  if(actorReturn&&!here&&!remote){cue.enter=[actor];here=true;}
  if(unit.speaker&&remote&&(unit.speaker===actor||unit.speaker==='teacher'))cue.presentation=mode??'chat';
  const actorLeaves=actor&&!mode&&new RegExp(kind==='student'?'(?:學生|[他她])[^。]{0,12}(?:離校|走出教室|回家去了|離開教室|回原班)':kind==='guardian'?'(?:家長|父親|母親|爸爸|媽媽)[^。]{0,12}(?:離校|離開|回家去了|走出門)':'(?:同事|任課教師|[他她])[^。]{0,12}(?:離開|先走|回原班|各自回去|走出門)').test(t)&&!/(?:沒有|沒再|不讓|不必|還沒|不想)[^。]{0,12}(?:離開|先走|離校)/.test(t);
  // Exit applies before rendering; defer departure until the next page so the
  // departure line itself can finish its speech and pose legally.
  if(actorLeaves){cue._depart=true;flags.push({group,kind:'departure-context',text:t});}
  if(here){const next=pageLook(t,kind);if(next){const value=Object.values(next)[0];if(value!==look){look=value;cue[Object.keys(next)[0]]={[actor]:value};}}}
  if(out.length===0||current!==out.at(-1)?._scene)cue.scene=current;
  cue._scene=current;
  if(t.length>145)flags.push({group,kind:'long-page',characters:t.length,text:t});
  if(newDay||playerHome||backClass||backOffice)flags.push({group,kind:'time-scene',text:t});
  out.push(cue);
 }
 const state={actor,kind,scene:current,present:here};
 return{pages:out.map(({_depart,_scene,...p})=>p),state};
}
for(let number=721;number<=1080;number++){
 const id='G'+String(number).padStart(4,'0'),folder=gBatchInfo(id).folder,path=`content/events-v1/G/${folder}/${id}.md`,ep=`content/events-v1/G/${folder}/驗收紀錄/evidence/${id}.json`;
 try{
  const md=await readFile(path,'utf8'),ev=JSON.parse(await readFile(ep,'utf8'));
  if(/```avg/.test(md)){report.preserved.push(id);continue;}
  if(number<769||ev.stages.stage2.status!=='passed')throw Error('unexpected unfinished/Stage2 state');
  const sha=hash(md),opening=[...md.matchAll(/^- \*\*P\d+[^\n]*?：(.+)$/gm)].map(m=>m[1]).join(''),results=[...md.matchAll(/^- \*\*玩家可見結果\*\*：(.+)$/gm)].map(m=>m[1]);
  if(!opening||results.length!==4)throw Error('source extraction');
  const condition=md.match(/^\| `required_conditions`[^\n]*\| ([^|]+) \|$/m)?.[1]??'';
  const roles=storyPreviewSlots(md),[actor,kind]=roles.entries().next().value??[null,null];
  const flags=[];if(roles.size>1)flags.push({kind:'multiple-slots',text:[...roles.keys()].join(',')});
  const sceneOverrides={G0783:'school:field',G0787:'school:field',G0793:'school:classroom',G0804:'outside:cafe',G0818:'outside:neutral',G0826:'school:teachers-office',G0832:'home:living-room',G0842:'outside:hospital',G0846:'home:living-room',G0851:'outside:neutral',G0892:'home:living-room',G0917:'school:classroom',G0920:'outside:neutral',G0937:'outside:neutral',G0941:'home:living-room',G0985:'school:corridor',G0989:'school:classroom',G0995:'home:living-room',G1002:'school:counseling',G1005:'school:health-room',G1013:'outside:neutral',G1022:'home:living-room',G1044:'outside:neutral',G1066:'home:living-room',G1079:'school:classroom'};
  const scene=sceneOverrides[id]??initialScene(condition,opening,kind),track=music(md.split('\n')[0]+condition.split('所有分支')[0]+opening,scene);
  const originals=[...md.matchAll(/^- \*\*P\d+｜([^\n]*?)\*\*：(.+)$/gm)];
  const remote=remoteMode(opening)||originals.some(m=>/訊息|私訊|電話|簡訊/.test(m[1]));
  const op=originals.length>1?originals.flatMap(m=>{
   const label=m[1],text=m[2];let speaker=null;
   if(/導師|玩家/.test(label))speaker='teacher';
   else if(actor&&((kind==='student'&&/學生|股長|班長|幹部/.test(label))||(kind==='guardian'&&/家長|父親|母親|爸爸|媽媽/.test(label))||(kind==='staff'&&/同事|科任|任課教師|職員|工友|校護|館員|組員|主任|校安/.test(label))))speaker=actor;
   const mode=/電話/.test(label)?'phone':/訊息|私訊|簡訊/.test(label)?'chat':'dialogue';
   return speaker?[{text,speaker,mode}]:units(text,actor,kind,flags,id,'P');
  }):units(opening,actor,kind,flags,id,'P');
  const st=stage(op,{actor,kind,scene,present:Boolean(actor&&!remote)},flags,'P');
  if(actor&&!remote){const first=st.pages[0];first.enter=[actor];first[kind==='student'?'expression':'pose']??={[actor]:kind==='student'?'calm':'neutral'};}
  // Rebuild opening with original text only; every cue has its matching Pxx.
  const avg={opening:{},results:{}},lines=[];
  st.pages.forEach((page,i)=>{const pid='P'+String(i+1).padStart(2,'0'),{text,...cue}=page;lines.push(`- **${pid}｜旁白**：${text}`);avg.opening[pid]=cue;});
  for(let i=0;i<4;i++)avg.results['R'+(i+1)]={pages:stage(units(results[i],actor,kind,flags,id,'R'+(i+1)),st.state,flags,'R'+(i+1)).pages};
  let next=md.replace(/(### 開場\r?\n)[\s\S]*?(?=### 四個最終教師選項)/,(_match,heading)=>heading+lines.join('\n')+'\n\n').replace(/^\| `music`[^\n]*$/m,`| \`music\`｜事件配樂 | ${track} |`).replace('【待填：階段三AVG】','```avg\n'+JSON.stringify(avg,null,2)+'\n```');
  const check=validateG1752Stage3Story({mdText:next,evidence:{...ev,stages:{...ev.stages,stage3:{status:'in_progress',avgValidated:false,semanticApproved:false}}},filePath:path,expectedAssignment:assignments.get(id)});
  if(check.errors.length){report.failures.push({id,errors:check.errors});continue;}
  if(writing){
   if(hash(await readFile(path,'utf8'))!==sha)throw Error('concurrent source edit');
   ev.status='stage3-validated';ev.stages.stage3={status:'validated',sourceVersion:hash(next),checkedAt:new Date().toISOString(),avgValidated:true,semanticApproved:false,reviewer:null,approvedAt:null};
   await writeFile(path,next);await writeFile(ep,JSON.stringify(ev,null,2)+'\n');
  }
  report.entries.push({id,baselineSha256:sha,sourceSha256:hash(next),method:'automated-event-voice-staging-not-manual-semantic-review',actor,kind,scene,music:track,flags,openingPages:st.pages.length,resultPages:Object.values(avg.results).map(r=>r.pages.length)});
 }catch(error){report.failures.push({id,error:error.message});}
}
await mkdir('work/g1752-batch3',{recursive:true});await writeFile('work/g1752-batch3/automated-authoring-report.json',JSON.stringify(report,null,2));
console.log(JSON.stringify({mode:report.mode,authored:report.entries.length,preserved:report.preserved.length,failures:report.failures,flagCounts:report.entries.reduce((acc,e)=>{for(const f of e.flags)acc[f.kind]=(acc[f.kind]??0)+1;return acc;},{})},null,2));
if(report.failures.length)process.exitCode=1;
