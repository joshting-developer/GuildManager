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
