/** Shared interpretation of an actual presented page, not an exposure write.
 * Keep the 19-D conservative signal: annotated active speaking only, onstage
 * or via a supported remote form. Silent presence and narration do not count. */
import {TG_INTERACTION_FACT} from "./student-exposure.r-5dc4b494a07ab653.js";

export function tgInteractionPage(page,actor,reservation,branch,index){
 if(actor?.kind!=='student'||!page.annotated||!page.text.trim()||(!page.cast.some(a=>a.role===page.speaker)&&
    !['phone','chat','email'].includes(page.presentation)))return null;
 return Object.freeze({type:TG_INTERACTION_FACT,storyId:reservation.storyId,sourceSha256:reservation.sourceSha256,
  date:reservation.date,slotId:reservation.slotId,role:page.speaker,id:actor.id,branch,page:index});
}
