import { summarizePersonalBattles } from './personal-battle-statistics.js';
import { battleDateLabel, BATTLE_METRICS } from './battle-statistics.js';

// Each route is independent. No profession or group assignment is required.
const rules = [
  ['拆遷辦主任', '拆塔', { buildingDamage: 30000000 }],
  ['閻王退件', '治療救援', { revive: 10 }],
  ['血條加水站', '治療救援', { heal: 100000000 }],
  ['血條租來的', '承傷', { damageTaken: 120000000 }],
  ['骨灰級玩家', '焚骨', { burnBone: 25 }],
  ['尾刀外送員', '輸出', { kill: 12, killSpring: 4 }],
  ['我沒在摸魚', '通用', { buildingDamage: 5000000, heal: 30000000, damageTaken: 75000000,
    burnBone: 10, playerDamage: 30000000, revive: 5, kill: 5, assist: 50 }],
  ['今天我扛 KPI', '通用', { buildingDamage: 25000000, heal: 90000000, damageTaken: 130000000,
    burnBone: 30, playerDamage: 65000000, revive: 11, kill: 14, assist: 105 }],
  ['加班沒給錢', '通用', { buildingDamage: 44000000, heal: 135000000, damageTaken: 180000000,
    burnBone: 45, playerDamage: 85000000, revive: 15, kill: 20, assist: 145 }],
];
export function cardNumber(value) {
  if (value == null) return '—';
  const large = value >= 10000;
  return (large ? value / 10000 : value).toLocaleString('zh-TW', { maximumFractionDigits: 2 }) + (large ? '萬' : '');
}

// Both conditions must occur in the same round. Never infer a player's duty from a zero.
const playful = [
  ['拆塔拆到死', '拆塔', 'buildingDamage', 15000000, 9],
  ['救不了自己', '治療救援', 'heal', 50000000, 8],
  ['盾牌過保固', '承傷', 'damageTaken', 100000000, 10],
  ['順便燒到自己', '焚骨', 'burnBone', 10, 10],
  ['傷害打滿人頭零', '輸出', 'playerDamage', 15000000, null],
];
const hidden = ['打卡比上班勤', '約戰週全勤', '再一局就睡', '天選錦鯉', '數字強迫症'];
export const videoTitle = '幫會御用攝影師';
export const streakTitle = '主管有在看嗎';
export const achievements = [
  { name: '做功德的', category: '通用', key: 'assist', rule: '單局助攻 ≥ 60 且擊敗為 0',
    matches: p => p.assist >= 60 && p.kill === 0 },
  { name: streakTitle, category: '通用', rule: '個人連續 3 局達成「我沒在摸魚」的任一條件' },
  { name: '此人鍊金術有問題', category: '隱藏', rule: '取得方式保密',
    matches: p => [p.kill, p.assist, p.seriousInjury].every(Number.isFinite) &&
      p.kill + p.assist + p.seriousInjury === 100 },
  ...rules.map(([name, category, routes]) => ({
    name, category, routes,
    rule: '單局' + (Object.keys(routes).length > 1 ? '任一項達標即可　' : '') +
      Object.entries(routes).map(([key, threshold]) =>
        BATTLE_METRICS.find(([, id]) => id === key)[0] + ' ≥ ' + cardNumber(threshold)
      ).join('、'),
  })),
  ...playful.map(([name, category, key, target, injuries]) => ({
    name, category, key, playful: true,
    rule: '單局' + BATTLE_METRICS.find(([, id]) => id === key)[0] + ' ≥ ' + cardNumber(target) +
      (injuries === null ? ' 且擊敗為 0' : ' 且重傷 ≥ ' + injuries),
    matches: p => Number.isFinite(p[key]) && p[key] >= target &&
      (injuries === null ? p.kill === 0 : Number.isFinite(p.seriousInjury) && p.seriousInjury >= injuries),
  })),
  { name: '孟婆查無此人', category: '通用', key: 'seriousInjury', rule: '單局零重傷且助攻 ≥ 10',
    matches: p => p.seriousInjury === 0 && p.assist >= 10 },
  { name: '奈何橋月票', playful: true, category: '通用', key: 'seriousInjury', rule: '單局我方重傷次數最多且大於 0，並列也算' },
  { name: videoTitle, category: '通用', rule: '上傳影片時從名冊選取成員，成功分享 1 支影片' },
  ...hidden.map(name => ({ name, category: '隱藏', rule: '取得方式保密' })),
];

