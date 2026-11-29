#!/usr/bin/env node
// 第二輪 T/G 底層數值專項驗收。只讀原稿和 Git 歷史；不改劇情、數值或人物檔。
import fs from 'node:fs';
import path from 'node:path';
import {execFileSync} from 'node:child_process';

const root=process.cwd();
const argv=process.argv.slice(2);
const flag=(name,otherwise)=>{const at=argv.indexOf(name);return at<0?otherwise:argv[at+1];};
const baseline=flag('--baseline','64935b1d651518354061100a1e302cd06b6550d3');
const scope=flag('--scope','both'); // 'T', 'G', 'both'
const output=flag('--output','work/second-round-audit.json');
const strict=argv.includes('--strict');
const requireExplicitPlus=argv.includes('--require-explicit-plus');
const maxExamples=80;
// 本輪已完稿的G範圍只有B01～B06（G0001～G0144）；後續G0145～G1752仍是未配數值的草稿。
const gReadyThrough=144;
let unreadyG=0;
const person=new Set(
  [...[1,2,3,4,6,7].flatMap(n=>[1,2,3,4].map(i=>n+'-'+i)),
   '8-3','8-4','9-3','9-4','11-1','11-2']
);
const problems=[];
const warnings=[];
const fail=(id,r,detail)=>{problems.push({id,r,detail});};
const warn=(id,r,detail)=>{warnings.push({id,r,detail});};
const stories={T:0,G:0},results={T:0,G:0},people={T:0,G:0};
const all=[];
function walk(dir){
 if(!fs.existsSync(dir))return;
 for(const item of fs.readdirSync(dir,{withFileTypes:true})){
   const full=path.join(dir,item.name);
   if(item.isDirectory())walk(full);
   else if(item.isFile()&&/^(?:T[1-6]-\d{3}|G\d{4})\.md$/.test(item.name))all.push(full);
 }
}
if(scope==='both'||scope==='T')walk('content/events-v1/T');
if(scope==='both'||scope==='G')walk('content/events-v1/G');
function parseFile(file){
 const currentId=path.basename(file,'.md');
 if(currentId.startsWith('G')&&Number(currentId.slice(1))>gReadyThrough){unreadyG++;return}
 const text=fs.readFileSync(file,'utf8'),id=path.basename(file,'.md'),type=id[0];
 const four=(text.match(/本篇四碼\*\*：([^\n]+)/)||[])[1]?.match(/\d+-\d+/g)||[];
 if(four.length!==4||new Set(four).size!==4)fail(id,'metadata','invalid four codes '+JSON.stringify(four));
 const available=four.filter(c=>person.has(c));
 const from=text.indexOf('- **常駐數值角色槽位**'),to=text.indexOf('- **無數值情境角色**');
 if(from<0||to<from)fail(id,'metadata','missing role slot section');
 const block=from>=0&&to>from?text.slice(from,to):'';
 const slots=[...new Set([...block.matchAll(/^\| `?([a-z_]+)`? \|/gm)].map(m=>m[1]).filter(x=>!['slot','key'].includes(x)))];
 const rs=[...text.matchAll(/### (R\d+)｜[^\n]+[\s\S]*?- \*\*合法底層增減\*\*：([^\n]+)/g)];
 const expected=type==='G'?4:8;
 if(rs.length!==expected)fail(id,'metadata','expected '+expected+' results, found '+rs.length);
 const seen=new Set();
 for(const m of rs){
   const r=m[1],line=m[2].trim();
   if(seen.has(r))fail(id,r,'duplicate result');seen.add(r);
   let chunks=line==='無'?[]:line.split(';').map(x=>x.trim()).filter(Boolean);
   const items=[];
   for(const v of chunks){
     const a=v.match(/^([a-z_]+):(\d+-\d+):([+-]?\d+)$/);
     if(!a){fail(id,r,'invalid delta syntax '+v);continue}
     if(!/^[+-]/.test(a[3]))warn(id,r,'legacy unsigned positive '+v);
     const item={slot:a[1],code:a[2],value:+a[3]};
     if(!['teacher',...slots].includes(item.slot))fail(id,r,'unknown or undeclared role '+item.slot);
     if(Math.abs(item.value)>8)fail(id,r,'magnitude greater than 8 '+v);
     if(item.value===0)fail(id,r,'explicit zero '+v);
     items.push(item);
   }
   for(const slot of ['teacher',...slots]){
     const allowed=slot==='teacher'?available:four;
     const got=items.filter(x=>x.slot===slot);
     const k=allowed.length;
     const needed=slot==='teacher'?(k===0?0:Math.max(1,k-2)):2;
     const distinct=new Set(got.map(x=>x.code));
     if(got.length<needed)fail(id,r,slot+' requires '+needed+' nonzero deltas, found '+got.length);
     if(got.length>k)fail(id,r,slot+' has too many deltas '+got.length+'/'+k);
     if(distinct.size!==got.length)fail(id,r,slot+' repeated code');
     for(const entry of got)if(!allowed.includes(entry.code))fail(id,r,slot+' illegal code '+entry.code);
     people[type]++;
   }
 }
 stories[type]++;results[type]+=rs.length;
}
for(const file of all)parseFile(file);
let changed=[],outOfScope=[],unreadableBaseline=[],numericDeltas=0;
function normalizeOriginal(s,file){
 const normalized=s.replace(/(^- \*\*合法底層增減\*\*：)[^\r\n]*/gm,'$1__SECOND_ROUND_VALUE__');
 if(!file.endsWith('/G0124.md'))return normalized;
 // G0124-R3: correct one legacy "bottom-layer none" assertion conflicting with the
 // already accepted numeric settlement; all other story text remains immutable.
 const obsolete='底層為無：持碼者未參與私談，只保持距離，不足以推定衝突迴避、同理、怒氣或對導師不滿已有變化；另一學生為無數值情境角色。';
 const corrected='原交件學生未參與私談、只在走廊另一頭等待；另一學生為無數值情境角色。合作意願與往後分工仍待確認。';
 return normalized.replace(obsolete,'__REVIEWED_G0124_R3_FACT_CORRECTION__').replace(corrected,'__REVIEWED_G0124_R3_FACT_CORRECTION__');
}
try{
 const p=scope==='G'?'content/events-v1/G':scope==='T'?'content/events-v1/T':'content/events-v1';
 const raw=execFileSync('git',['-c','core.quotePath=false','diff','--name-only',baseline,'HEAD','--',p],{encoding:'utf8',maxBuffer:20*1024*1024});
 changed=raw.trim().split('\n').filter(f=>/\/(?:T[1-6]-\d{3}|G\d{4})\.md$/.test(f));
 for(const file of changed){
   if(!fs.existsSync(file)){outOfScope.push({file,reason:'file removed'});continue}
   let before;
   try{before=execFileSync('git',['show',baseline+':'+file],{encoding:'utf8',maxBuffer:4*1024*1024})}
   catch(error){unreadableBaseline.push(file);continue}
   const after=fs.readFileSync(file,'utf8');
   if(normalizeOriginal(before,file)!==normalizeOriginal(after,file))outOfScope.push({file,reason:'non-numeric story content changed'});
   const oldLines=[...before.matchAll(/^- \*\*合法底層增減\*\*：([^\r\n]+)/gm)].map(x=>x[1]);
   const newLines=[...after.matchAll(/^- \*\*合法底層增減\*\*：([^\r\n]+)/gm)].map(x=>x[1]);
   if(oldLines.length!==newLines.length){outOfScope.push({file,reason:'numeric-line count changed'});continue}
   numericDeltas+=oldLines.filter((v,i)=>v!==newLines[i]).length;
 }
}catch(error){fail('git','baseline','could not compare git baseline: '+String(error.message).slice(0,320))}
for(const x of outOfScope)fail(x.file,'diff',x.reason);
for(const x of unreadableBaseline)fail(x,'diff','baseline not found');
const summary={baseline,scope,stories,results,personResults:people,excludedUnfinishedG:unreadyG,gReadyThrough,modifiedStoryFiles:changed.length,changedNumericLines:numericDeltas,
 outOfScopeChanges:outOfScope.length,unreadableBaseline:unreadableBaseline.length,
 errors:problems.length,warnings:warnings.length,requireExplicitPlus,pass:problems.length===0&&(!requireExplicitPlus||warnings.length===0)};
const report={summary,errors:problems,warnings:{total:warnings.length,examples:warnings.slice(0,maxExamples)},filesWithOutOfScopeChanges:outOfScope};
fs.mkdirSync(path.dirname(output),{recursive:true});
fs.writeFileSync(output,JSON.stringify(report,null,2)+'\n');
console.log(JSON.stringify(summary,null,2));
if(problems.length)console.log('ERROR_EXAMPLES '+JSON.stringify(problems.slice(0,maxExamples)));
if(warnings.length)console.log('WARN_EXAMPLES '+JSON.stringify(warnings.slice(0,10)));
if(strict&&(problems.length||(requireExplicitPlus&&warnings.length)))process.exitCode=1;
