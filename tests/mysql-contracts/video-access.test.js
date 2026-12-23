import test from 'node:test';
import assert from 'node:assert/strict';
import { withApp } from '../helpers/mysql-app.js';
import { repositoryDatabase } from '../helpers/mysql-repository.js';
import { createEventVideoClient } from '../../src/api/event-videos.js';
import { videoTableCsv } from '../../src/domain/video-table-csv.js';

test('video reads redact private fields for visitors and members, ignoring query escalation, while management retains reads and writes', async () => withApp(async app => {
  const admin = await app.admin();
  await app.repository.createManager(admin.session.user.id, { username: 'manager', password: 'manager-password' });
  const manager = await app.login({ username: 'manager', password: 'manager-password' });
  await app.repository.setMemberToken(admin.session.user.id, { password: '001234', revision: 0 });
  const member = await app.login({ password: '001234' }, { path: '/auth/member-login' });
  const event = await app.repository.createEvent({ title: '公開影片名單', type: 'scrimmage', dates: ['2026-01-01'], requestId: 'access' });
  const saved = await app.repository.submitEventVideo(event.id, { name: '測試玩家', professionId: 1, firstUrl: 'https://example.test/private', secondUrl: '', note: 'private-note', groupName: '進攻一', requestId: 'access-video' });
  await repositoryDatabase(app.repository).query("INSERT INTO event_videos(id,event_id,round_number,name,url,created_at,group_name) VALUES ('legacy',?,1,'舊玩家','https://example.test/legacy','2026-01-01','防守團')", [event.id]);
  for (const actor of [app, member]) {
    const client = createEventVideoClient({ fetchImpl: path => actor.request(path.replace('/api', '')) });
    assert.equal((await client.getChoices()).events.length, 1);
    for (const result of [(await client.getBrowser(event.id)).selected, await client.getVideos(event.id, { includePrivate: 'true', canManage: 'true', limit: 1 })]) {
      assert.equal(result.canManage, false);
      assert.equal(result.total, 2);
      for (const row of result.videos) {
        assert.deepEqual(Object.keys(row).sort(), ['id', 'eventId', 'name', 'professionId', 'professionName', 'professionColorcode', 'groupName', 'createdAt'].sort());
      }
      assert.ok(!JSON.stringify(result).includes('private'));
      const csv = videoTableCsv(result.videos, false);
      assert.ok(!csv.includes('連結') && !csv.includes('備註') && !csv.includes('private'));
    }
    const filtered = await client.getVideos(event.id, { search: '測試', group: '進攻一' });
    assert.equal(filtered.total, 1);
    assert.equal(filtered.videos[0].name, '測試玩家');
    for (const [suffix, method] of [['profession', 'PATCH'], ['event', 'PATCH'], ['', 'DELETE']]) {
      const response = await actor.request(`/events/${event.id}/videos/${saved.video.id}${suffix ? '/' + suffix : ''}`, method, {});
      assert.equal(response.status, actor === app ? 401 : 403);
    }
  }
  for (const actor of [admin, manager]) {
    const data = await (await actor.request(`/videos/browser?eventId=${event.id}`)).json();
    assert.equal(data.selected.canManage, true);
    assert.equal(data.selected.videos.find(row => row.id === saved.video.id).note, 'private-note');
    const changed = await actor.request(`/events/${event.id}/videos/${saved.video.id}/profession`, 'PATCH', { professionId: 2, revision: saved.video.revision + (actor === admin ? 0 : 1), requestId: `edit-${actor.session.user.role}` });
    assert.equal(changed.status, 200);
  }
}));

test('video first, battle later: card collection follows the selected UID and surviving records', async () => withApp(async app => {
  const { BATTLE_COLUMNS } = await import('../../src/domain/battle-records.js');
  const admin = await app.admin();
  await app.repository.setMemberToken(admin.session.user.id, { password: '001234', revision: 0 });
  const member = await app.login({ password: '001234' }, { path: '/auth/member-login' });
  for (const [uid, name] of [['001','長風'], ['002','青霄']])
    await app.repository.addMember({ uid, name, primaryProfessionId: 8, isInGuild: true });
  const event = await app.repository.createEvent({ title: '名片測試', type: 'scrimmage', dates: ['2026-12-23'], requestId: 'event-card' });
  const path = '/members/001/battle-records?collection=true';
  const titles = async () => (await (await member.request(path)).json()).collection;
  assert.equal((await app.request(path)).status, 401);
  assert.deepEqual(await titles(), []);
  const video = { name: '長風', memberUid:'001', professionId:8, firstUrl:'https://example.test/one', secondUrl:'', note:'', groupName:'進攻一', requestId:'card-film' };
  const endpoint = '/events/' + event.id + '/videos';
  assert.equal((await app.request(endpoint, 'POST', {...video, memberUid:'002', requestId:'wrong-id'})).status,409);
  for (let i=0;i<2;i++) assert.equal((await app.request(endpoint, 'POST', video)).status,201);
  assert.equal((await app.repository.listEventVideos(event.id)).total,1);
  assert.deepEqual(await titles(), ['開機就有戲']);
  const header = BATTLE_COLUMNS.map(([key])=>key).join(',');
  const ids = [];
  for (let i=0;i<3;i++) {
    const csvText = [header, '長風,血河,0,60,3,97000000,10,0,200,2,1,0', header, '對手,鐵衣,1,2,3,30,0,0,100,1,0,0'].join('\n');
    const input = {requestId:'card-round-'+i,records:[{filename:'card.csv',csvText,type:'scrimmage',datetime:'2026-12-2'+(i+1),redTeam:'梨花',blueTeam:'對手',winner:'red'}]};
    const save = await admin.request('/battle-records','POST',input);
    const data = await save.json();
    assert.equal(save.status,201,JSON.stringify(data.error));
    ids.push(data.records[0]);
    const unlocked = await titles();
    assert.ok(unlocked.includes('開機就有戲') && unlocked.includes('路過順手救世界'));
    assert.equal(unlocked.includes('這波可以再來一次'),i===2);
  }
  assert.deepEqual((await (await member.request(path.replace('001','002'))).json()).collection,[]);
  assert.equal((await admin.request('/battle-records/'+ids[1].id,'DELETE',{ revision:ids[1].revision })).status,200);
  assert.ok(!(await titles()).includes('這波可以再來一次'));
  assert.ok((await titles()).includes('開機就有戲'));
}));
