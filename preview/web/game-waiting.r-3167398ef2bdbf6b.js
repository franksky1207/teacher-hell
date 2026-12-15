import {createWaitingOverlay} from "./loading-overlay.r-3167398ef2bdbf6b.js";

// Presentation only: this lease observes the real operation; it does not
// sleep, start jobs, affect saves, or retain game state.
export function installGameWaiting(underlay){
 if(!underlay)return {begin:()=>()=>{},cancel:()=>{}};
 const doc=underlay.ownerDocument, owner=doc.defaultView;
 let stage, controller, settle;
 const leases=new Set();
 function cancel(){
  leases.clear();
  settle=null;
  controller?.destroy();
  stage?.remove();
  controller=stage=null;
 }
 owner.addEventListener('pagehide',cancel);
 return {
  begin(){
   // A missing cosmetic asset/module must not reject a real save.
   try{
    if(!controller){
     stage=doc.createElement('div');
     stage.className='game-waiting-stage';
     doc.body.append(stage);
     controller=createWaitingOverlay({stage,underlay,base:new URL('./',doc.baseURI)});
    }
    if(!leases.size)settle=controller.begin();
   }catch{
    cancel();
    return ()=>{};
   }
   const key={};
   leases.add(key);
   return ()=>{
    if(!leases.delete(key)||leases.size)return;
    settle?.finish();
    settle=null;
   };
  },
  cancel,
 };
}
