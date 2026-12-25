import test from 'node:test';
import assert from 'node:assert/strict';
import { cardNumber, meterRatio, achievements, battleCard, benchmarks, earnedTitles, performanceScore, videoBadges } from '../src/domain/battle-card.js';
import { monthlyVideos, roundAwards } from '../server/mysql/card-collection.js';

const rounds = (player, n = 30) => Array.from({length:n}, (_, i) => ({
  player, recordId: String(i), roundNumber: i % 2 + 1, playedAt: new Date(Date.UTC(2026, 11, 16 + Math.floor(i / 2))).toISOString(),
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
    for (const [route, limits] of Object.entries(routes)) {
      const key = route === 'totalKills' ? 'kill' : route;
      const target = limits[2];
      limits.forEach((n,i) => {
        assert.equal(performanceScore({profession,[key]:n}), 80+i*10);
        assert.ok(performanceScore({profession,[key]:n-1}) < 80+i*10);
      });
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
  assert.equal(performanceScore({profession:'龍吟', playerDamage:35000000, buildingDamage:35000000}), 80);
  assert.equal(performanceScore({profession:'神像', kill:16, killSpring:5}), 100);
  assert.equal(performanceScore({profession:'神相', killSpring:21}), 0);
  assert.equal(performanceScore({profession:'潮光', revive:14}), 100);
  assert.equal(performanceScore({profession:'潮光', killSpring:14}), 0);
  assert.equal(performanceScore({profession:'潮光', revive:12, buildingDamage:1500e4}), 90);
  assert.equal(performanceScore({profession:'神像', playerDamage:8300e4}), 100);
  assert.equal(performanceScore({profession:'御鐵衣', assist:90}), 90);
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

test('best round uses the selected rows, latest tie and minimum injuries including zero', () => {
  const first = { recordId:'1', playedAt:'2026-12-23', roundNumber:1, player:{kill:9,seriousInjury:0,heal:null} };
  const second = { recordId:'2', playedAt:'2026-12-23', roundNumber:2, player:{kill:9,seriousInjury:6,heal:10} };
  const metrics = battleCard([second, first], []).metrics;
  const injuries = metrics.find(m => m.key === 'seriousInjury');
  assert.equal(injuries.peak, 0);
  assert.equal(injuries.bestAt, '2026/12/23 第1局');
  assert.equal(injuries.total, 6);
  assert.equal(metrics.find(m => m.key === 'kill').bestAt, '2026/12/23 第2局');
  assert.equal(metrics.find(m => m.key === 'heal').peak, 10);
  assert.equal(battleCard([second], []).metrics.find(m => m.key === 'seriousInjury').peak, 6);
});

test('attendance counts two rounds per date but only one medal day', () => {
  const titles = n => earnedTitles(rounds({profession:'素問',revive:13}, n))
    .filter(t => t.category === '出勤紀錄' && t.unlocked).map(t => t.name);
  assert.deepEqual(titles(8), []);
  assert.deepEqual(titles(9), ['打卡比上班勤','強不是一天造成的']);
  assert.deepEqual(titles(10), ['我沒在摸魚','打卡比上班勤','強不是一天造成的']);
  assert.equal(titles(20).length, 4);
  assert.equal(titles(30).length, 5);
  assert.deepEqual(roundAwards([{profession:'素問',revive:13}]), [{version:4,score:100}]);
});

test('gold contributes once per tier even when multiple routes qualify', () => {
  const medals = (n,revive,heal) => earnedTitles(rounds({profession:'素問',revive,heal},n))
    .filter(t => t.unlocked && ['銅牌','銀牌','金牌'].includes(t.category)).map(t=>t.category);
  assert.deepEqual(medals(1,13,13000e4), ['銅牌']);
  assert.deepEqual(medals(3,12,0), ['銅牌','銅牌','銀牌']);
  assert.deepEqual(medals(5,13,13000e4), ['銅牌','銅牌','銅牌','銀牌','銀牌','金牌']);
});
