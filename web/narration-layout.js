// Presentation only. The original line is never edited or used as markup.
const major=new Map([['，',1],['；',2],['：',2]]);
const pairs=new Map([['「','」'],['『','』'],['（','）'],['《','》'],['〈','〉'],['【','】'],['(',')'],['[',']'],['“','”'],['‘','’']]);
const closing=new Set(pairs.values());
const readable=c=>/[\p{L}\p{N}]/u.test(c);

export function narrationBreaks(line){
 const chars=[...line],counts=[0],offsets=[0],stack=[],cuts=[];
 for(const c of chars){
  counts.push(counts.at(-1)+Number(readable(c)));
  offsets.push(offsets.at(-1)+c.length);
 }
 const size=counts.at(-1);
 for(let i=0;i<chars.length;i++){
  const c=chars[i];
  if(pairs.has(c))stack.push(pairs.get(c));
  else if(c===stack.at(-1))stack.pop();
  if(!major.has(c))continue;
  // A pause inside a quotation is not a candidate unless the quote ends here.
  let k=i+1,n=stack.length;
  while(n&&chars[k]===stack[n-1]){n--;k++;}
  if(n||closing.has(chars[k])||counts[k]<4||size-counts[k]<4)continue;
  cuts.push({at:offsets[k],distance:Math.abs(size-2*counts[k]),rank:major.get(c)});
 }
 return cuts.sort((a,b)=>a.distance-b.distance||b.rank-a.rank||a.at-b.at).map(c=>c.at);
}

export function preferredNarrationBreak(line,width,measure){
 // No forced break if the whole sentence fits, or in an unmeasurable layout.
 if(!line||!Number.isFinite(width)||width<=0||!(measure(line)>width))return 0;
 return narrationBreaks(line).find(i=>measure(line.slice(0,i))<=width&&measure(line.slice(i))<=width)??0;
}

export function createNarrationLayout(doc){
 const win=doc.defaultView,entries=new Map();
 let frame=0,watching=false;
 const queue=()=>{
  if(!entries.size||frame)return;
  frame=win.requestAnimationFrame(()=>{
   frame=0;
   for(const entry of entries.values())layout(entry);
  });
 };
 const observer=win.ResizeObserver?new win.ResizeObserver(queue):null;
 function layout(entry){
  const {node,line,probe}=entry;
  if(!node.isConnected||!line)return;
  const width=node.getBoundingClientRect().width;
  if(!width)return;
  const measure=value=>{
   probe.textContent=value;
   return probe.getBoundingClientRect().width;
  };
  const cut=preferredNarrationBreak(line,width,measure);
  probe.textContent='';
  if(entry.cut===cut)return;
  entry.cut=cut;
  if(!cut)node.textContent=line;
  else node.replaceChildren(doc.createTextNode(line.slice(0,cut)),doc.createElement('br'),doc.createTextNode(line.slice(cut)));
 }
 function show(node,line){
  let entry=entries.get(node);
  if(!entry){
   const probe=doc.createElement('span');
   probe.dataset.narrationMeasure='';
   probe.setAttribute('aria-hidden','true');
   node.after(probe);
   entry={node,probe,line:null,cut:null};
   entries.set(node,entry);
   observer?.observe(node);
   if(!watching){
    watching=true;
    win.addEventListener('resize',queue);
    doc.fonts?.addEventListener?.('loadingdone',queue);
   }
  }
  if(entry.line!==line){
   entry.line=line;
   entry.cut=0;
   node.textContent=line;
  }
  // First paint gets the chosen layout. Resizing only edits presentation.
  layout(entry);
 }
 function clear(){
  if(frame)win.cancelAnimationFrame(frame);
  frame=0;
  observer?.disconnect();
  for(const {probe} of entries.values())probe.remove();
  entries.clear();
  if(watching){
   watching=false;
   win.removeEventListener('resize',queue);
   doc.fonts?.removeEventListener?.('loadingdone',queue);
  }
 }
 return {show,clear};
}
