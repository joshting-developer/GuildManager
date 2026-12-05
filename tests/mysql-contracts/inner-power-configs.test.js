import test from 'node:test';
import assert from 'node:assert/strict';
import { withApp } from '../helpers/mysql-app.js';
import { defenseFormulaVersion } from '../../src/domain/inner-power-config.js';
import { attackFormulaVersion } from '../../src/domain/attack-inner-power-config.js';
import { reopenTestRepository, repositoryDatabase } from '../helpers/mysql-repository.js';

const config = requestId => ({ name: '防守配置', type: 'defense', formulaVersion: defenseFormulaVersion, values: Array(20).fill(0), traits: [], requestId });
const person = (uid, name = '測試成員') => ({ uid, name, primaryProfessionId: 3, secondaryProfessionId: null });
const access = { assertAccess: async () => {} };

test('inner power shares authenticated CRUD, denies visitors and CSRF, limits concurrent saves and preserves replays', async () => withApp(async app => {
  const admin = await app.admin();
  await app.repository.setMemberToken(admin.session.user.id, { password: '001234', revision: 0 });
  const member = await app.login({ password: '001234' }, { path: '/auth/member-login' });
  await app.repository.addMember(person('001'));
  await app.repository.addMember(person('002', '其他成員'));
  const path = '/inner-power/members/001/configs';
  assert.equal((await app.request(path)).status, 401);
  assert.equal((await app.request(path, 'POST', config('anonymous'))).status, 401);
  assert.equal((await app.request(path, 'POST', config('csrf'), { Cookie: member.headers.Cookie })).status, 403);
  const response = await member.request(path, 'POST', config('first'));
  assert.equal(response.status, 200);
  const saved = await response.json();
  assert.equal((await admin.request(path)).status, 200);
  const update = { ...config('update'), name: '更新', revision: saved.config.revision };
  assert.equal((await admin.request(`${path}/${saved.config.id}`, 'PATCH', update)).status, 200);
  assert.equal((await member.request(`${path}/${saved.config.id}`, 'PATCH', { ...update, requestId: 'stale' })).status, 409);
  assert.deepEqual(await (await member.request(path, 'POST', config('first'))).json(), saved);
  const results = await Promise.all([0, 1, 2, 3, 4].map(i => member.request(path, 'POST', config(`parallel-${i}`))));
  assert.equal(results.filter(r => r.status === 200).length, 3);
  assert.equal(results.filter(r => r.status === 409).length, 2);
  const list = await (await member.request(path)).json();
  assert.equal(list.configs.length, 4);
  assert.equal(new Set(list.configs.map(c => c.slot)).size, 4);
  assert.equal((await member.request('/inner-power/members/002/configs')).status, 200);
  assert.equal((await app.repository.listInnerPowerConfigs('002')).configs.length, 0);
  const deletion = { requestId: 'delete', revision: 2 };
  assert.equal((await member.request(`${path}/${saved.config.id}`, 'DELETE', deletion)).status, 200);
  assert.equal((await member.request(`${path}/${saved.config.id}`, 'DELETE', deletion)).status, 200);
  assert.equal((await member.request(path, 'POST', config('replacement'))).status, 200);
  const invalid = config('invalid'); invalid.values[14] = 2;
  assert.equal((await member.request(path, 'POST', invalid)).status, 422);
  const restored = reopenTestRepository(app.repository);
  assert.equal((await restored.listInnerPowerConfigs('001')).configs.length, 4);
  await assert.rejects(() => app.repository.saveInnerPowerConfig('002', null, config('revoked'), { assertAccess: async () => { throw new Error('revoked'); } }), /revoked/);
  assert.equal((await app.repository.listInnerPowerConfigs('002')).configs.length, 0);
}));

