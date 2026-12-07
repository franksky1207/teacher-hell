/** Loopback-only P3 QA inventory. Never import into the public runtime or Pages planner.
 * The background art review site predates the later approval commit: require both hashes.
 */
export const P3_ART_APPROVAL_COMMIT = '375c5b9b1dd72a43aca30da5b5acfd56d166e54e';
export const P3_ART_PAGES_COMMIT = '10dc055687040d23871f75a388d7a851f8ebf371';
const rows =
[
  ["P3-N01","leisure-outdoor-barbecue","戶外烤肉場所","day",["P3-001","P3-044","P3-080"],"91dfc9e618e14624638c7dde778f5dffcd6b3012","13d5dc52aa0362838751fafc7834125381c1d92ddaf098048571141894598ccf","5fadaa8493ece94979c5ff20a54d59fe8188eabb7b8d38802c58985b63e968c6"],
  ["P3-N02","leisure-outdoor-barbecue","戶外烤肉場所","night",["P3-001","P3-044","P3-080"],"6a83a0d93f30a26e4051a257aaeb98d33c6f4cc5","76518a5f2749a0bb0951c71e6ea6c458fad1b3d452bdb3e4d92b10c47a53e12f","bbfeeee2dec62bd19d006960a4bc2fb65001a014c277a622e49dfe36978ec42f"],
  ["P3-N03","leisure-riverside-path","河濱步道","day",["P3-019","P3-028","P3-062","P3-075"],"c478f0fff04fc46c70e8fc5b90371e00a4108929","c96bfcea730499e9a21ab9485af57429e42f9c46838535e3b945bff74faada92","b11011338d1520d3032d617608c3a0106bf06f65ca94ab574a6675597b30b2e4"],
  ["P3-N04","leisure-riverside-path","河濱步道","night",["P3-006","P3-057"],"c79f981d58a6d7dbaeae5bbce50d05ba6ced8546","6f8c5b801fcf2d95bc9ed1d04a564ff8f042109283ee3e612e37c6315f831d68","8167211b85e6770c04302891daffca340d907dbb7fbd6a855537ea509cbdf278"],
  ["P3-N05","leisure-park-path","公園步道","night",["P3-005"],"07ea34d5476561065e8ad8a812202666091da80e","4f6f013d049b32f45f9526b5d3f2aaaf8329a96b4f28721dabcf1f64144604df","f0f4179ea13ea6782e9a7b185328f7175e453f960634e23fe0f63d89dd7e6922"],
  ["P3-N06","leisure-taiwanese-temple","臺灣傳統廟宇","day",["P3-041","P3-043","P3-070","P3-071"],"02d4d11955f066f3db689e517e19eb6a07891a89","540a094d79bd4682b564aea5dcf542d3f601830ea45942bfcacbe95483c6d469","16611f7b5edb3ea78caac11cd6808158a92fdbcc07360b590035cd08a814b39f"],
  ["P3-N07","leisure-public-event-plaza","公共活動廣場","day",["P3-020","P3-040","P3-061","P3-072"],"452f19e56ed119074139e2b7517cf9bbfe3a6d54","180c3f15b1c6b4a75f9ad58187d6afc82f06cf78004ef8df124e30eaffd2d3b0","4affae05b0f683ad9628014815e96eeeefc966ec381cccbc5466361e08e7c5c4"],
];
export const P3_ISOLATED_BACKGROUNDS = Object.freeze(rows.map(([code,scene,sceneLabel,variant,ids,assetCommit,desktop,mobile]) =>
  Object.freeze({group:'leisure',groupLabel:'休閒與娛樂',scene,sceneLabel,variant,filename:scene+'-'+variant+'.webp',
    code,storyIds:Object.freeze(ids),assetCommit,isolatedArtProof:Object.freeze({desktop,mobile})})));
const domestic = new Set(['leisure-hot-spring','leisure-coast','leisure-park-path','leisure-forest-trail','travel-ferry-terminal']);
const seasonal = new Set(['leisure-coast','leisure-park-path','leisure-forest-trail']);
const p2Suitable=(row,story)=>domestic.has(row.scene)&&(row.scene!=='travel-ferry-terminal'||['P3-060','P3-074'].includes(story?.id)||!story);
export function p3IsolatedEntries(story, p2Candidates) {
  if(story.category !== 'P3') return [];
  return [
    ...P3_ISOLATED_BACKGROUNDS.filter(row=>row.storyIds.includes(story.id)),
    ...p2Candidates.filter(row=>p2Suitable(row,story)).map(row=>{
      const {p2Proof,...rest}=row;
      return {...rest,isolatedArtProof:p2Proof};
    })
  ];
}
/** The fixed NEW YEAR and SPRING FESTIVAL dates are in January or February (winter).
 * Mid-Autumn (Sep/Oct), Teacher's Day (Sep) and Dragon Boat (May/Jun)
 * are all outside that interval; no live game date is advanced by the QA harness.
 */
export function p3IsolatedSeasonalVariant(story, scene, light) {
  return story.category==='P3' && light==='day' && seasonal.has(scene) &&
    (story.classification?.groupId==='spring-festival' || story.classification?.topicId==='new-year') ? 'winter' : null;
}
export function p3IsolatedGroups(source, p2Candidates) {
  const groups=source.map(group=>({...group,scenes:group.scenes.map(scene=>({...scene,variants:[...scene.variants]}))}));
  for(const row of [...P3_ISOLATED_BACKGROUNDS,...p2Candidates.filter(candidate=>p2Suitable(candidate))]){
    const pool=groups.find(group=>group.id===row.group);
    if(!pool)throw new RangeError('P3 isolated QA missing pinned main catalog group '+row.group);
    let scene=pool.scenes.find(entry=>entry.id===row.scene);
    if(!scene){scene={id:row.scene,label:row.sceneLabel,variants:[]};pool.scenes.push(scene);}
    if(!scene.variants.includes(row.variant))scene.variants.push(row.variant);
  }
  return groups;
}
