/** Bounded serialization of the verified, plain-JSON parts of a portable v3
 * envelope. Do not use for an arbitrary object graph. Parent key ordering
 * and individual record serialization come from native JSON.stringify. */
export const SAVE_TEXT_CHUNK=262144;
export const largeSave=save=>(save?.world?.extensions?.['teacher-hell/world']?.history?.length??0)+
 (save?.opening?.extensions?.['teacher-hell/world']?.history?.length??0)>=4096;
const rootKeys=new Set(['world','opening']);
const branchKeys=new Set(['extensions','numeric','teacher-hell/world']);
const absent=v=>v===undefined||typeof v==='function'||typeof v==='symbol';
function* jsonArray(value){
 yield '[';
 // Native JSON handles nulls, numbers, escaping and ordering per record.
 for(let i=0;i<value.length;i+=32){
  if(i)yield ',';
  yield JSON.stringify(value.slice(i,i+32)).slice(1,-1);
 }
 yield ']';
}
function plain(value){
 return value!==null&&typeof value==='object'&&!Array.isArray(value)&&
  (Object.getPrototypeOf(value)===Object.prototype||Object.getPrototypeOf(value)===null);
}
function* jsonPieces(object,level=0){
 yield '{';let first=true;
 for(const key of Object.keys(object)){
  const value=object[key];if(absent(value))continue;
  if(!first)yield ',';first=false;
  yield JSON.stringify(key)+':';
  if(level<5&&(level===0?rootKeys:branchKeys).has(key)&&plain(value)&&typeof value.toJSON!=='function')yield* jsonPieces(value,level+1);
  else if(level>0&&Array.isArray(value)&&value.length>=64&&['commits','history','receipts','facts','disclosures'].includes(key))yield* jsonArray(value);
  else yield JSON.stringify(value);
 }
 yield '}';
}
export function* portableSaveChunks(payload){
 let pending='';
 for(const piece of jsonPieces(payload)){
  pending+=piece;
  while(pending.length>=SAVE_TEXT_CHUNK){
   let end=SAVE_TEXT_CHUNK;
   const last=pending.charCodeAt(end-1);
   if(last>=0xd800&&last<=0xdbff)end--;
   yield pending.slice(0,end);pending=pending.slice(end);
  }
 }
 if(pending)yield pending;
}
