/** Reviewed P2 preview-only background inventory. Validated against the published art QA snapshot before release. */
export const P2_ART_COMMIT = "3a3ba2cb561c4204d322840205a2b065f423feea";
export const P2_ART_PAGES_COMMIT = "d6cf199d145eb168dbd6d4868a73f2e6d1cb93e4";
const rows = [
  ["leisure", "休閒與娛樂", "leisure-park-path", "公園步道", "winter", "51ce5dc47ca6c6ad494e2657515d6ed19957a1420d6cd2a061d96b0e4f13b0e3", "0120218f640abb20e1d59e4fc26cdb525889a6c3e468fc53ff6b1d8cc5c39f20"],
  ["leisure", "休閒與娛樂", "leisure-coast", "海邊／海岸", "winter", "6a4f737dc2770f9000d18db3394076c5a44cb556a6cc2db97f63c321bcdc8404", "95a4c2bbc28c21cbdf82c092130ddd73cb7e0e3a15ab7fc17551935f78693be6"],
  ["leisure", "休閒與娛樂", "leisure-forest-trail", "山林步道", "winter", "3e84dbe5fa074f5e17fe69ad01d7a96486962cda7bfa76b7e82d78cf12d002a0", "ca11678fdcfa783ebd54892fc9b702ac27bfc1d008d6a93d3b364edde7a4d356"],
  ["leisure", "休閒與娛樂", "leisure-water-park", "臺灣親水公園戲水區", "day", "61c425ae715e8ffab32221a52ff25d09f830fff0f7768979a9fa7f98bb9f8b8b", "ce6162d1abf78cfbe4734f71c5fb0004df5f9c7cbba0af347900389437d2eabf"],
  ["leisure", "休閒與娛樂", "leisure-hot-spring", "通用溫泉浴場", "shared", "61fd78e600ec5cd57f370bfb96e71cec707e4ca91b2074308d88d78816820911", "ff6f486324d53bdfc3dc630ff61da5e3c7e16b13173f4345e4efa2c8ea3691ba"],
  ["leisure", "休閒與娛樂", "leisure-tropical-beach", "熱帶沙灘／海島海灘", "day", "440c45a9cad1c140fb03492c54df913ffdeab4647aa4c69ad7d2c0843b39086b", "1b8ccf90defb35514d4163d07e2b33b5a76cf99a14a17b5640ddfc41a2f74375"],
  ["travel", "交通與國內旅遊", "travel-hotel-terrace", "旅館景觀露台", "day", "3c18a107ffbd8d40b53b63131ac924a5a04067eceea7d74673b1c987694d5979", "27e52cd812863dab8c9334f778bf38592b3cda5a9ec028af000f6f467d0bed74"],
  ["travel", "交通與國內旅遊", "travel-ferry-terminal", "港口／渡輪碼頭", "day", "25df23d7be33f8c7b1de3cf390cf177fd65d72b21903083641c0cdc7310fc2b6", "5480f330298446a2429835ba908a34718116a178a6136fd0582a480866c5aa38"],
  ["overseas", "海外旅遊", "overseas-indoor-restaurant", "海外特色室內餐廳", "shared", "e6961d9f210160dd9d869be11e724ef9e7ffae21c5c9eb4e3ab3b38ce8cde421", "4d1a8a6192a7a7ad04673c6892c86a3eb5cbe115f8f81e588b7248bfc22c1fed"],
];
export const P2_PREVIEW_BACKGROUNDS = Object.freeze(rows.map(([group,groupLabel,scene,sceneLabel,variant,desktop,mobile]) =>
 Object.freeze({group,groupLabel,scene,sceneLabel,variant,filename:scene+'-'+variant+'.webp',
  p2Proof:Object.freeze({desktop,mobile})})));
const seasonal = new Set(P2_PREVIEW_BACKGROUNDS.filter(entry=>entry.variant==='winter').map(entry=>entry.scene));

/** All approved P2 windows occur in Nov–Mar (winter) or Apr–Oct (summer).
 * Here the previously validated season substitutes for a live calendar date; no game date advances. */
export function p2SeasonalVariant(story, scene, light) {
 if(story.category!=='P2'||!seasonal.has(scene)||light!=='day')return null;
 return story.trigger?.season==='winter'?'winter':null;
}
export function p2Entries(entries, story) {
 return story.category==='P2'?[...entries,...P2_PREVIEW_BACKGROUNDS]:entries;
}
export function p2Catalog(catalog, story) {
 if(story.category!=='P2')return catalog;
 const out=new Map(catalog);
 for(const {scene,group,variant} of P2_PREVIEW_BACKGROUNDS){
  const before=out.get(scene);
  out.set(scene,{group:before?.group??group,variants:[...new Set([...(before?.variants??[]),variant])]});
 }
 return out;
}
export const p2AssetPath = (entry, orientation) => 'preview-p/web/assets/backgrounds/'+orientation+'/'+entry.filename;
