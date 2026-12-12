/** Native keyboard access with a scoped focus loop; never advances a story. */
const selector='button:not(:disabled), select:not(:disabled), input:not(:disabled), a[href], summary, [tabindex="0"]';
const actionable=root=>[...root.querySelectorAll(selector)].filter(node=>node.getClientRects().length>0&&!node.closest('[inert]'));
export function focusDeskDialog(root,{onClose,trigger=root.ownerDocument.activeElement}={}){
 const close=root.querySelector('[data-action="close"]');
 close?.focus({preventScroll:true});
 root.addEventListener('keydown',event=>{
  if(event.key==='Escape'){event.preventDefault();event.stopPropagation();onClose?.();return;}
  if(event.key!=='Tab')return;
  const controls=actionable(root),first=controls[0],last=controls.at(-1);
  if(!first)return;
  if(event.shiftKey&&(event.target===first||!root.contains(event.target))){event.preventDefault();last.focus();}
  else if(!event.shiftKey&&event.target===last){event.preventDefault();first.focus();}
 });
 return ()=>{
  if(trigger?.isConnected)trigger.focus({preventScroll:true});
 };
}
