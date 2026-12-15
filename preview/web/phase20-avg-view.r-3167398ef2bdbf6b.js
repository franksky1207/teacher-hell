import {PHASE20_AVG_TEXT} from '../src/runtime/phase20-avg-text.js';
import {pendingPhase20Avg,PHASE20_AVG_PAGES} from "../src/runtime/phase20-avg-state.r-3167398ef2bdbf6b.js";
import {createId} from "../src/contracts/foundation.r-3167398ef2bdbf6b.js";
import {seatNumbers} from '../src/runtime/seats.js';
import {studentArtForActor} from "./story-scene.r-3167398ef2bdbf6b.js";
import {storyCostume} from "./story-art-context.r-3167398ef2bdbf6b.js";
import {BACKGROUND_ENTRIES} from './background-scenes.js';

import {seatLabel} from './seat-label.js';
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

/** Shape consumed by the existing AVG renderer; the saved journal only
 * owns a source and page, not presentational text or duplicate actors. */
export function projectPhase20Avg(w){
 const active=pendingPhase20Avg(w);
 if(!active)return null;
 const {kind,page,source}=active;
 const n=w.numeric.evolution.world,r=n.registry;
 const arrival=r.enrollments.find(e=>e.from===source.at.date&&!r.cohorts[0].initialStudentIds.includes(e.personId)&&
   e.reason===w.extensions['teacher-hell/world'].history.find(h=>h.operationId===source.operationId&&h.type==='school'&&h.data.change.type==='school-enroll')?.data.basisFactId);
 const id=kind==='in'?arrival?.personId:kind==='out'?source.data.personId:null;
 if(kind!=='failure'&&!id)throw new RangeError('缺少合法轉學學生');
 const profile=id?r.profiles[id]:null,seat=id?seatNumbers(r,r.homeClassId).get(id):null;
 const {wear,cell}=storyCostume(w);
 return {id:active.id,...projectPhase20AvgScene(kind,page,{actor:id?{id,name:profile.displayName,artId:studentArtForActor(r,id),wear,cell}:null,seat,previousCount:n.classroom.studentIds.length-1})};
}

/** Read-only presentation shared by the live receipt and isolated studio cast. */
export function projectPhase20AvgScene(kind,page,{actor=null,seat=null,previousCount=null}={}){
 const {title,pages}=PHASE20_AVG_TEXT[kind];
 const showing=actor&&page>=3&&(kind==='in'||page<6);
 const cast=showing?[{...actor,kind:'student',position:'center',expression:'calm',speaking:false}]:[];
 const schoolRoom=kind==='failure'&&page>=5?'school-teachers-office':'school-classroom';
 const variant=kind==='out'&&page>=6||kind==='failure'&&page<5?'dusk':'day';
 const background=BACKGROUND_ENTRIES.find(e=>e.scene===schoolRoom&&e.variant===variant)??BACKGROUND_ENTRIES.find(e=>e.scene===schoolRoom&&e.variant==='day');
 const text=kind==='in'&&page===8&&Number.isInteger(previousCount)?pages[page].replace('四十個名字',`${previousCount} 個名字`):pages[page];
 return {title,firstIntroduction:kind==='in'&&page===3,
  personName:kind==='in'&&!showing?null:actor?.name??null,seat,background,
  view:{page:{presentation:'narration',text,speaker:null},pageIndex:page,pageCount:PHASE20_AVG_PAGES,canPrevious:page>0,
   canNext:page<PHASE20_AVG_PAGES-1,canFinish:page===PHASE20_AVG_PAGES-1,choices:[],
   sceneView:{label:background?.sceneLabel??'校園',speaker:'旁白',cast}}};
}
export function renderPhase20AvgHeading(view){
 return `<header><h2>${esc(view.title)}</h2>${view.personName?`<p>${view.firstIntroduction?'新同學介紹・':''}${esc(view.personName)}・${view.firstIntroduction?'新座號：':'座號：'}${seatLabel(view.seat)}</p>`:''}</header>`;
}
export function requestPhase20Avg(w,action){
 const active=pendingPhase20Avg(w);
 if(!active||!['previous','next','finish'].includes(action))throw new RangeError('目前沒有可操作的制度演出');
 const expectedRevision=w.extensions['teacher-hell/world'].revision;
 return {id:createId('operation',[w.identity.attemptId,'phase20-avg',active.id,String(expectedRevision),action]),
  attemptId:w.identity.attemptId,expectedRevision,actorId:w.identity.playerId,preconditions:[],calendarContext:{kind:'routine'},
  operations:[action==='finish'?{type:'phase20-avg-finish',sourceId:active.id}:{type:'phase20-avg-page',sourceId:active.id,direction:action}]};
}
