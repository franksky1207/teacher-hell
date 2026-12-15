import {renderBackgroundPreview,mountBackgroundPreview} from "./background-preview.r-3167398ef2bdbf6b.js";
import {renderFullSheetPreview,mountFullSheetPreview} from "./full-sheet-preview.r-3167398ef2bdbf6b.js";
import {renderNpcSilhouettePreview,mountNpcSilhouettePreview} from "./npc-silhouette-preview.r-3167398ef2bdbf6b.js";

export const ART_PREVIEW_CATEGORIES=Object.freeze([
 ['students','學生立繪'],
 ['silhouettes','NPC 剪影'],
 ['backgrounds','背景圖']
]);

export function renderArtPreview(){
 return `<section class="art-preview" aria-label="美術素材預覽">
  <label class="art-preview-category">素材分類
   <select data-art-preview-category aria-label="選擇美術素材分類">
    ${ART_PREVIEW_CATEGORIES.map(([id,name])=>`<option value="${id}">${name}</option>`).join('')}
   </select>
  </label>
  <div data-art-preview-content></div>
 </section>`;
}

export function mountArtPreview(root,{allowOcclusionDemo=true,readAsset,forceRefresh=!readAsset}={}){
 if(!root)return;
 const category=root.querySelector('[data-art-preview-category]');
 const content=root.querySelector('[data-art-preview-content]');
 let dispose;
 const show=()=>{
  dispose?.();
  dispose=null;
  if(category.value==='backgrounds'){
   content.innerHTML=renderBackgroundPreview({allowOcclusionDemo});
   dispose=mountBackgroundPreview(content.querySelector('.background-preview'),{readAsset});
  }else if(category.value==='silhouettes'){
   content.innerHTML=renderNpcSilhouettePreview();
   dispose=mountNpcSilhouettePreview(content.querySelector('.npc-silhouette-preview'),{readAsset,forceRefresh});
  }else{
   content.innerHTML=renderFullSheetPreview();
   dispose=mountFullSheetPreview(content.querySelector('.full-sheet-preview'),{readAsset,forceRefresh});
  }
 };
 category.addEventListener('change',show);
 show();
 return ()=>{category.removeEventListener('change',show);dispose?.();};
}
