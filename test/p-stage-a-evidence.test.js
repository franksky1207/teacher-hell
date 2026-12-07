import test from 'node:test';
import assert from 'node:assert/strict';
import { P_EVIDENCE_KIND, pTextSha256, projectPStoryEvidence, validatePStoryEvidence } from '../scripts/p-event-stage-a/evidence.mjs';

// Prose annotations below are deliberately authored independently of the cue lists.
// This file tests the evidence comparator with deterministic replay test doubles;
// the render/scene integration uses the actual P AVG projector separately.
const people = {
  clerk: {ref:'temporary:clerk', label:'店員', art:{kind:'silhouette', id:'silhouette-clerk'}},
  guest: {ref:'temporary:guest', label:'訪客', art:{kind:'silhouette', id:'silhouette-visitor'}},
  friend: {ref:'person:friend', label:'朋友', art:{kind:'silhouette', id:'silhouette-adult'}},
};
const story = {
  id:'test:p2:semantic', category:'P2', participants:people,
  pages:[
    {text:'走進店裡時，店員和訪客都停下手上的工作。', background:'outside-cafe', light:'day', enter:['clerk','guest']},
    {text:'店員先回後台，訪客仍坐在窗邊。手機亮起：「明天見。」', speaker:'friend', presentation:'chat', exit:['clerk']},
    {text:'隔天走進家裡，樓梯的腳步聲漸漸遠去。', background:'home-living-room', dayOffset:1, light:'night', exit:['guest']},
  ],
};
const reading = [
  {background:'outside-cafe',light:'day',dayOffset:0,present:['clerk','guest'],enter:['clerk','guest'],exit:[],
    silent:['clerk','guest'],remote:[],mentioned:[],crowds:[],reason:'店員與訪客停下工作，兩人雖未發言但明確在店裡。'},
  {background:'outside-cafe',light:'day',dayOffset:0,present:['guest'],enter:[],exit:['clerk'],
    silent:['guest'],remote:['friend'],mentioned:[],crowds:[],reason:'店員離開畫面，訪客仍在窗邊，朋友透過手機傳訊。'},
  {background:'home-living-room',light:'night',dayOffset:1,present:[],enter:[],exit:['guest'],
    silent:[],remote:[],mentioned:[],crowds:['未辨識腳步的路人'],reason:'轉到隔日晚間家中，沒有店內人物，只有未見的腳步聲。'},
];
const identities = {
  clerk:{ref:'temporary:clerk',art:{kind:'silhouette',id:'silhouette-clerk'},reason:'店內服務者，沒有既定姓名或立繪。'},
  guest:{ref:'temporary:guest',art:{kind:'silhouette',id:'silhouette-visitor'},reason:'窗邊訪客，沒有固定身份。'},
  friend:{ref:'person:friend',art:{kind:'silhouette',id:'silhouette-adult'},reason:'既有通訊對象，未進店。'},
};
function testProject(input, index) {
  let offset = 0, background = null, light = null, cast = [];
  for (const p of input.pages.slice(0, index + 1)) {
    offset = p.dayOffset ?? offset; background = p.background ?? background; light = p.light ?? light;
    for (const role of p.exit ?? []) {
      if (!cast.includes(role)) throw new Error('exit before entrance');
      cast = cast.filter(id => id !== role);
    }
    for (const role of p.enter ?? []) {
      if (cast.includes(role)) throw new Error('duplicate entrance');
      cast.push(role);
    }
  }
  const p = input.pages[index];
  return { dayOffset:offset, scene:{background,light,variant:light}, page:{text:p.text,speaker:p.speaker,presentation:p.presentation},
    sceneView:{cast:cast.map((role,j) => ({
      role, id:input.participants[role].ref, artId:input.participants[role].art.id, kind:input.participants[role].art.kind,
      position:cast.length === 1 ? 'center' : j === 0 ? 'left' : 'right', expression:'calm', pose:'neutral',
    }))} };
}
const copy = value => structuredClone(value);
function document(input, projectPage = testProject) {
  const storySha256 = pTextSha256(JSON.stringify(input));
  const pages = reading.map((row, i) => ({...row, page:i+1, textSha256:pTextSha256(input.pages[i].text),assessment:'confirmed'}));
  const evidence = {kind:P_EVIDENCE_KIND,version:1,mode:'synthetic-test',storyId:input.id,storySha256,
    reviews:[{reviewerId:'reader-one',method:'independent-prose-read',identities:copy(identities),pages:copy(pages)},
      {reviewerId:'reader-two',method:'independent-prose-read',identities:copy(identities),pages:copy(pages).map(row=>({...row,reason:'複核：'+row.reason}))}],
    actualPages: projectPStoryEvidence(input,projectPage), issues:[]};
  return {storySha256,evidence,projectPage,mode:'synthetic-test'};
}
function withCode(result, code) {
  assert.equal(result.status,'blocked');
  assert.ok(result.discrepancies.some(value=>value.code===code), JSON.stringify(result.discrepancies));
}

