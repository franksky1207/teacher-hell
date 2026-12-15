// Loaded only inside the same-origin workshop frame. Read the actual menu and
// program together, including future optgroups, without evaluating source text.
(()=>{
 const entries=Array.from(menu.options,(option,i)=>{
  const item=program[i];
  return {
   code:option.value, number:String(i+1).padStart(2,'0'), title:item.title,
   seconds:item.seconds, music:item.music,
   versions:item.versions.map(v=>({
    name:v.name,date:v.date,
    shots:v.shots.map(s=>({
     bg:s.bg,wear:s.wear,cell:s.cell,caption:s.caption,
     students:s.students??pairs[s.group]??[]
    }))
   }))
  };
 });
 const report=()=>window.dispatchEvent(new CustomEvent('gallery-selection',{
  detail:{entries,scene:menu.selectedIndex,version:choices.selectedIndex}
 }));
 menu.addEventListener('change',report);
 choices.addEventListener('change',report);
 window.addEventListener('gallery-select',({detail})=>{
  const i=entries.findIndex(e=>e.code===detail.code);
  if(i<0)return;
  menu.selectedIndex=i;
  choices.replaceChildren(...entries[i].versions.map(v=>new Option(v.name)));
  choices.disabled=choices.length===1;
  choices.selectedIndex=entries[i].versions[detail.version]?detail.version:0;
  choices.dispatchEvent(new Event('change'));
 });
 window.addEventListener('gallery-close',()=>{pause();audio.removeAttribute('src');audio.load()},{once:true});
 report();
})();
