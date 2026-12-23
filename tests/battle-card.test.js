import test from 'node:test';
import assert from 'node:assert/strict';
import { achievements, battleCard } from '../src/domain/battle-card.js';

const pair = date => [1,2].map(n => ({
  recordId: date + n, playedAt: date, type: 'scrimmage', player: { kill: 15, revive: 10 },
}));
const unlocked = rows => battleCard(rows).titles.filter(t => t.unlocked).map(t => t.name);
test('independent roles and missing fields', () => {
  const titles = unlocked(pair('2026-12-16'));
  assert.ok(titles.includes('尾刀外送員') && titles.includes('閻王退件'));
  for (const name of ['血條租來的', '骨灰級玩家']) assert.ok(!titles.includes(name));
});
test('weekly title counts distinct rounds on consecutive Wednesday and Thursday', () => {
  const wed = pair('2026-12-16'), thu = pair('2026-12-17');
  const full = rows => unlocked(rows).includes('約戰週全勤');
  assert.ok(full([...wed,...thu]));
  assert.ok(!full([...wed,thu[0],thu[0]]));
  assert.ok(!full([...wed,...pair('2026-12-24')]));
  assert.ok(!full([...wed,...thu.map(e => ({...e,type:'guild_war'}))]));
});
test('guide keeps hidden conditions private, peak ignores missing values', () => {
  assert.ok(achievements.filter(a=>a.category==='隱藏').every(a=>a.rule==='取得方式保密'));
  const rows = pair('2026-12-16');
  rows[0].player.kill = 24;
  assert.equal(battleCard(rows).metrics.find(m=>m.key==='kill').peak,24);
});

test('tower damage and burn bone independently unlock the same shared award', () => {
  for (const player of [{buildingDamage: 30000000}, {burnBone: 30}, {heal: 100000000}, {damageTaken: 150000000}]) {
    const titles = unlocked([{...pair('2026-12-16')[0],player}]);
    assert.ok(titles.includes('今天我扛 KPI'));
    assert.equal(titles.includes('骨灰級玩家'), !!player.burnBone);
  }
});
test('playful awards require matching role and injuries in a single record', () => {
  const rows = pair('2026-12-16');
  rows[0].player = { buildingDamage: 15000000, seriousInjury: 8 };
  rows[1].player = { seriousInjury: 14 };
  assert.ok(!unlocked(rows).includes('拆塔拆到死'));
  rows[0].player.seriousInjury = 9;
  assert.ok(unlocked(rows).includes('拆塔拆到死'));
  assert.ok(!unlocked(rows).includes('順便燒到自己'));
  assert.ok(!unlocked(rows).includes('奈何橋月票'));
  rows[1].mostInjuries = true;
  assert.ok(unlocked(rows).includes('奈何橋月票'));
});

test('an explicit server collection takes precedence over recent results while awards are paused', () => {
  const rows = pair('2026-12-16');
  assert.ok(unlocked(rows).length > 0);
  assert.equal(battleCard(rows, []).titles.some(t => t.unlocked), false);
  const stored = ['閻王退件'];
  assert.deepEqual(battleCard(rows, stored).titles.filter(t => t.unlocked).map(t => t.name), stored);
});

test('25 collectible titles; new solo and hidden awards need actual stats', () => {
  assert.equal(new Set(achievements.map(a=>a.name)).size,25);
  const rows = pair('2026-12-16');
  rows[0].player = { assist: 60 };
  assert.ok(!unlocked(rows).includes('做功德的'));
  rows[0].player.kill = 0;
  assert.ok(unlocked(rows).includes('做功德的'));
  rows[1].player = { assist: 86, kill: 10, seriousInjury: 4 };
  assert.ok(unlocked(rows).includes('此人鍊金術有問題'));
});

test('streak requires three consecutive distinct rounds regardless of page order', () => {
  const [a,b] = pair('2026-12-16'), [c] = pair('2026-12-17');
  const streak = rows => unlocked(rows).includes('主管有在看嗎');
  assert.ok(streak([c,b,a]));
  assert.ok(!streak([a,a,b]));
  assert.ok(!streak([a,{...b,player:{}},c]));
});

const earned = (name, ...players) => unlocked(players.map((player, i) => ({
  player, recordId: String(i+1), playedAt: '2026-12-16', type: 'guild_war',
}))).includes(name);

test('all single-metric routes are inclusive and independent, including both output routes', () => {
  for (const t of achievements.filter(t => t.routes)) {
    assert.equal(earned(t.name, {}), false, t.name);
    for (const [key, threshold] of Object.entries(t.routes)) {
      assert.equal(earned(t.name, { [key]: threshold-1 }), false, t.name + key);
      assert.equal(earned(t.name, { [key]: threshold }), true, t.name + key);
      assert.equal(earned(t.name, { [key]: threshold+1 }), true, t.name + key);
    }
  }
});

test('combined title thresholds cannot be pooled across rounds or inferred from nulls', () => {
  for (const [name, key, target, other, limit] of [
    ['拆塔拆到死','buildingDamage',15000000,'seriousInjury',9],
    ['救不了自己','heal',50000000,'seriousInjury',8],
    ['盾牌過保固','damageTaken',100000000,'seriousInjury',10],
    ['順便燒到自己','burnBone',10,'seriousInjury',10],
    ['傷害打滿人頭零','playerDamage',15000000,'kill',0],
    ['做功德的','assist',60,'kill',0],
    ['孟婆查無此人','assist',10,'seriousInjury',0],
  ]) {
    assert.ok(earned(name, { [key]:target, [other]:limit }), name);
    assert.ok(!earned(name, { [key]:target-1, [other]:limit }), name);
    assert.ok(!earned(name, { [key]:target, [other]:limit ? limit-1 : 1 }), name);
    assert.ok(!earned(name, { [key]:target, [other]:null }, { [other]:limit }), name);
  }
});

test('hidden titles distinguish dates, distinct rounds, missing metrics and exact values', () => {
  const one = pair('2026-12-16')[0];
  assert.ok(!unlocked([one,one]).includes('再一局就睡'));
  assert.ok(unlocked(pair('2026-12-16')).includes('再一局就睡'));
  assert.ok(!unlocked(pair('2026-12-16')).includes('打卡比上班勤'));
  assert.ok(unlocked([one,pair('2026-12-17')[0]]).includes('打卡比上班勤'));
  for (const [name,yes,no] of [['天選錦鯉',27,26],['數字強迫症',111,100]]) {
    assert.ok(earned(name,{assist:yes}));
    assert.ok(!earned(name,{assist:no}));
  }
  for (const kill of [null,undefined,1]) {
    assert.ok(!earned('此人鍊金術有問題',{kill,assist:95,seriousInjury:5}));
  }
  assert.ok(earned('此人鍊金術有問題',{kill:0,assist:95,seriousInjury:5}));
});

test('injury leaders are side-specific, tied leaders qualify, zero injuries do not', async () => {
  const { roundAwards } = await import('../server/mysql/card-collection.js');
  const proofs = roundAwards([3,3,2,9,0].map((seriousInjury,i) => ({
    seriousInjury, side:i<3?'red':i===3?'blue':'empty',
  })));
  assert.deepEqual(proofs.map(p=>p.leader),[true,true,false,true,false]);
});
