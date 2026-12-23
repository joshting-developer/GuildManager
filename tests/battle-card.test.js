import test from 'node:test';
import assert from 'node:assert/strict';
import { cardNumber, meterRatio, achievements, battleCard, benchmarks, earnedTitles, performanceScore, videoBadges } from '../src/domain/battle-card.js';
import { monthlyVideos, roundAwards } from '../server/mysql/card-collection.js';

const rounds = (player, n = 30) => Array.from({length:n}, (_, i) => ({
  player, recordId: String(i), roundNumber: i % 2 + 1, playedAt: '2026-12-' + (16 + Math.floor(i / 2)),
}));
const count = entries => earnedTitles(entries).filter(t => t.unlocked).length;

test('25 shared titles and separate video badges', () => {
  assert.equal(new Set(achievements.map(t => t.name)).size, 25);
  assert.equal(videoBadges.length, 4);
  assert.ok(achievements.every(t => ['銅','銀','金'].includes(t.grade)));
  assert.equal(count([]), 0);
});
for (const [profession, routes] of Object.entries(benchmarks)) {
  test(profession + ' can finish the full collection on any one route', () => {
    for (const [key, target] of Object.entries(routes)) {
      const player = { profession, [key]: target };
      assert.equal(performanceScore(player), 100);
      assert.ok(performanceScore({ ...player, [key]: target - 1 }) < 100);
      assert.equal(count(rounds(player)), 25);
      assert.equal(count(rounds(player, 1)), 1);
      assert.equal(roundAwards([player])[0].score, 100);
    }
  });
}
test('missing fields and unrelated routes never add up', () => {
  assert.equal(performanceScore({profession:'素問', revive:null, killSpring:30}), 0);
  assert.equal(performanceScore({profession:'碎夢', revive:20}), 0);
  assert.equal(performanceScore({profession:'龍吟', playerDamage:35000000, buildingDamage:35000000}), 50);
  assert.equal(performanceScore({profession:'御鐵衣', damageTaken:220000000}), 100);
});
test('Taipei cutoff, duplicate sides, streak reset and private rules', () => {
  const entries = rounds({profession:'素問', revive:13}, 4);
  assert.equal(count([{...entries[0], playedAt:'2026-12-15T15:59:59Z'}]), 0);
  assert.equal(count([{...entries[0], playedAt:'2026-12-15T16:00:00Z'}]), 1);
  assert.equal(count(Array(30).fill(entries[0])), 1);
  const secret = list => list.find(t => t.name === '對面懷疑是重播');
  assert.equal(secret(earnedTitles(entries.reverse())).unlocked, true);
  entries[1].player = {};
  assert.equal(secret(earnedTitles(entries)).unlocked, false);
  assert.equal(secret(battleCard(entries, []).titles).rule, '取得方式保密');
  assert.equal(secret(battleCard(entries, ['對面懷疑是重播']).titles).rule, '連續 3 局達到 100 分');
  assert.equal(battleCard(entries, []).metrics.find(m => m.key === 'revive').peak, 13);
});
test('count two links, ignore duplicates and separate Taipei months', () => {
  const row = {created_at:'2026-12-15T16:00:00Z', first_url:'a', second_url:'b'};
  const m = monthlyVideos([row, row, {...row, created_at:'2026-12-15T15:59:59Z', first_url:'old'},
    {...row, created_at:'2026-12-31T16:00:00Z', second_url:''}]);
  assert.deepEqual([...m].map(([month, links]) => [month, links.size]), [['2026-12',2],['2027-01',1]]);
});

test('meters measure magnitude, skip missing values and require 125% for full bars', () => {
  const rows = rounds({ profession:'素問', heal:130000000 }, 1);
  assert.equal(meterRatio(rows, 'heal'), 0.8);
  assert.equal(meterRatio([...rows, {player:{heal:null}}], 'heal'), 0.8);
  assert.equal(meterRatio([...rows, {player:{heal:0}}], 'heal'), 0.4);
  assert.equal(meterRatio(rounds({profession:'素問',heal:162500000},1), 'heal'), 1);
  assert.ok(meterRatio(rounds({assist:1}), 'assist') < 0.01);
  assert.equal(cardNumber(12345678), '1,235萬');
  assert.equal(cardNumber(9999), '9,999');
});