test('inner power follows member rename and UID correction, with bounded search and isolated member reads', async () => withApp(async app => {
  const repo = app.repository;
  await repo.addMember(person('0001', '原名'));
  const first = await repo.saveInnerPowerConfig('0001', null, config('saved'), access);
  const profile = person('0001', '新名'); delete profile.uid;
  await repo.updateMember('0001', { ...profile, revision: 1 });
  assert.equal((await repo.listInnerPowerConfigs('0001')).member.name, '新名');
  await repo.maintainMember('0001', { ...profile, newUid: '0002', revision: 2, requestId: 'rename-uid' });
  assert.equal((await repo.listInnerPowerConfigs('0002')).configs[0].id, first.config.id);
  const db = repositoryDatabase(repo);
  for (let i = 0; i < 55; i++) await repo.addMember(person(`extra${i}`, `搜尋${String(i).padStart(2, '0')}`));
  const page = await repo.searchInnerPowerMembers({ q: '搜尋' });
  assert.equal(page.members.length, 50); assert.equal(page.hasMore, true);
  assert.equal((await repo.searchInnerPowerMembers({ q: '搜尋', page: 2 })).members.length, 5);
  assert.equal((await repo.searchInnerPowerMembers({ q: '新名' })).members.length, 1);
  assert.equal((await repo.searchInnerPowerMembers({ q: '%' })).members.length, 0);
  assert.equal(Number((await db.query('SELECT COUNT(*) AS count FROM inner_power_configs'))[0].count), 1);
}));


test('explicit routine slots preserve position, replay and concurrent conflict protection', async () => withApp(async app => {
  const admin = await app.admin();
  await app.repository.addMember(person('slots'));
  const path = '/inner-power/members/slots/configs';
  for (const slot of [0, 5, 1.5, '2', null]) assert.equal((await admin.request(path, 'POST', { ...config(`invalid-${slot}`), slot })).status, 422);
  const input = { ...config('slot4'), slot: 4 };
  const saved = await (await admin.request(path, 'POST', input)).json();
  assert.equal(saved.config.slot, 4);
  assert.deepEqual(await (await admin.request(path, 'POST', input)).json(), saved);
  assert.equal((await admin.request(path, 'POST', { ...input, slot: 3 })).status, 409);
  const results = await Promise.all([1, 2].map(i => admin.request(path, 'POST', { ...config(`race-slot-${i}`), slot: 2 })));
  assert.deepEqual(results.map(r => r.status).sort(), [200, 409]);
  assert.equal((await admin.request(`${path}/${saved.config.id}`, 'PATCH', { ...config('move'), revision: saved.config.revision, slot: 1 })).status, 409);
  const list = await (await admin.request(path)).json();
  assert.deepEqual(list.configs.map(c => c.slot), [2, 4]);
}));


test('profession filtering happens before bounded member paging and includes secondary professions', async () => withApp(async app => {
  const admin = await app.admin();
  await app.repository.setMemberToken(admin.session.user.id, { password: '001234', revision: 0 });
  const member = await app.login({ password: '001234' }, { path: '/auth/member-login' });
  const other = (await app.repository.listProfessions()).professions.find(p => p.job_id !== 3).job_id;
  for (let i = 0; i < 60; i++) await app.repository.addMember({ ...person(`unrelated-${i}`, `000無關${i}`), primaryProfessionId: other });
  for (let i = 0; i < 55; i++) await app.repository.addMember(person(`matched-${i}`, `職業${String(i).padStart(2, '0')}`));
  await app.repository.addMember({ ...person('secondary', '副職業符合'), primaryProfessionId: other, secondaryProfessionId: 3 });
  const base = '/inner-power/members?professionId=3';
  const first = await (await member.request(base)).json();
  const second = await (await member.request(base + '&page=2')).json();
  assert.equal(first.members.length, 50); assert.equal(first.hasMore, true);
  assert.equal(second.members.length, 6); assert.equal(second.hasMore, false);
  const combined = [...first.members, ...second.members];
  assert.equal(new Set(combined.map(m => m.uid)).size, 56);
  assert.ok(combined.every(m => m.primaryProfessionId === 3 || m.secondaryProfessionId === 3));
  assert.equal(combined.find(m => m.uid === 'secondary').primaryProfessionId, other);
  const search = await (await member.request(base + '&q=matched-54')).json();
  assert.equal(search.members[0].uid, 'matched-54'); assert.equal(search.members.length, 1);
  for (const value of ['', '0', '-1', '3.5', 'NaN', 'true', '3 OR 1=1']) {
    assert.equal((await member.request('/inner-power/members?professionId=' + encodeURIComponent(value))).status, 422);
  }
}));

