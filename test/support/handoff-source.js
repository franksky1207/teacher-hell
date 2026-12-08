/** Read audit prerequisites from very large gzipped world snapshots without
 * instantiating the original saves. Only the audited paths survive parsing. */
import {createReadStream} from 'node:fs';
import {pipeline} from 'node:stream/promises';
import {createGunzip} from 'node:zlib';
import {WORLD_KEY} from '../../src/runtime/model.js';

const truth=Symbol('JSON truthiness');
const scalar=Symbol('scalar value');
const anyAnnual=Symbol('contains annual-success');
const badHistory=Symbol('unreadable annual history');
const observations='teacher-hell/annual-observations';
const world={position:{date:scalar},extensions:{[observations]:truth,[WORLD_KEY]:{history:anyAnnual}}};
const selector={world,opening:world};
const projectObject=select=>select!==null&&typeof select==='object';

export async function projectHandoffSource(chunks){
 const stack=[];
 let rootRead=false,result,string=null,tail='';
 const white=/[ \t\r\n]+/y;
 const plain=/[^"\\\u0000-\u001f]+/y;
 const atom=/[^ \t\r\n,\]}]+/y;
 const number=/^-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+\-]?\d+)?$/;
 const hex=/^[0-9a-fA-F]$/;
 const invalid=()=>{throw new SyntaxError('Invalid JSON in stored handoff fixture');};
 const top=()=>stack.at(-1);
 const valueSelector=()=>{
  const f=top();
  if(!f)return !rootRead?selector:invalid();
  if(f.kind==='{')return f.state==='value'?(projectObject(f.select)&&Object.hasOwn(f.select,f.key)?f.select[f.key]:null):invalid();
  if(f.state!=='value'&&f.state!=='first')invalid();
  return f.select===anyAnnual&&f.data===false?{type:scalar}:null;
 };
 const accept=value=>{
  const f=top();
  if(!f){rootRead=true;result=value;return;}
  if(f.kind==='{'){
   if(projectObject(f.select)&&Object.hasOwn(f.select,f.key))f.data[f.key]=value;
   f.key=null;
  }else if(f.select===anyAnnual&&f.data===false){
   if(value===null)f.data=badHistory;
   else if(value?.type==='annual-success')f.data=true;
  }
  f.state='after';
 };
 const stringValue=raw=>{
  const f=top();
  if(f?.kind==='{'&&(f.state==='key'||f.state==='first')){
   f.key=projectObject(f.select)?JSON.parse(raw):null;
   f.state='colon';
  }else{
   const select=valueSelector();
   accept(select===scalar?JSON.parse(raw):select===truth?raw.length>2:undefined);
  }
 };
 function consume(text,final=false){
  let i=0;
  while(i<text.length){
   if(string){
    if(string.hex){
     if(!hex.test(text[i]))invalid();
     if(string.keep)string.raw+=text[i];
     string.hex--;i++;continue;
    }
    if(string.escaped){
     const character=text[i++];
     if(!'"\\/bfnrtu'.includes(character))invalid();
     if(string.keep)string.raw+=character;
     string.escaped=false;
     if(character==='u')string.hex=4;
     continue;
    }
    plain.lastIndex=i;
    if(plain.test(text)){
     if(string.keep)string.raw+=text.slice(i,plain.lastIndex);
     i=plain.lastIndex;continue;
    }
    const character=text[i++];
    if(character==='\\'){
     if(string.keep)string.raw+='\\';
     string.escaped=true;continue;
    }
    if(character!=='"')invalid();
    if(string.keep)string.raw+='"';
    stringValue(string.raw);
    string=null;continue;
   }
   white.lastIndex=i;
   if(white.test(text)){i=white.lastIndex;continue;}
   const character=text[i], f=top();
   if(character==='"'){
    const key=f?.kind==='{'&&(f.state==='key'||f.state==='first');
    const select=key?null:valueSelector();
    string={keep:key?projectObject(f.select):select===scalar||select===truth,raw:'"',escaped:false,hex:0};
    i++;continue;
   }
   if(character==='{'||character==='['){
    const select=valueSelector();
    stack.push({kind:character,state:'first',select,
     data:character==='{'&&projectObject(select)?Object.create(null):character==='['&&select===anyAnnual?false:undefined});
    i++;continue;
   }
   if(character==='}'||character===']'){
    if(!f||f.kind!==(character==='}'?'{':'[')||!['first','after'].includes(f.state))invalid();
    stack.pop();accept(f.select===truth?true:f.data);i++;continue;
   }
   if(character===':'){
    if(f?.kind!=='{'||f.state!=='colon')invalid();
    f.state='value';i++;continue;
   }
   if(character===','){
    if(!f||f.state!=='after')invalid();
    f.state=f.kind==='{'?'key':'value';i++;continue;
   }
   const select=valueSelector();
   atom.lastIndex=i;
   if(!atom.test(text))invalid();
   if(!final&&atom.lastIndex===text.length)return text.slice(i);
   const raw=text.slice(i,atom.lastIndex);
   if(!['null','true','false'].includes(raw)&&!number.test(raw))invalid();
   const scalarValue=select===null||select===anyAnnual?undefined:
    raw==='null'?null:raw==='true'?true:raw==='false'?false:Number(raw);
   accept(select===truth?Boolean(scalarValue):scalarValue);
   i=atom.lastIndex;
  }
  return '';
 }
 for await(const chunk of chunks)tail=consume(tail+chunk);
 consume(tail,true);
 if(!rootRead||stack.length||string||!result?.world||!result.opening)invalid();
 const summarize=w=>{
  const history=w.extensions?.[WORLD_KEY]?.history;
  return {date:w.position?.date,observations:w.extensions?.[observations]===true,
   annualSuccess:typeof history==='boolean'?history:undefined};
 };
 const projection={world:summarize(result.world),opening:summarize(result.opening)};
 if(Object.values(projection).some(w=>typeof w.date!=='string'))invalid();
 return projection;
}

export function handoffSource(path){
 return pipeline(createReadStream(path),createGunzip().setEncoding('utf8'),projectHandoffSource);
}

export function qualifiesHandoff(row,date){
 if(row.date!==date||!row.observations)return false;
 if(typeof row.annualSuccess!=='boolean')
  throw new TypeError('Handoff checkpoint candidate has missing or unreadable runtime history');
 return row.annualSuccess;
}
