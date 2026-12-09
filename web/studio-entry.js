// This discoverability gesture is not authentication. It only reveals public links
// within this page's lifetime; it has no persistent storage or game privileges.
let unlocked=false;
const links=[['演出工作室','../studio/'],['故事資料館','../stories/']];
export function mountStudioEntry(dialog,{base=dialog?.ownerDocument.baseURI,now=()=>performance.now()}={}){
 const title=dialog?.querySelector('header h2');
 if(!title)return;
 const body=dialog.ownerDocument.createElement('section');
 body.className='studio-entry';
 body.hidden=true;
 dialog.append(body);
 const showLinks=()=>{
  body.hidden=false;
  body.replaceChildren(...links.map(([label,path])=>{
   const link=dialog.ownerDocument.createElement('a');
   link.textContent=label;link.href=new URL(path,base).href;
   link.target='_blank';link.rel='noopener noreferrer';
   return link;
  }));
 };
 if(unlocked){showLinks();return;}
 let clicks=0,previous=-Infinity;
 dialog.addEventListener('click',event=>{
  if(!title.contains(event.target)){clicks=0;return;}
  const timestamp=now();
  clicks=timestamp-previous<=1200?clicks+1:1;previous=timestamp;
  if(clicks!==3||!body.hidden)return;
  body.hidden=false;
  body.innerHTML='<form><label>工具入口密碼 <input type="password" required autocomplete="off" autocapitalize="none" spellcheck="false"></label> <button type="submit">解鎖</button><p role="status"></p></form>';
  const field=body.querySelector('input');
  body.querySelector('form').addEventListener('submit',event=>{
   event.preventDefault();
   if(field.value==='franksky'){unlocked=true;showLinks();body.querySelector('a').focus();}
   else{field.value='';body.querySelector('[role=status]').textContent='密碼不正確，遊戲不受影響。';field.focus();}
  });
  field.focus();
 });
}