const attackConfig = requestId => ({ name: '進攻配置', type: 'attack', formulaVersion: attackFormulaVersion, output: Array(14).fill(0), tank: Array(12).fill(0), options: { className: '神像', classTrait: '劍骨凌', percentTrait: '一線牽' }, requestId });

test('attack routines use separate tables and routes, keep four slots apart from defense and follow UID correction', async () => withApp(async app => {
  const admin = await app.admin();
  await app.repository.setMemberToken(admin.session.user.id, { password: '001234', revision: 0 });
  const member = await app.login({ password: '001234' }, { path: '/auth/member-login' });
  await app.repository.addMember(person('split'));
  const defensePath = '/inner-power/members/split/configs';
  const attackPath = '/inner-power/attack/members/split/configs';
  assert.equal((await app.request(attackPath)).status, 401);
  assert.equal((await app.request(attackPath, 'POST', attackConfig('csrf'), { Cookie: member.headers.Cookie })).status, 403);
  for (let slot = 1; slot <= 4; slot++) {
    assert.equal((await member.request(defensePath, 'POST', { ...config(`defense-${slot}`), slot })).status, 200);
    assert.equal((await member.request(attackPath, 'POST', { ...attackConfig(`attack-${slot}`), slot })).status, 200);
  }
  assert.equal((await member.request(attackPath, 'POST', attackConfig('attack-5'))).status, 409);
  // 兩邊各自的請求紀錄, 相同 requestId 不會互相重播
  assert.equal((await member.request(attackPath, 'POST', { ...attackConfig('defense-1'), slot: 1 })).status, 409);
  assert.equal((await member.request(attackPath, 'POST', { ...config('wrong-type'), slot: 1 })).status, 422);
  assert.equal((await member.request(defensePath, 'POST', { ...attackConfig('wrong-route'), slot: 1 })).status, 422);
  for (const patch of [{ output: Array(13).fill(0) }, { tank: [...Array(11).fill(0), -1] }, { options: { className: '浮誇/主播', classTrait: '劍骨凌', percentTrait: '一線牽' } }, { options: { className: '神像', classTrait: '劍骨凌', percentTrait: '一線牽', extra: 1 } }])
    assert.equal((await admin.request('/inner-power/attack/members/split/configs', 'POST', { ...attackConfig(`invalid-${Object.keys(patch)[0]}-${JSON.stringify(patch).length}`), ...patch })).status, 422);
  const attack = await (await member.request(attackPath)).json();
  const defense = await (await member.request(defensePath)).json();
  assert.equal(attack.configs.length, 4); assert.equal(defense.configs.length, 4);
  assert.ok(attack.configs.every(c => c.type === 'attack' && c.output.length === 14));
  assert.ok(defense.configs.every(c => c.type === 'defense'));
  const first = attack.configs[0];
  const updated = await (await member.request(`${attackPath}/${first.id}`, 'PATCH', { ...attackConfig('attack-update'), name: '更新進攻', output: [826, ...Array(13).fill(0)], slot: 1, revision: first.revision })).json();
  assert.equal(updated.config.name, '更新進攻'); assert.equal(updated.config.output[0], 826);
  assert.equal((await member.request(`${defensePath}/${first.id}`, 'DELETE', { requestId: 'cross-delete', revision: updated.config.revision })).status, 404);
  assert.equal((await member.request(`${attackPath}/${first.id}`, 'DELETE', { requestId: 'attack-delete', revision: updated.config.revision })).status, 200);
  assert.equal((await member.request(defensePath)).status, 200);
  assert.equal((await app.repository.listInnerPowerConfigs('split')).configs.length, 4);
  assert.equal((await app.repository.listAttackInnerPowerConfigs('split')).configs.length, 3);
  const profile = person('split'); delete profile.uid;
  await app.repository.maintainMember('split', { ...profile, newUid: 'split2', revision: 1, requestId: 'split-uid' });
  assert.equal((await app.repository.listAttackInnerPowerConfigs('split2')).configs.length, 3);
  const db = repositoryDatabase(app.repository);
  assert.equal(Number((await db.query('SELECT COUNT(*) AS count FROM attack_inner_power_configs'))[0].count), 3);
  assert.equal(Number((await db.query('SELECT COUNT(*) AS count FROM inner_power_configs'))[0].count), 4);
}));
