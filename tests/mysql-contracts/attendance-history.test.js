import { submitFromCurrentForm } from '../helpers/participation-input.js';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createTestRepository,repositoryDatabase} from '../helpers/mysql-repository.js';
const access={assertAccess:async()=>({id:'manager-test'})};
async function setup(){
 const repo=await createTestRepository();await repo.addMember({uid:'001',name:'成員甲',primaryProfessionId:1,isInGuild:true,isInClub:true});
 const events=[];for(const [i,date] of ['2026-11-01','2026-11-02','2026-11-03','2026-12-01'].entries())events.push(await repo.createEvent({title:'測試場'+i,type:'scrimmage',dates:[date],requestId:'e'+i}));
 return {repo,events};
}
test('care counts only effective leaves in the event month, excludes cancelled events and retains idempotent results',async()=>{
 const {repo,events}=await setup();try{
  const settings=(await repo.getLeaveSettings()).settings;assert.equal(settings.threshold,3);
  await repo.saveLeaveSettings({...settings,threshold:2,message:'記得休息'},access);
  const leave=async(i,key)=>submitFromCurrentForm(repo, events[i].id,{name:'成員甲',memberUid:'001',status:'leave',note:'測試原因',revision:(await repo.getEventParticipation(events[i].id)).revision,requestId:key});
  assert.equal((await leave(0,'leave-a')).care,undefined);
  const input={name:'成員甲',memberUid:'001',status:'leave',note:'測試原因',revision:(await repo.getEventParticipation(events[1].id)).revision,requestId:'leave-b'};
  const result=await submitFromCurrentForm(repo, events[1].id,input);assert.equal(result.care.message,'記得休息');assert.deepEqual(await submitFromCurrentForm(repo, events[1].id,input),result);
  assert.equal((await leave(3,'dec-leave')).care,undefined);
  await repo.saveMemberResponse(events[0].id,{uid:'001',status:'none',note:'',revision:1});assert.equal(await repo.getLeaveCare(events[1].id,'001'),null);
  await repo.deleteEvent(events[1].id,events[1].revision);assert.equal(await repo.getLeaveCare(events[0].id,'001'),null);
 }finally{await repo.close();}
});
test('attendance stores actual presence separately, scopes history in SQL and protects revisions, retries and actors',async()=>{
 const {repo,events}=await setup();try{
  await repo.saveMemberResponse(events[0].id,{uid:'001',status:'leave',note:'請假原因',revision:0});
  const input={eventId:events[0].id,date:'2026-11-01',uid:'001',status:'present',note:'有到場',revision:0,requestId:'attendance-a'};
  const result=await repo.saveAttendance(input,access);assert.deepEqual(await repo.saveAttendance(input,access),result);
  await assert.rejects(()=>repo.saveAttendance({...input,requestId:'stale'},access),e=>e.code==='STALE_ATTENDANCE');
  await assert.rejects(()=>repo.saveAttendance(input,{assertAccess:async()=>({id:'other'})}),e=>e.code==='REQUEST_CONFLICT');
  await assert.rejects(()=>repo.saveAttendance({...input,date:'2026-11-04',requestId:'wrong-date'},access),e=>e.code==='ATTENDANCE_UNAVAILABLE');
  const page=await repo.getAttendanceHistory({month:'2026-11',uid:'001'});assert.equal(page.total,1);assert.equal(page.rows[0].attendance,'present');assert.equal(page.rows[0].response,'leave');assert.equal(page.rows[0].leaveNote,'請假原因');
  assert.equal((await repo.getAttendanceHistory({month:'2026-12'})).rows.length,0);
  assert.equal((await repo.getAttendanceHistory({month:'2026-11',eventId:events[2].id})).rows.length,0);
  await assert.rejects(()=>repo.getAttendanceHistory({month:'2026-13'}));
  const attempts=await Promise.allSettled(['a','b'].map(key=>repo.saveAttendance({...input,status:'absent',revision:1,requestId:'parallel-'+key},access)));assert.equal(attempts.filter(x=>x.status==='fulfilled').length,1);
 }finally{await repo.close();}
});
test('settings refuse stale overwrites and attendance survives UID correction then respects permanent deletion',async()=>{
 const {repo,events}=await setup();try{
  const settings=(await repo.getLeaveSettings()).settings;await repo.saveLeaveSettings({...settings,threshold:4},access);
  await assert.rejects(()=>repo.saveLeaveSettings({...settings,threshold:5},access),e=>e.code==='STALE_SETTINGS');
  await assert.rejects(()=>repo.saveLeaveSettings({...settings,threshold:101},access));
  await repo.saveAttendance({eventId:events[0].id,date:'2026-11-01',uid:'001',status:'absent',note:'',revision:0,requestId:'record'},access);
  await repo.maintainMember('001',{newUid:'002',name:'成員甲',primaryProfessionId:1,secondaryProfessionId:null,isInGuild:true,isInClub:true,revision:1,requestId:'move-uid'});
  assert.equal((await repo.getAttendanceHistory({month:'2026-11',uid:'002'})).rows[0].uid,'002');
  await repo.deleteMemberPermanently('002',{revision:2,requestId:'delete-uid',confirmUid:'002'});
  const db=repositoryDatabase(repo);assert.equal(Number((await db.query('SELECT COUNT(*) AS count FROM attendance_records'))[0].count),0);
 }finally{await repo.close();}
});

