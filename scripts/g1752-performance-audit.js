/** Quality signals over the authoritative compiler snapshots; never semantic approval. */
import {compileStoryPreview,storyOpeningPages} from '../src/runtime/story-preview-content.js';
export function auditStoryPerformance(detail, compiled=compileStoryPreview(detail)) {
 const openingIds=storyOpeningPages(detail.opening).map(p=>p.id);
 const findings=[],groups=[['opening',compiled.pages],...compiled.resultPages.map((p,i)=>['R'+(i+1),p])];
 let maxCast=0,maxVisibleCast=0,singleNpcPages=0,twoNpcPages=0,communication=0,background=0,pages=0;
 for(const [group,sequence] of groups)for(const [index,page] of sequence.entries()){
  pages++;maxCast=Math.max(maxCast,page.cast.length);
  const remote=['phone','chat','email'].includes(page.presentation);
  if(remote)communication++;
  // Phone projection intentionally hides all local portraits (web/story-scene.js).
  const visible=page.presentation==='phone'?[]:page.cast;
  maxVisibleCast=Math.max(maxVisibleCast,visible.length);
  if(visible.length===1)singleNpcPages++;if(visible.length===2)twoNpcPages++;
  const reasons=[];
  if(remote&&page.speaker!=='teacher'&&page.cast.some(a=>a.role===page.speaker))reasons.push(['review','remote-speaker-on-stage']);
  if(page.presentation==='narration'&&/[「『]/.test(page.text))reasons.push(['review','quotation-in-narration']);
  if(page.presentation==='narration'&&/電話|來電|通話|訊息|私訊|簡訊|群組/.test(page.text))reasons.push(['review','communication-in-narration']);
  if(!visible.length&&!remote){
   background++;
   reasons.push(['review','background-only']);
   if(compiled.slots.size&&/學生|同事|家長|父親|母親|老師|職員/.test(page.text))reasons.push(['review','possible-missing-actor']);
  }
  if(index&&(/^(?:隔天|翌日|第二天|隔週|一週後)/.test(page.text)||sequence[index-1].scene!==page.scene)&&page.cast.some(a=>sequence[index-1].cast.some(b=>a.role===b.role))&&!(page.performance?.exit?.length))reasons.push(['review','time-or-scene-cast-continuity']);
  if(page.presentation==='narration'&&/[「『]/.test(sequence[index-1]?.text??'')&&!/[」』]/.test(sequence[index-1]?.text??'')&&/[」』]/.test(page.text))reasons.push(['review','quote-across-pages']);
  if(reasons.length)findings.push({group,page:index+1,location:group==='opening'?`avg.opening.${openingIds[index]}`:`avg.results.${group}.pages[${index}]`,reasons,cast:visible.map(a=>a.role),presentation:page.presentation,excerpt:page.text.slice(0,100)});
 }
 return {numericSlotCount:compiled.numericSlots.size,pages,maxCast,maxVisibleCast,singleNpcPages,twoNpcPages,communication,background,findings};
}
