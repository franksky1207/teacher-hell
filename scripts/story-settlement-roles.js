// Editorial role boundaries: the declaration supplies actor identity, while
// the result's slot key only locates that actor. Contextual actors may freely
// participate in four-code selection and causality, never in numeric writes.
export const STORY_PERSONAL_CODES = new Set(
  '1-1 1-2 1-3 1-4 2-1 2-2 2-3 2-4 3-1 3-2 3-3 3-4 4-1 4-2 4-3 4-4 6-1 6-2 6-3 6-4 7-1 7-2 7-3 7-4 8-3 8-4 11-1 11-2'.split(' '),
);
export const STORY_RELATIONSHIP_CODES = new Set(
  '5-1 5-2 5-3 5-4 8-1 8-2 9-1 9-2 10-1 10-2 10-3 10-4 11-3 11-4 12-1 12-2 12-3 12-4'.split(' '),
);

const players = /^(?:玩家導師|玩家教師|導師本人|教師本人[（(]玩家)/;
const homeroom = /本班|導師班/;
const notHomeroom = /非本班|外班|他班|別班|其他班|其他年級|非導師班|畢業生|已退學|非在籍|已離校/;
const guardians = /家長|照顧者|監護人/;
const students = /學生|同學|班長|幹部|股長|組長|自願編輯/;
const npcJobs = /教師|教職|職員|組長|組員|職務|科任|校護|同事|人員|護理|校安|教官|行政|主任|輔導|警衛|司機|教練|學務|老師|前導師|專家|社工|總務技工|工友|管理員|助教|教學資料承辦|校長|承辦/;
const explicitlyContext = /校外|無數值|臨時|私人角色|情境角色|訪客|路人|店員|校友|畢業生/;

export function storySettlementRole(description, qualification = '') {
  const desc = String(description ?? '').trim();
  const identity = desc.split(/[：:，,、。；;（(]/, 1)[0];
  if (players.test(desc)) return 'teacher';
  const eligibleHomeroom = homeroom.test(identity) && !notHomeroom.test(identity) && !explicitlyContext.test(identity);
  if (eligibleHomeroom && guardians.test(identity)) return 'guardian';
  const pupilIdentity = identity.replace('本班在籍組長', '本班在籍學生').replace('學生組長', '學生');
  if (eligibleHomeroom && students.test(identity) && !npcJobs.test(pupilIdentity)) return 'student';
  // Existing formal G1240 declaration spells out ongoing enrollment in its
  // qualification rather than in the identity label.
  if (identity === '代按確認的數位熟手學生' && /^現任在籍，實際轉檔上傳及越權代按/.test(qualification)) return 'student';
  if (guardians.test(identity)) return 'context_guardian';
  if (npcJobs.test(pupilIdentity) || /本校|校內|常駐/.test(identity)) return 'context_staff';
  if (students.test(identity)) return 'context_student';
  if (explicitlyContext.test(identity)) return 'context';
  return null;
}

export const isContextualStoryRole = role => typeof role === 'string' && role.startsWith('context');
export const storyRoleMayWriteDelta = role => ['teacher', 'student', 'guardian'].includes(role);
export function storyRoleCanUseCode(role, code) {
  const personal = STORY_PERSONAL_CODES.has(code);
  const relationship = STORY_RELATIONSHIP_CODES.has(code);
  const studentTeacher = code === '9-3' || code === '9-4';
  if (role === 'teacher') return personal || studentTeacher;
  if (role === 'guardian') return personal || relationship;
  if (role === 'student' || isContextualStoryRole(role)) return personal || relationship || studentTeacher;
  return false;
}