test('monthly history is bounded and stable across pages, member filters and unrelated months',async()=>{
 const {repo,events}=await setup();try{
  const db=repositoryDatabase(repo);
  for(let i=0;i<32;i++){
   const uid='scope-'+String(i).padStart(2,'0');
   await db.query(`INSERT INTO members (uid,name,primary_profession_id,primary_profession,joined_at,updated_at) VALUES (?,?,1,'素問','','')`,[uid,'測試'+i]);
   await db.query(`INSERT INTO event_member_responses (event_id,member_uid,status,note,revision,updated_at) VALUES (?,?,'leave','',1,'')`,[events[0].id,uid]);
   await db.query(`INSERT INTO event_member_responses (event_id,member_uid,status,note,revision,updated_at) VALUES (?,?,'leave','',1,'')`,[events[3].id,uid]);
  }
  const first=await repo.getAttendanceHistory({month:'2026-11'}),second=await repo.getAttendanceHistory({month:'2026-11',page:2});
  assert.equal(first.total,32);assert.equal(first.rows.length,25);assert.equal(second.rows.length,7);assert.equal(new Set([...first.rows,...second.rows].map(row=>row.uid)).size,32);assert.equal(first.summary.leave,32);
  const person=await repo.getAttendanceHistory({month:'2026-11',uid:'scope-01'});assert.equal(person.rows.length,1);assert.equal(person.rows[0].monthlyLeaveCount,1);
  assert.equal((await repo.getAttendanceHistory({month:'2026-11',eventId:events[1].id})).total,0);
 }finally{await repo.close();}
});

test('leave calendar deduplicates people per day and drawer history crosses months without exposing other people',async()=>{
 const {repo,events}=await setup();try{
  const db=repositoryDatabase(repo);await db.query('UPDATE event_dates SET date=? WHERE event_id=?',['2026-11-01',events[1].id]);
  for(const i of [0,1,3])await repo.saveMemberResponse(events[i].id,{uid:'001',status:'leave',note:'請假原因'+i,revision:0});
  const calendar=await repo.getLeaveCalendar('2026-11');assert.equal(calendar.days.length,1);assert.equal(calendar.days[0].count,1);assert.deepEqual(calendar.days[0].names,['成員甲']);
  const day=await repo.getAttendanceHistory({month:'2026-11',date:'2026-11-01',response:'leave'});assert.equal(day.total,2);assert.equal(day.rows.length,2);
  assert.equal((await repo.getAttendanceHistory({month:'2026-11',date:'2026-11-02',response:'leave'})).total,0);
  const history=await repo.getMemberLeaveHistory('001');assert.equal(history.total,3);assert.equal(history.rows[0].date,'2026-12-01');assert.equal(history.rows[0].note,'請假原因3');
  await assert.rejects(()=>repo.getMemberLeaveHistory('missing'),e=>e.code==='MEMBER_NOT_FOUND');
  await assert.rejects(()=>repo.getAttendanceHistory({month:'2026-11',date:'2026-12-01',response:'leave'}));
 }finally{await repo.close();}
});

