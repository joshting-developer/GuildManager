import { summarizePersonalBattles } from './personal-battle-statistics.js';
import { battleDateLabel } from './battle-statistics.js';

export function cardNumber(value) {
  if (value == null) return '—';
  const large = value >= 10000;
  return (large ? value / 10000 : value).toLocaleString('zh-TW', { maximumFractionDigits: 0 }) + (large ? '萬' : '');
}

export const seasonStart = '2026-12-16';
export const taipeiDay = value => battleDateLabel(value).slice(0, 10).replaceAll('/', '-');

// Initial benchmarks from two scrimmages. Damage and healing in the CSV use raw units.
export const benchmarks = {
  素問: { heal: 130000000, revive: 13 },
  九靈: { burnBone: 80, playerDamage: 64000000 },
  碎夢: { playerDamage: 68000000, killSpring: 7 },
  潮光: { buildingDamage: 53000000, revive: 14, playerDamage: 41000000 },
  鐵衣: { damageTaken: 220000000, buildingDamage: 14000000 },
  龍吟: { buildingDamage: 70000000, playerDamage: 70000000 },
  滄瀾: { buildingDamage: 50000000, playerDamage: 55000000 },
  血河: { playerDamage: 97000000, killSpring: 7 },
  神相: { playerDamage: 115000000, killSpring: 7 },
  玄機: { playerDamage: 93000000, killSpring: 7 },
  天問: { playerDamage: 65000000, killSpring: 6 },
  破鐵衣: { playerDamage: 65000000, buildingDamage: 45000000 },
  其他: { playerDamage: 75000000, heal: 130000000, buildingDamage: 55000000, damageTaken: 210000000 },
};
function routesFor(player) {
  const name = player.profession?.trim();
  const job = name === '神像' ? '神相' : name === '御鐵衣' ? '鐵衣' : name;
  return Object.hasOwn(benchmarks, job) ? benchmarks[job] : benchmarks.其他;
}
const sharedScale = {
  ...benchmarks.其他, kill: 20, assist: 180, resource: 300, seriousInjury: 15,
  revive: 14, burnBone: 80, killSpring: 7,
};
export function meterRatio(entries, key) {
  const ratios = entries.filter(e => Number.isFinite(e.player[key])).map(({ player }) =>
    player[key] / (routesFor(player)[key] ?? sharedScale[key]));
  if (!ratios.length) return 0;
  return Math.min(1, ratios.reduce((a,b) => a + b, 0) / ratios.length / 1.25);
}
export function performanceScore(player) {
  const routes = routesFor(player);
  return Math.max(0, ...Object.entries(routes).map(([key, target]) =>
    Number.isFinite(player[key]) ? Math.floor(player[key] * 100 / target) : 0));
}
export const videoBadges = ['開機就有戲','剪輯師來不及了','幫會御用攝影師','江湖院線包場'].map((name, i) => {
  const count = [1, 3, 5, 10][i];
  return { name, count, grade: ['銅','銀','銀','金'][i], category: '影片徽章', rule: '單月分享 ' + count + ' 部不同影片' };
});
const milestones = [
  [80, '銅牌', ['路過順手救世界','指揮說這波可以','團隊專屬吉祥物','幫會固定班底','出勤自帶板凳']],
  [90, '銀牌', ['對面開始點名','對面請求暫停','語音突然安靜','戰報字體要加粗','戰術板上都是我']],
  [100, '金牌', ['這波請剪精華','對面開會研究我','全場最佳背景音','幫主親自遞茶','江湖禁止複製貼上']],
];
const special = [
  ['集合點有我座位', '出戰滿 10 局', a => a.length >= 10],
  ['幫會門禁刷臉通過', '出戰滿 30 局', a => a.length >= 30],
  ['江湖鬧鐘響了', '在 5 個不同日期達到 80 分', a => days(a, 80) >= 5],
  ['比更新公告還準時', '在 10 個不同日期達到 80 分', a => days(a, 80) >= 10],
  ['巔峰有我專屬車位', '在 5 個不同日期達到 100 分', a => days(a, 100) >= 5],
];
const secrets = [
  ['這波可以再來一次', '連續 3 局達到 80 分', a => streak(a, 80, 3)],
  ['手感申請續杯', '連續 5 局達到 80 分', a => streak(a, 80, 5)],
  ['買一場送一場', '同一天有 2 局達到 90 分', a => repeatedDays(a, 90) >= 1],
  ['梅開二度又二度', '有 3 天各有至少 2 局達到 90 分', a => repeatedDays(a, 90) >= 3],
  ['對面懷疑是重播', '連續 3 局達到 100 分', a => streak(a, 100, 3)],
];
function days(a, score) {
  return new Set(a.filter(r => r.score >= score).map(r => r.day)).size;
}
function repeatedDays(a, score) {
  const counts = new Map();
  for (const r of a) if (r.score >= score) counts.set(r.day, (counts.get(r.day) || 0) + 1);
  return [...counts.values()].filter(n => n >= 2).length;
}
function streak(a, score, target) {
  let n = 0;
  return a.some(r => (n = r.score >= score ? n + 1 : 0) >= target);
}
export const achievements = [
  ...milestones.flatMap(([score, category, names]) => names.map((name, i) => {
    const count = { 80: [1,3,5,10,20], 90: [3,5,10,15,25], 100: [5,10,15,20,30] }[score][i];
    return { name, category, grade: {80:'銅',90:'銀',100:'金'}[score], rule: '累計 ' + count + ' 局達到 ' + score + ' 分',
      matches: a => a.filter(r => r.score >= score).length >= count };
  })),
  ...special.map(([name, rule, matches], i) => ({ name, grade: ['銅','銀','銅','銀','金'][i], category: '征程', rule, matches })),
  ...secrets.map(([name, reveal, matches], i) => ({ name, grade: ['銅','銀','銅','銀','金'][i], category: '隱藏', rule: '取得方式保密', reveal, matches })),
];
export function earnedTitles(entries) {
  const unique = new Map();
  for (const e of entries) {
    const day = taipeiDay(e.playedAt);
    if (!e.recordId || !/^20\d{2}-/.test(day) || day < seasonStart) continue;
    const score = e.score ?? performanceScore(e.player);
    if (!unique.has(e.recordId) || score > unique.get(e.recordId).score)
      unique.set(e.recordId, { ...e, day, score });
  }
  const rounds = [...unique.values()].sort((a,b) => a.day.localeCompare(b.day)
    || a.playedAt.localeCompare(b.playedAt) || (a.roundNumber || 0) - (b.roundNumber || 0)
    || a.recordId.localeCompare(b.recordId));
  return achievements.map(t => {
    const unlocked = t.matches(rounds);
    return { ...t, unlocked, rule: unlocked && t.reveal ? t.reveal : t.rule };
  });
}

export function battleCard(entries, collection) {
  const { metrics, battleCount } = summarizePersonalBattles(entries);
  const dates = entries.map(e => battleDateLabel(e.playedAt).slice(0,10)).sort();
  const titles = collection == null ? earnedTitles(entries) : [...achievements, ...videoBadges].map(t => ({
    ...t, unlocked: collection.includes(t.name),
    rule: collection.includes(t.name) && t.reveal ? t.reveal : t.rule,
  }));
  const newest = dates.at(-1);
  return {
    battleCount, metrics: metrics.filter(m => m.total != null).map(m => {
      const values = entries.filter(e => Number.isFinite(e.player[m.key]));
      const peak = Math.max(...values.map(e => e.player[m.key]));
      const previous = Math.max(...values.filter(e => battleDateLabel(e.playedAt).slice(0,10) < newest).map(e => e.player[m.key]));
      return { ...m, ratio: meterRatio(values, m.key), peak, previous, improved: m.key !== 'seriousInjury' && Number.isFinite(previous) && peak > previous };
    }), titles,
    period: dates.length ? [...new Set([dates[0], dates.at(-1)])].join(' – ') : '',
  };
}