export function attendanceTitles(entries) {
  const days = new Map();
  const found = new Set();
  for (const e of entries) {
    const n = e.player?.assist;
    if (n % 10 === 7) found.add('天選錦鯉');
    if (n >= 11 && n % 100 % 11 === 0 && n % 100 !== 0) found.add('數字強迫症');
    if (e.type !== 'scrimmage') continue;
    const date = battleDateLabel(e.playedAt).slice(0,10).replaceAll('/', '-');
    const day = Date.parse(date + 'T00:00:00Z') / 86400000;
    if (!Number.isInteger(day)) continue;
    if (!days.has(day)) days.set(day, new Set());
    days.get(day).add(e.recordId);
  }
  if (days.size >= 2) found.add('打卡比上班勤');
  for (const [day, ids] of days) {
    if (ids.size < 2) continue;
    found.add('再一局就睡');
    if (new Date(day * 86400000).getUTCDay() === 3 && days.get(day + 1)?.size >= 2)
      found.add('約戰週全勤');
  }
  return found;
}

// A player can appear on both sides of one internal battle. Count each record once.
export function hasStreak(rounds) {
  if (rounds.length < 3) return false;
  const unique = new Map();
  for (const r of rounds) {
    if (r.recordId && (!unique.has(r.recordId) || r.qualified)) unique.set(r.recordId, r);
  }
  let run = 0;
  return [...unique.values()].sort((a,b) => String(a.playedAt).localeCompare(String(b.playedAt))
    || (a.roundNumber || 0) - (b.roundNumber || 0) || String(a.recordId).localeCompare(String(b.recordId)))
    .some(r => (run = r.qualified ? run + 1 : 0) >= 3);
}
const thresholds = Object.entries(rules.find(([name]) => name === '我沒在摸魚')[2]);
export const qualifies = player => thresholds.some(([key,n]) => Number.isFinite(player[key]) && player[key] >= n);

export function earnedTitles(entries) {
  const found = attendanceTitles(entries);
  return achievements.map(title => {
    if (title.name === videoTitle) return { ...title, unlocked: false };
    if (title.name === streakTitle) return { ...title, unlocked: entries.length >= 3 &&
      hasStreak(entries.map(e => ({ ...e, qualified: qualifies(e.player) }))) };
    if (!title.matches && title.category === '隱藏') return { ...title, unlocked: found.has(title.name) };
    if (title.matches) return { ...title, unlocked: entries.some(e => title.matches(e.player)) };
    if (title.key === 'seriousInjury') return { ...title, unlocked: entries.some(e => e.mostInjuries === true) };
    const key = Object.keys(title.routes).find(k =>
      entries.some(e => Number.isFinite(e.player[k]) && e.player[k] >= title.routes[k]));
    return { ...title, key, unlocked: !!key };
  });
}

export function battleCard(entries, collection) {
  const { metrics, battleCount } = summarizePersonalBattles(entries);
  const dates = entries.map(e => battleDateLabel(e.playedAt).slice(0,10)).sort();
  const titles = collection == null ? earnedTitles(entries) : achievements.map(t => ({
    ...t, unlocked: collection.includes(t.name),
    key: t.key || Object.keys(t.routes || {}).find(k => entries.some(e => e.player[k] >= t.routes[k])),
  }));
  const newest = dates.at(-1);
  return {
    battleCount, metrics: metrics.filter(m => m.total != null).map(m => {
      const values = entries.filter(e => Number.isFinite(e.player[m.key]));
      const peak = Math.max(...values.map(e => e.player[m.key]));
      const previous = Math.max(...values.filter(e => battleDateLabel(e.playedAt).slice(0,10) < newest).map(e => e.player[m.key]));
      return { ...m, recorded: new Set(values.filter(e => e.player[m.key] > 0).map(e => e.recordId)).size, peak, previous, improved: m.key !== 'seriousInjury' && Number.isFinite(previous) && peak > previous };
    }), titles,
    period: dates.length ? [...new Set([dates[0], dates.at(-1)])].join(' – ') : '',
  };
}
