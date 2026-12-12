/** Synthetic life circumstances established using real school transactions.
 * No substitute for the production artist/character data or enrollment checks. */
import assert from 'node:assert/strict';
import {academicAt} from '../test/support/senior-academic.js';
import {cause,commit,leave,school,n} from '../test/support/school-scenario.js';

export const TRANSFER_FROM='2026-09-07', FORMER_FROM='2026-12-14';
export function transferQualificationWorld(root,context){
 if(context==='former'){
  const on=academicAt(root,FORMER_FROM),id=n(on).classroom.studentIds[0];
  const q=cause(on,'19f-former-transfer-approved',[root.identity.playerId,id]);
  return commit(q.world,'19f-former-transfer-complete',[school(leave(id),q.id)]);
 }
 assert.equal(context,'transfer');
 const on=academicAt(root,'2026-08-31'),classId=n(on).classroom.id;
 const q=cause(on,'19f-new-transfer-approved',[root.identity.playerId]);
 const id='19f-approved-transfer';
 const scheduled=commit(q.world,'19f-transfer-schedule',[school({type:'school-transfer-plan',id,classId,personId:null,dueDate:TRANSFER_FROM,source:q.id},q.id)]);
 const past=academicAt(scheduled,TRANSFER_FROM);
 const next=commit(past,'19f-transfer-arrived',[school({type:'school-transfer-complete',id},q.id)]);
 const row=n(next).registry.transfers.find(t=>t.id===id);
 assert.equal(row.status,'completed');
 assert.equal(row.completedAt,TRANSFER_FROM);
 assert.ok(n(next).classroom.studentIds.includes(row.personId));
 return next;
}
