import {freezeData} from '../calendar/civil.js';

// 19-B8 revision 2026-12-08: narrative class meeting, not a timetable dependency.
// §1, §3, §4 and archived Evidence are pinned in the B8 migration note; T20
// remains the sole source of the actual days and grade.
export const TG_BROAD_PILOT=freezeData({
 'T3-065':{sha256:'02acea9a4ca6b8be5128b330d17bab477366352f9b4a1604e5293e23a7b8a3b4',dayKinds:['school'],periods:['morning','afternoon'],
  roles:[{key:'student_a',kind:'student',mode:'onsite'}]},
 'T3-087':{sha256:'485a9725a1b39eb456ac186d2d3c34637832df68edc0fddf19212726a91e77a1',dayKinds:['school'],periods:['morning','afternoon'],
  roles:[{key:'student_a',kind:'student',mode:'onsite'}]},
 'G0237':{sha256:'63de179806aee777a14fa5dd9c59d91f6db276d6c7ca257c8176bbdfea0d07b9',dayKinds:['school'],periods:['morning','afternoon'],
  roles:[{key:'staff_a',kind:'npc',mode:'onsite'}]},
 'G0890':{sha256:'f7f784d49ce40d2b61ce350c38f329252cb99d935608ee31a52437f6552c0bd8',dayKinds:['school'],periods:['morning','afternoon'],
  roles:[{key:'staff_a',kind:'npc',mode:'onsite'}]},
 'G0817':{sha256:'20f00b01cee22b97dd9da5e8b0078c1293f1bd824c4e745544ee5e4f4e2c4a90',dayKinds:['school'],periods:['morning','afternoon'],dayRequirements:['week-before-regular-exam'],
  roles:[{key:'teacher_a',kind:'npc',mode:'onsite'}]},
 'G0812':{sha256:'da028237b6a117953f5f2d919fca99b20c92a00705f067c03a50918e7a429e08',dayKinds:['school'],periods:['morning','afternoon'],
  roles:[{key:'teacher_a',kind:'npc',mode:'onsite'}]},
 'G1092':{sha256:'b41f4d1eb28e989e56ee19908f2e75583eac91ed231afd7127936327dd5aa309',dayKinds:['school'],periods:['afternoon'],
  roles:[{key:'teacher_a',kind:'npc',mode:'onsite'}]}
});
