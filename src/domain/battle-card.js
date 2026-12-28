import { summarizePersonalBattles } from './personal-battle-statistics.js';
import { battleDateLabel } from './battle-statistics.js';

export function cardNumber(value) {
  if (value == null) return '—';
  const large = value >= 10000;
  return (large ? value / 10000 : value).toLocaleString('zh-TW', { maximumFractionDigits: 0 }) + (large ? '萬' : '');
}

export const seasonStart = '2026-12-16';
export const taipeiDay = value => battleDateLabel(value).slice(0, 10).replaceAll('/', '-');

// Raw CSV units, ordered by 80 / 90 / 100 points.
export const benchmarks = {
  素問: { heal: [7000e4,11050e4,13000e4], revive: [6,12,13] },
  九靈: { burnBone: [28,41,48], playerDamage: [4200e4,6035e4,7100e4] },
  碎夢: { totalKills: [14,22,25], playerDamage: [3500e4,4760e4,5600e4] },
  潮光: { buildingDamage: [1500e4,2465e4,2900e4], playerDamage: [2000e4,3740e4,4400e4], revive: [10,12,14] },
  鐵衣: { damageTaken: [13000e4,18700e4,22000e4], buildingDamage: [850e4,1190e4,1400e4], assist: [70,90,105] },
  龍吟: { buildingDamage: [3500e4,4675e4,5500e4], playerDamage: [4000e4,5525e4,6500e4] },
  滄瀾: { buildingDamage: [2200e4,3655e4,4300e4], playerDamage: [3000e4,4165e4,4900e4] },
  血河: { totalKills: [12,18,21], playerDamage: [5500e4,7990e4,9400e4] },
  神相: { totalKills: [11,18,21], playerDamage: [6500e4,7700e4,8300e4] },
  玄機: { totalKills: [14,21,24], playerDamage: [5300e4,7140e4,8400e4] },
  其他: { playerDamage: [6000e4,6750e4,7500e4], heal: [10400e4,11700e4,13000e4],
    buildingDamage: [4400e4,4950e4,5500e4], damageTaken: [16800e4,18900e4,21000e4] },
};
function routesFor(player) {
  const name = player.profession?.trim();
  const job = name === '神像' ? '神相' : name === '御鐵衣' ? '鐵衣' : name;
  return Object.hasOwn(benchmarks, job) ? benchmarks[job] : benchmarks.其他;
}
const sharedScale = {
  kill: 20, assist: 180, resource: 300, seriousInjury: 15,
  revive: 14, burnBone: 80, killSpring: 7,
};
export function meterRatio(entries, key) {
  const ratios = entries.filter(e => Number.isFinite(e.player[key])).map(({ player }) =>
    player[key] / (routesFor(player)[key]?.[2] ?? benchmarks.其他[key]?.[2] ?? sharedScale[key]));
  if (!ratios.length) return 0;
  return Math.min(1, ratios.reduce((a,b) => a + b, 0) / ratios.length / 1.25);
}
export function performanceScore(player) {
  return Math.max(0, ...Object.entries(routesFor(player)).map(([key, [bronze, silver, gold]]) => {
    const value = key === 'totalKills'
      ? (Number.isFinite(player.kill) ? player.kill + (player.killSpring ?? 0) : null)
      : player[key];
    if (!Number.isFinite(value)) return 0;
    if (value >= gold) return Math.floor(value * 100 / gold);
    if (value >= silver) return 90 + Math.floor((value - silver) * 10 / (gold - silver));
    if (value >= bronze) return 80 + Math.floor((value - bronze) * 10 / (silver - bronze));
    return Math.floor(value * 80 / bronze);
  }));
}
export const videoBadges = ['開機就有戲','剪輯師來不及了','這波我有錄','幫戰紀錄片導演'].map((name, i) => {
  const count = [1, 3, 5, 10][i];
  return { name, count, grade: ['銅','銀','銀','金'][i], category: '影片徽章', rule: '單月分享 ' + count + ' 部不同影片' };
});
const milestones = [
  [80, '銅牌', ['路過順手救世界','指揮說這波可以','團隊專屬吉祥物','幫會固定班底','加班沒給錢']],
  [90, '銀牌', ['對面開始點名','對面請求暫停','今天我扛 KPI','我其實有點強','戰術板上都是我']],
  [100, '金牌', ['這波請剪精華','對面開會研究我','沒我你們怎麼辦','幫主親自遞茶','建議查一下這個人']],
];
const special = [
  ['我沒在摸魚', '累積出戰 10 局', a => a.length >= 10],
  ['我住在幫會', '累積出戰 30 局', a => a.length >= 30],
  ['打卡比上班勤', '累積 5 天拿到銅牌以上', a => days(a, 80) >= 5],
  ['比更新公告還準時', '累積 10 天拿到銅牌以上', a => days(a, 80) >= 10],
  ['強不是一天造成的', '累積 5 天拿到金牌', a => days(a, 100) >= 5],
];
const secrets = [
  ['這波可以再來一次', '連續 3 局達到 80 分', a => streak(a, 80, 3)],
  ['今天手感有鬼', '連續 5 局達到 80 分', a => streak(a, 80, 5)],
  ['買一場送一場', '同一天有 2 局達到 90 分', a => repeatedDays(a, 90) >= 1],
  ['再一局就睡', '有 3 天各有至少 2 局達到 90 分', a => repeatedDays(a, 90) >= 3],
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
  ...special.map(([name, rule, matches], i) => ({ name, grade: ['銅','銀','銅','銀','金'][i], category: '出勤紀錄', rule, matches })),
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

  return {
    battleCount, metrics: metrics.filter(m => m.total != null).map(m => {
      const values = entries.filter(e => Number.isFinite(e.player[m.key]));
      const lower = m.key === 'seriousInjury';
      const best = values.reduce((a,b) => {
        const diff = b.player[m.key] - a.player[m.key];
        if (diff) return (lower ? diff < 0 : diff > 0) ? b : a;
        const day = taipeiDay(b.playedAt).localeCompare(taipeiDay(a.playedAt));
        return (day || (b.roundNumber || 0) - (a.roundNumber || 0)) > 0 ? b : a;
      });
      const date = battleDateLabel(best.playedAt).slice(0,10);
      const round = best.roundNumber ? ' 第' + best.roundNumber + '局' : '';
      return { ...m, ratio: meterRatio(values, m.key), peak:best.player[m.key], lower,
        bestAt: (date === '—' ? '' : date) + round };
    }), titles,
    period: dates.length ? [...new Set([dates[0], dates.at(-1)])].join(' – ') : '',
  };
}