test('member summary groups before pagination, uses latest matching leave and excludes unrelated responses and cancelled events',async()=>{
 const {repo,events}=await setup();try{
  const db=repositoryDatabase(repo);
  for(let i=0;i<27;i++){
   const uid='group-'+String(i).padStart(2,'0');
   await repo.addMember({uid,name:'同名成員',primaryProfessionId:1,isInGuild:true,isInClub:true});
   for(const event of events)await repo.saveMemberResponse(event.id,{uid,status:'leave',note:event.id,revision:0});
  }
  await repo.saveMemberResponse(events[0].id,{uid:'001',status:'registered',note:'只有報名',revision:0});
  await repo.saveAttendance({eventId:events[0].id,date:'2026-11-01',uid:'001',status:'present',note:'只有出勤',revision:0,requestId:'summary-only-attendance'},access);
  await repo.saveAttendance({eventId:events[2].id,date:'2026-11-03',uid:'group-00',status:'absent',note:'最新出勤備註',revision:0,requestId:'summary-latest'},access);
  const query={month:'2026-11',groupBy:'member'};
  const first=await repo.getAttendanceHistory(query),second=await repo.getAttendanceHistory({...query,page:2});
  assert.equal(first.total,27);assert.equal(first.summary.leave,81);assert.equal(first.rows.length,25);assert.equal(second.rows.length,2);
  assert.equal(new Set([...first.rows,...second.rows].map(row=>row.uid)).size,27);
  const row=first.rows[0];assert.equal(row.uid,'group-00');assert.equal(row.leaveCount,3);assert.equal(row.monthlyLeaveCount,3);assert.equal(row.date,'2026-11-03');assert.equal(row.leaveNote,events[2].id);assert.equal(row.note,'最新出勤備註');assert.equal(row.attendance,'absent');
  const filtered=await repo.getAttendanceHistory({...query,eventId:events[0].id,uid:'group-00'});
  assert.equal(filtered.total,1);assert.equal(filtered.rows[0].leaveCount,1);assert.equal(filtered.rows[0].monthlyLeaveCount,3);assert.equal(filtered.rows[0].date,'2026-11-01');
  await repo.cancelEventLeave(events[2].id,{source:'member',id:'group-00',revision:1,requestId:'cancel-latest-summary'});
  const afterCancel=await repo.getAttendanceHistory({...query,uid:'group-00'});
  assert.equal(afterCancel.rows[0].monthlyLeaveCount,2);assert.equal(afterCancel.rows[0].leaveCount,2);assert.equal(afterCancel.summary.leave,2);
  assert.equal(afterCancel.rows[0].eventId,events[1].id);assert.equal(afterCancel.rows[0].date,'2026-11-02');
  assert.equal((await repo.getAttendanceHistory({...query,uid:'group-00',eventId:events[2].id})).total,0);
  await repo.deleteEvent(events[2].id,events[2].revision);
  assert.equal((await repo.getAttendanceHistory({...query,uid:'group-00'})).rows[0].leaveCount,2);
  assert.equal((await repo.getAttendanceHistory({...query,month:'2026-10'})).total,0);
  await assert.rejects(()=>repo.getAttendanceHistory({...query,groupBy:'other'}));
 }finally{await repo.close();}
});

test('management can cancel past leaves using drawer revision, retry safely and reject stale cancellation',async()=>{
 const {repo,events}=await setup();try{
  await repo.saveMemberResponse(events[0].id,{uid:'001',status:'leave',note:'歷史請假',revision:0});
  const db=repositoryDatabase(repo);await db.query('UPDATE event_dates SET date=? WHERE event_id=?',['2025-11-01',events[0].id]);
  const history=await repo.getMemberLeaveHistory('001');assert.equal(history.rows[0].revision,1);
  const input={source:'member',id:'001',revision:history.rows[0].revision,requestId:'past-cancel'};
  await repo.saveMemberResponse(events[0].id,{uid:'001',status:'none',note:'歷史請假',revision:1});
  await assert.rejects(()=>repo.cancelEventLeave(events[0].id,input),e=>e.code==='PARTICIPATION_CHANGED');
  // Restore a synthetic historical leave to exercise the real cancellation path after the date restriction.
  await db.query("UPDATE event_member_responses SET status='leave',revision=3 WHERE event_id=? AND member_uid='001'",[events[0].id]);
  const current={...input,revision:3,requestId:'past-current'};
  const result=await repo.cancelEventLeave(events[0].id,current);assert.equal(result.cancelled,true);assert.deepEqual(await repo.cancelEventLeave(events[0].id,current),result);
  assert.equal((await repo.getMemberLeaveHistory('001')).total,0);
  assert.equal((await repo.getAttendanceHistory({month:'2025-11',groupBy:'member'})).total,0);
 }finally{await repo.close();}
});

