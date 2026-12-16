import {rescueCardInventory} from "../src/runtime/rescue-card-state.r-d9d5ed6de8a230f4.js";
import {pendingPhase21dNarration} from "../src/runtime/phase21d-narration.r-5dc4b494a07ab653.js";

// Use only confirmed public fields. The supply record also contains private
// draw evidence, and inventory changes precede the player's reveal.
export function projectRescueHistory(world){
 const cards=rescueCardInventory(world);
 if(!cards)return null;
 const today=world.position.date,entries=[];
 let count=cards.count,used=0,received=0;
 for(const {type,at,data} of world.extensions['teacher-hell/world'].history){
  if(at.date>today)continue;
  if(type==='rescue-card-use'){
   if(cards.pendingUse?.resultId===data.receiptId){count=data.beforeCount;continue;}
   used++;
   entries.push({date:at.date,title:'使用救命卡',result:'恢復'+data.state+'，剩下 '+data.afterCount+' 張'});
  }else if(type==='rescue-supply-draw'||type==='rescue-annual-award'){
   const annual=type==='rescue-annual-award';
   if(annual?at.date===today&&pendingPhase21dNarration(world):cards.supply.pending?.resultId===data.resultId){
    count=data.beforeCount;
    continue;
   }
   const gain=data.afterCount-data.beforeCount;
   received+=gain;
   entries.push({date:at.date,title:annual?'救命卡年度獎勵':'今日的小確幸',
    result:gain?'獲得救命卡 '+gain+' 張':annual?'救命卡已達上限，未增加':'未獲得救命卡'});
  }
 }
 return {count,used,received,entries};
}
