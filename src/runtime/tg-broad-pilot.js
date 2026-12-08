import {freezeData} from '../calendar/civil.js';

// 19-B8 revision 2026-12-08: narrative class meeting, not a timetable dependency.
// §1, §3, §4 and archived Evidence are pinned in the B8 migration note; T20
// remains the sole source of the actual days and grade.
export const TG_BROAD_PILOT=freezeData({
 'T3-065':{sha256:'02acea9a4ca6b8be5128b330d17bab477366352f9b4a1604e5293e23a7b8a3b4',dayKinds:['school'],periods:['morning','afternoon'],
  roles:[{key:'student_a',kind:'student',mode:'onsite'}]},
 'T3-087':{sha256:'485a9725a1b39eb456ac186d2d3c34637832df68edc0fddf19212726a91e77a1',dayKinds:['school'],periods:['morning','afternoon'],
  roles:[{key:'student_a',kind:'student',mode:'onsite'}]},
 'G0237':{sha256:'39f2b85fd86991a58f0e16fea84b6d02c1703404d1ff271aa6005bb29622672b',dayKinds:['school'],periods:['morning','afternoon'],
  roles:[{key:'staff_a',kind:'npc',mode:'onsite'}]},
 'G0890':{sha256:'a60b20aae2d7d9d6ceb918a942af5a83582bf9c852676d6fbe38ed7332f92f32',dayKinds:['school'],periods:['morning','afternoon'],
  roles:[{key:'staff_a',kind:'npc',mode:'onsite'}]},
 'G0817':{sha256:'a76090a4fcbb5291587802a2124b90fba7d3a0e7d45d0e68102a4b8e423dad54',dayKinds:['school'],periods:['morning','afternoon'],dayRequirements:['week-before-regular-exam'],
  roles:[{key:'teacher_a',kind:'npc',mode:'onsite'}]},
 'G0812':{sha256:'e71d238fb71f779a8684c1bc1daf114e138fa1db59b4295cf08f3a74b3e659ef',dayKinds:['school'],periods:['morning','afternoon'],
  roles:[{key:'teacher_a',kind:'npc',mode:'onsite'}]},
 'G1092':{sha256:'ab4c6688211abbd9c3b8354022e3584705d53195017b53535f473b5f93387911',dayKinds:['school'],periods:['afternoon'],
  roles:[{key:'teacher_a',kind:'npc',mode:'onsite'}]}
});