test('day leave groups paginate people before events and keep same-name UIDs separate', async () => {
 const {repo,events}=await setup();
 try {
  const db=repositoryDatabase(repo);
  await db.query('UPDATE event_dates SET date=? WHERE event_id=?',['2026-11-01',events[1].id]);
  for(let i=0;i<27;i++) {
   const uid='day-'+String(i).padStart(2,'0');
   await repo.addMember({uid,name:'同名成員',primaryProfessionId:1,isInGuild:true,isInClub:true});
   for(const index of [0,1,3]) await repo.saveMemberResponse(events[index].id,{uid,status:'leave',note:'原因'+index,revision:0});
  }
  const query={month:'2026-11',date:'2026-11-01',response:'leave',groupBy:'person'};
  const first=await repo.getAttendanceHistory(query),second=await repo.getAttendanceHistory({...query,page:2});
  assert.equal(first.total,27);assert.equal(first.leaveCount,54);
  assert.equal(first.rows.length,50);assert.equal(second.rows.length,4);
  const firstUids=new Set(first.rows.map(row=>row.uid));
  assert.equal(firstUids.size,25);assert.equal(new Set(second.rows.map(row=>row.uid)).size,2);
  for(const row of second.rows) assert.ok(!firstUids.has(row.uid));
  for(const uid of firstUids) assert.deepEqual(new Set(first.rows.filter(row=>row.uid===uid).map(row=>row.leaveNote)),new Set(['原因0','原因1']));
  assert.ok(first.rows.every(row=>row.date==='2026-11-01' && row.eventId!==events[3].id));
  const filtered=await repo.getAttendanceHistory({...query,uid:'day-00',eventId:events[0].id});
  assert.equal(filtered.total,1);assert.equal(filtered.rows.length,1);
  await repo.cancelEventLeave(events[0].id,{source:'member',id:'day-00',revision:1,requestId:'group-cancel-one'});
  const remaining=await repo.getAttendanceHistory({...query,uid:'day-00'});
  assert.equal(remaining.total,1);assert.equal(remaining.rows.length,1);assert.equal(remaining.rows[0].eventId,events[1].id);
  assert.equal((await repo.getAttendanceHistory({...query,page:3})).rows.length,0);
  await assert.rejects(()=>repo.getAttendanceHistory({...query,date:undefined}));
  await assert.rejects(()=>repo.getAttendanceHistory({...query,response:undefined}));
 } finally {await repo.close();}
});

test('personal leave history paginates whole dates while retaining per-event totals and cancellation revisions', async () => {
 const {repo,events}=await setup();
 try {
  for(let i=1;i<=26;i++) for(const type of ['guild_war','dragon_tiger']) {
   const event=await repo.createEvent({title:'',type,dates:['2026-10-'+String(i).padStart(2,'0')],requestId:'history-group-'+i+type});
   await repo.saveMemberResponse(event.id,{uid:'001',status:'leave',note:type,revision:0});
  }
  await repo.addMember({uid:'other',name:'其他成員',primaryProfessionId:1,isInGuild:true,isInClub:true});
  await repo.saveMemberResponse(events[0].id,{uid:'other',status:'leave',note:'不應讀取',revision:0});
  const first=await repo.getMemberLeaveHistory('001',{groupBy:'date'}),second=await repo.getMemberLeaveHistory('001',{groupBy:'date',page:2});
  assert.equal(first.total,52);assert.equal(first.groupTotal,26);assert.equal(first.rows.length,50);assert.equal(second.rows.length,2);
  assert.equal(new Set(first.rows.map(row=>row.date)).size,25);assert.deepEqual(second.rows.map(row=>row.date),['2026-10-01','2026-10-01']);
  assert.equal(first.rows[0].date,'2026-10-26');assert.ok(first.rows.every(row=>row.revision===1));
  assert.ok(first.rows.every(row=>row.note!=='不應讀取'));
  const row=first.rows[0];await repo.cancelEventLeave(row.eventId,{source:'member',id:'001',revision:row.revision,requestId:'group-date-cancel'});
  const remaining=await repo.getMemberLeaveHistory('001',{groupBy:'date'});
  assert.equal(remaining.total,51);assert.equal(remaining.groupTotal,26);assert.equal(remaining.rows.filter(r=>r.date===row.date).length,1);
  assert.equal((await repo.getMemberLeaveHistory('001',{groupBy:'date',page:3})).rows.length,0);
  await assert.rejects(()=>repo.getMemberLeaveHistory('001',{groupBy:'other'}));
 } finally {await repo.close();}
});