test('two reviewed prose passes match replay B; synthetic results never gain release eligibility', () => {
  const result = validatePStoryEvidence(story, document(story));
  assert.equal(result.status,'synthetic-verified');
  assert.equal(result.eligibleForReleaseRequest,false);
  assert.deepEqual(result.discrepancies,[]);
  assert.equal(result.actualPages[1].cast[0].role,'guest');
});
test('a project may not reuse evidence across official and synthetic modes', () => {
  assert.throws(()=>validatePStoryEvidence(story,{...document(story),mode:'production'}),/artifact kind, version or mode/);
});
test('a production review can reach semantic-ready, but the module never publishes', () => {
  const input = {...story,id:'P2-001'};
  const opts = document(input);
  opts.mode='production';
  opts.evidence.mode='production';
  const result = validatePStoryEvidence(input,opts);
  assert.equal(result.status,'semantic-verified');
  assert.equal(result.eligibleForReleaseRequest,true);
});
test('independent prose explicitly catches someone missing from the payload entirely', () => {
  const input = copy(story);
  delete input.participants.clerk;
  input.pages[0].enter = ['guest'];
  delete input.pages[1].exit;
  const result = validatePStoryEvidence(input, document(input));
  withCode(result, 'prose-role-unbound');
  withCode(result, 'missing-silent-actor');
});
test('missing enter is caught even when the role is bound but silent', () => {
  const input = copy(story);
  input.pages[0].enter = ['clerk'];
  delete input.pages[2].exit;
  const result = validatePStoryEvidence(input, document(input));
  withCode(result, 'missing-silent-actor');
  withCode(result, 'enter-mismatch');
});
test('departed role leaks, and P2 crossing later day/site must not retain an actor', () => {
  const input = copy(story);
  delete input.pages[1].exit;
  delete input.pages[2].exit;
  const result = validatePStoryEvidence(input, document(input));
  withCode(result, 'departed-actor-onstage');
  assert.ok(result.discrepancies.some(row=>row.page===3&&row.code==='unexpected-actor'));
});
test('a remote speaker improperly brought on stage is caught', () => {
  const input = copy(story);
  input.pages[1].enter = ['friend'];
  const result = validatePStoryEvidence(input, document(input));
  withCode(result, 'remote-actor-onstage');
});
test('duplicate entrance and exiting before entrance cannot create successful evidence', () => {
  let input = copy(story);
  input.pages[1].enter = ['guest'];
  assert.throws(()=>document(input), /duplicate entrance/);
  input = copy(story); input.pages[0].exit = ['guest'];
  assert.throws(()=>document(input), /exit before entrance/);
});
test('three actual NPCs break the evidence gate even in a permissive projection', () => {
  const input = copy(story); input.pages[0].enter.push('friend');
  withCode(validatePStoryEvidence(input,document(input)), 'invalid-cast');
});
test('wrong assets, actual version/scene warnings and false snapshots do not pass', () => {
  const bad = (input,i) => {
    const p = testProject(input,i);
    if (!i) {p.sceneView.cast[0].artId='wrong-asset';p.scene.warning='no variant';}
    return p;
  };
  const result = validatePStoryEvidence(story,{...document(story),projectPage:bad});
  withCode(result,'material-mapping');
  withCode(result,'actual-evidence-mismatch');
  withCode(result,'unresolved-scene');
});
test('persona and art can be invalid semantically even if player projection agrees with authored choice', () => {
  const input = copy(story);
  input.participants.clerk.art.id = 'substituted-asset';
  withCode(validatePStoryEvidence(input,document(input)), 'prose-material-mismatch');
});
test('both stale whole-story and misleading per-page digest evidence reject', () => {
  const opts = document(story);
  assert.throws(()=>validatePStoryEvidence(story,{...opts,storySha256:'f'.repeat(64)}),/stale story version/);
  opts.evidence.reviews[0].pages[1].textSha256='f'.repeat(64);
  assert.throws(()=>validatePStoryEvidence(story,opts),/page number or text digest differs/);
});
test('same reviewer, derived inventory and unaccounted pages are refused', () => {
  const opts = document(story); opts.evidence.reviews[1].reviewerId='READER-ONE';
  assert.throws(()=>validatePStoryEvidence(story,opts),/IDs must differ/);
  const auto = document(story); auto.evidence.reviews[1].method='reverse-from-enter';
  assert.throws(()=>validatePStoryEvidence(story,auto),/independently read prose/);
  const missing = document(story); missing.evidence.reviews[1].pages.pop();
  assert.throws(()=>validatePStoryEvidence(story,missing),/one review row per page/);
});
test('dissent, uncertainty or unresolved judgment cannot qualify; resolved entries must cite the user', () => {
  const opts = document(story);
  opts.evidence.reviews[1].pages[1].assessment='uncertain';
  opts.evidence.reviews[1].pages[1].remote=[];
  opts.evidence.issues.push({page:2,question:'這個人到底有沒有到場？',status:'open',decisionRef:null});
  const result=validatePStoryEvidence(story,opts);
  withCode(result,'uncertain-reading'); withCode(result,'unresolved'); withCode(result,'reviewer-disagreement');
  opts.evidence.issues[0].status='user-decided';
  assert.throws(()=>validatePStoryEvidence(story,opts),/must cite a user decision/);
});

