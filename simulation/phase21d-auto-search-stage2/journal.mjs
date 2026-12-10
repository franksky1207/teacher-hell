import assert from 'node:assert/strict';
import {mkdirSync,readdirSync,readFileSync,writeFileSync,fsyncSync,renameSync,openSync,closeSync} from 'node:fs';
import {join} from 'node:path';
import {sha} from './engine.mjs';
export function journal(dir){
 mkdirSync(dir,{recursive:true});
 const dirfd=openSync(dir,'r');
 const files=readdirSync(dir).filter(f=>/^\d{8}\.json$/.test(f)).sort(),events=[];
 let prev=null;
 const number=n=>String(n).padStart(8,'0')+'.json';
 for(const [i,name] of files.entries()){
  assert.equal(name,number(i+1),'journal gap');
  const {digest,...x}=JSON.parse(readFileSync(join(dir,name),'utf8'));
  assert.equal(x.seq,i+1);assert.equal(x.prev,prev);assert.equal(digest,sha(JSON.stringify(x)),'journal checksum mismatch '+name);
  events.push(x);prev=digest;
 }
 function add(event){
  const x={seq:events.length+1,prev,at:new Date().toISOString(),...event},digest=sha(JSON.stringify(x));
  const name=join(dir,number(x.seq)),staging=name+'.tmp-'+process.pid;
  const fd=openSync(staging,'wx');
  try{writeFileSync(fd,JSON.stringify({...x,digest})+'\n');fsyncSync(fd);}finally{closeSync(fd);}
  renameSync(staging,name);fsyncSync(dirfd);events.push(x);prev=digest;return x;
 }
 return {events,add,close:()=>closeSync(dirfd)};
}
