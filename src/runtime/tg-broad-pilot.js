import {freezeData} from '../calendar/civil.js';

// 19-B8 revision 2026-12-08: narrative class meeting, not a timetable dependency.
// §1, §3, §4 and archived Evidence are pinned in the B8 migration note; T20
// remains the sole source of the actual days and grade.
export const TG_BROAD_PILOT=freezeData({
 'T3-065':{sha256:'02acea9a4ca6b8be5128b330d17bab477366352f9b4a1604e5293e23a7b8a3b4',dayKinds:['school'],periods:['morning','afternoon'],
  roles:[{key:'student_a',kind:'student',mode:'onsite'}]},
 'T3-087':{sha256:'485a9725a1b39eb456ac186d2d3c34637832df68edc0fddf19212726a91e77a1',dayKinds:['school'],periods:['morning','afternoon'],
  roles:[{key:'student_a',kind:'student',mode:'onsite'}]},
 'G0237':{sha256:'ed1e54d29e92abdabc8e6dc2ae9553d28fd22a54961edd367b7357b335242b72',dayKinds:['school'],periods:['morning','afternoon'],
  roles:[{key:'staff_a',kind:'npc',mode:'onsite'}]},
 'G0890':{sha256:'0fd8741d7aa3120b2de9dd09fa235e20bb4329775c2031cd3c2e2b44309399f8',dayKinds:['school'],periods:['morning','afternoon'],
  roles:[{key:'staff_a',kind:'npc',mode:'onsite'}]},
 'G0817':{sha256:'0906816f4f3c55aea2d16dbba28a5ab2a802df3841394fb62675c16714da2b96',dayKinds:['school'],periods:['morning','afternoon'],dayRequirements:['week-before-regular-exam'],
  roles:[{key:'teacher_a',kind:'npc',mode:'onsite'}]},
 'G0812':{sha256:'855f38ea38478a9262a2eed6899f272429562547738d3f528e86f740dcd09ff0',dayKinds:['school'],periods:['morning','afternoon'],
  roles:[{key:'teacher_a',kind:'npc',mode:'onsite'}]},
 'G1092':{sha256:'fa6d3fad9d7c14a439f0db05f317542b92ab46bfb9a17303ea0f91c85d7c235b',dayKinds:['school'],periods:['afternoon'],
  roles:[{key:'teacher_a',kind:'npc',mode:'onsite'}]}
});
