(() => {
 const started=performance.now(), collections={}, timeline=[], tags=new WeakMap();
 const note=(name,t=performance.now(),bytes=0)=>{let x=collections[name]??={count:0,ms:0,bytes:0};x.count++;x.ms+=performance.now()-t;x.bytes+=bytes};
 const event=(name,detail)=>{timeline.push({name,detail,t:performance.now()-started});if(timeline.length>100)timeline.shift()};
 const key=v=>String(v?.url??v);
 const md=v=>key(v).includes('/.player-cache/sha256/');
 const marker=v=>['active','pending'].find(n=>key(v).endsWith('/.player-cache/'+n));
 const match=Cache.prototype.match, put=Cache.prototype.put, del=Cache.prototype.delete, ab=Response.prototype.arrayBuffer, sha=SubtleCrypto.prototype.digest;
 Cache.prototype.match=async function(k,...a){const t=performance.now();const r=await match.call(this,k,...a);if(md(k)){note(r?'match-hit':'match-miss',t);if(r)tags.set(r,true)}return r};
 Cache.prototype.put=async function(k,v,...a){const t=performance.now();const r=await put.call(this,k,v,...a);if(marker(k))event('marker-put',marker(k));if(md(k))note('verified-content-put',t,Number(v.headers.get('content-length'))||0);return r};
 Cache.prototype.delete=async function(k,...a){const r=await del.call(this,k,...a);if(marker(k))event('marker-delete',marker(k));return r};
 Response.prototype.arrayBuffer=async function(...a){const t=performance.now(), b=await ab.apply(this,a);if(tags.has(this)){tags.set(b,true);note('cached-body-read',t,b.byteLength)}return b};
 SubtleCrypto.prototype.digest=async function(h,b){const t=performance.now(),r=await sha.call(this,h,b);note(tags.has(b)?'cached-sha':'other-sha',t,b.byteLength);return r};
 const lock=LockManager.prototype.request;
 LockManager.prototype.request=function(name,...a){const start=performance.now(), cb=a.pop();return lock.call(this,name,...a,async(...p)=>{note('lock-wait',start);event('lock-acquired',String(name).split('/').at(-1));try{return await cb(...p)}finally{event('lock-released',String(name).split('/').at(-1))}})};
 navigator.serviceWorker?.addEventListener('controllerchange',()=>event('controllerchange',navigator.serviceWorker.controller?.scriptURL));
 document.addEventListener('click',e=>{if(e.target.matches('[data-start]'))event('UI-start',e.target.textContent)},true);
 globalThis.rel18metrics=()=>({collections,timeline,time:performance.now()-started});
})();
