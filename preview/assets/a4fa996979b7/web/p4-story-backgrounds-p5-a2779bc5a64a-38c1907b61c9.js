/** Approved P4 exam venues. Reuse the hash-pinned, same-origin background QA files. */
export const P4_ART_APPROVAL_COMMIT = '375c5b9b1dd72a43aca30da5b5acfd56d166e54e';
export const P4_ART_PAGES_COMMIT = '10dc055687040d23871f75a388d7a851f8ebf371';
const rows = [
  ["P4-N02","outside-exam-venue-entrance","校外考場入口",["P4-103","P4-111"],"6fb83340863dad355b4588efc1b08106f17fd2c7","5c66a245a75095d1a07e7e6ce674dadc629e205e3ecd50c3d3809b6609d32205","1b4655ba85662af2f14064a150696cc22c43236573d41f452033735f25b10557"],
  ["P4-N03","outside-exam-candidate-lounge","考生服務休息區",["P4-104","P4-106","P4-107","P4-108","P4-110"],"1c36f06bc7047cf14adc434ed387563d48ae32ac","8c3d985c05d0394ac8998530c6347d1d30399327fa7f24847383d31b8f158e46","c4efa877ac868f24ef117084537d73d245bd3aa36ef2ceb1f5d858a1f17785a2"],
];
export const P4_PREVIEW_BACKGROUNDS = Object.freeze(rows.map(([code,scene,sceneLabel,ids,assetCommit,desktop,mobile]) =>
  Object.freeze({code,group:'outside',groupLabel:'戶外與公共場所',scene,sceneLabel,variant:'day',filename:scene+'-day.webp',
    storyIds:Object.freeze(ids),assetCommit,p4Proof:Object.freeze({desktop,mobile})})));
export const p4AssetPath = (entry,orientation) => 'preview-p/web/assets/backgrounds/'+orientation+'/'+entry.filename;
export function p4Entries(entries,story) {
  if(story.category!=='P4') return entries;
  const matches=P4_PREVIEW_BACKGROUNDS.filter(row=>row.storyIds.includes(story.id));
  return matches.length?[...entries,...matches]:entries;
}
export function p4Catalog(catalog,story) {
  const routes=p4Entries([],story);
  if(!routes.length)return catalog;
  return new Map([...catalog,...routes.map(({scene,group,variant})=>[scene,{group,variants:[variant]}])]);
}
