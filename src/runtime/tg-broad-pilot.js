import {freezeData} from '../calendar/civil.js';

// 19-B8 revision 2026-12-08: narrative class meeting, not a timetable dependency.
// §1, §3, §4 and archived Evidence are pinned in the B8 migration note; T20
// remains the sole source of the actual days and grade.
export const TG_BROAD_PILOT=freezeData({
 'T3-065':{sha256:'02acea9a4ca6b8be5128b330d17bab477366352f9b4a1604e5293e23a7b8a3b4',dayKinds:['school'],periods:['morning','afternoon'],
  roles:[{key:'student_a',kind:'student',mode:'onsite'}]},
 'T3-087':{sha256:'485a9725a1b39eb456ac186d2d3c34637832df68edc0fddf19212726a91e77a1',dayKinds:['school'],periods:['morning','afternoon'],
  roles:[{key:'student_a',kind:'student',mode:'onsite'}]}
});