test('actual P AVG replay handles V1 student silhouette, intact remote staging and P2 dusk/night proof', async () => {
  const {projectPPage} = await import('../web/p-story-avg.js');
  const input = copy(story);
  const formalArt = {
    clerk:{kind:'silhouette',id:'adult-female-01'},
    guest:{kind:'student',id:'student-001'},
    friend:{kind:'silhouette',id:'adult-male-01'},
  };
  for (const [role,art] of Object.entries(formalArt)) input.participants[role].art=art;
  input.pages[0].pose={clerk:'gesture'};
  input.pages[0].expression={guest:'sad'};
  const opts = document(input, projectPPage);
  for (const review of opts.evidence.reviews)
    for (const [role,art] of Object.entries(formalArt)) review.identities[role].art=art;
  const result = validatePStoryEvidence(input,opts);
  assert.equal(result.status,'synthetic-verified',JSON.stringify(result.discrepancies));
  assert.deepEqual(result.actualPages[0].cast.map(person=>[person.role,person.art.id,person.pose,person.expression]),[
    ['clerk','adult-female-01','gesture','calm'],['guest','student-001',null,'sad']
  ]);
  assert.deepEqual(result.actualPages[1].cast.map(person=>person.role),['guest']);
  assert.equal(result.actualPages[2].dayOffset,1);
  assert.equal(result.actualPages[2].variant,'night');
  assert.equal(result.actualPages[2].cast.length,0);
  input.participants.clerk.art.id='adult-missing-01';
  assert.throws(()=>projectPStoryEvidence(input,projectPPage),/人物素材/);
});
