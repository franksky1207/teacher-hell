import re
from pathlib import Path
probe=Path(__file__).with_name('passive-worker.js').read_text()
def patches(path,s):
 def swap(old,new):
  nonlocal s
  assert s.count(old)==1,(path,old)
  s=s.replace(old,new,1)
 def wrap(name,stage,fields='{}',is_async=False):
  signature=('async ' if is_async else '')+'function '+name+'('
  match=re.search(r'(?m)^[ 	]*(export )?'+re.escape(signature),s)
  assert match,(path,name)
  args='...args'; call=('await ' if is_async else '')+name+'26I(...args)'
  swap(match.group(0),f"{match.group(1) or ''}{signature}{args}){{const t=performance.now();try{{return {call};}}finally{{globalThis.phase26gPerf?.('{stage}',t,{fields});}}}}\n"+signature.replace(name+'(',name+'26I('))
 if path=='/web/progress-worker.js':
  return probe+'\n'+s
 if path=='/src/storage/format.js':
  parse=next(line for line in s.splitlines() if line.strip().startswith('const parsed=') and 'text=null;' in line)
  swap(parse,"  const started=performance.now(),chars=text.length;\n"+parse+"\n  globalThis.phase26gPerf?.('v3-json-parse-or-seal',started,{chars});")
  wrap('restoreOwnedText','restoreOwnedText','{}',True)
  wrap('checkedSave','checkedSave',"{world:globalThis.phase26iId?.(args[0]?.world),opening:globalThis.phase26iId?.(args[0]?.opening),live:args[2]===true}")
 if path=='/src/runtime/model.js':
  if 'function parseStoredTransactionSource(' in s:
   swap('  const value=JSON.parse(text);','  const started=performance.now(),value=JSON.parse(text);globalThis.phase26gPerf?.("v3-json-parse",started);')
   seal='sealTransactionData' if 'function sealTransactionData(' in s else 'seal'
   swap(f'  {seal}(value);\n  if(value?.world',f'  const sealStart=performance.now();{seal}(value);globalThis.phase26gPerf?.("immutable-input-seal",sealStart);\n  if(value?.world')
  if 'function checkedLedgerPrefix(' in s:
   swap('function checkedLedgerPrefix(world,prior){','''function checkedLedgerPrefix(world,prior){
  const t=performance.now(),answer=checkedLedgerPrefix26L(world,prior),r=runtimeOf(world);
  globalThis.phase26gPerf?.('ledger-proof-scope',t,{revision:r.revision,sharedHistory:answer?.history.length??0,
   sharedCommits:answer?.commits.length??0,intrinsicHistory:r.history.length-(answer?.history.length??0),
   intrinsicCommits:r.commits.length-(answer?.commits.length??0),historyReferencesRechecked:r.history.length});
  return answer;
}
function checkedLedgerPrefix26L(world,prior){''')
  for name in ('validateWorldState','restoreWorldState'):
   wrap(name,name,'globalThis.phase26iId?.(args[0])')
 if path=='/src/runtime/transactions.js':
  for name in ('prepareDraft','prepareWorldOperation','prepareWorldDraftForStoredCommit'):
   if 'function '+name+'(' in s:wrap(name,name,'globalThis.phase26iId?.(args[0])')
 if path=='/src/runtime/academics.js':
  wrap('validateAcademicHistory','validateAcademicHistory','globalThis.phase26iId?.(args[0])')
  if 'function replayAcademicProjection(' in s:
   swap(' for(let i=start;i<history.length;i++){',' const probeStart=performance.now();let replayed=0;\n for(let i=start;i<history.length;i++){')
   swap("  if(h.type==='academic')applyAcademic(s,structuredClone(h.data.input),restoreRandom(h.data.randomBefore),h.data.version);","  if(h.type==='academic'){replayed++;applyAcademic(s,structuredClone(h.data.input),restoreRandom(h.data.randomBefore),h.data.version);}")
   swap(' return s;\n}\nfunction academicProjection',' globalThis.phase26jReplay?.(w,probeStart,start,replayed);\n return s;\n}\nfunction academicProjection')
  else:
   swap(" for(let i=owned?.cursor??0;i<history.length;i++){const h=history[i];if(h.type==='academic')applyAcademic(s,structuredClone(h.data.input),restoreRandom(h.data.randomBefore),h.data.version);}",""" const start=owned?.cursor??0,t=performance.now();let replayed=0;
 for(let i=start;i<history.length;i++){const h=history[i];if(h.type==='academic'){replayed++;applyAcademic(s,structuredClone(h.data.input),restoreRandom(h.data.randomBefore),h.data.version);}}
 globalThis.phase26jReplay?.(w,t,start,replayed);""")
 if path=='/src/storage/verified-import.js':
  if 'function prepareVerifiedStoredCommit(' in s:
   wrap('prepareVerifiedStoredCommit','prepareVerifiedCommit',"{world:globalThis.phase26iId?.(args[0]),opening:globalThis.phase26iId?.(args[1]),storedOpening:true}")
  swap('export const prepareVerifiedCommit=(world,opening)=>capsuleFor(createSave(world,opening));',"""export function prepareVerifiedCommit(world,opening){
   const t=performance.now();try{return capsuleFor(createSave(world,opening));}
   finally{globalThis.phase26gPerf?.('prepareVerifiedCommit',t,{world:globalThis.phase26iId?.(world),opening:globalThis.phase26iId?.(opening)});}
  }""")
 if path=='/src/storage/indexeddb.js':
  swap("  let index=0,total=0;const decoder", "  const unpackStart=performance.now();\n  let index=0,total=0;const decoder")
  swap("return parts.join('');","""const decompressed=parts.join('');
  globalThis.phase26gPerf?.('gzip-inflate-decode',unpackStart,{bytes:total});return decompressed;""")
  wrap('packGzipChunks','pack-gzip-wall-includes-stringify','{}',True)
  for name in ['read','inspect','inspectTransactionSuccessor']:
   wrap(name,'input-'+name,'{}',True)
  wrap('writeOwned','writeOwned','{}',True)
  swap('  let rawBytes=0;', '  let stringifyMs=0;let rawBytes=0;')
  swap('    const {value,done}=chunks.next();','    const t=performance.now(),{value,done}=chunks.next();stringifyMs+=performance.now()-t;')
  swap('  if(used)pages.push(pending.slice(0,used));','  if(used)pages.push(pending.slice(0,used));globalThis.phase26gPerf?.("streamed-serialization",performance.now()-stringifyMs,{rawBytes});')
 return s
