// 3.1.1 進攻團抗拆內功計算器 Sheet1 C5:C18 / C24:C35。
// 原表 1% 輸出 = 100 分；乘上 attackScale 對齊防守表刻度, 各項比例與排名不變。
export const attackScale = 4.5;
export const attackOutputFields = [
  '破防', '攻擊', '最大/小攻擊', '力量/氣海', '會心', '命中', '全元素攻', '流派元素攻',
  '身法', '根骨', '耐力', '普通內功靈韻', '昆吾/灼鋒靈韻', '日月/破霄靈韻',
];
export const attackTankFields = [
  '根骨', '耐力', '抗內/外會心', '內/外功防禦', '內/外功氣盾', '內/外功抵禦',
  '內/外功格擋', '氣血上限', '全元素抗', '防禦', '氣盾', '格擋',
];
export const attackClasses = ['神像', '玄機', '碎夢', '龍吟', '血河', '破鐵衣', '御鐵衣', '滄瀾', '潮光', '天問', '九靈'];
export const attackClassTraits = ['堅骨靈根', '雪魄', '無', '裂星', '劍骨凌'];
export const attackPercentTraits = ['向天歌', '一線牽'];
export const defaultAttackOptions = { className: '神像', classTrait: '劍骨凌', percentTrait: '一線牽' };
// 原表 Sheet4 的總分區間, 門檻同乘 attackScale；＞5000、＞3500 不含門檻本身。
const ranks = [[5000, '拆道萬古如長夜', true], [3500, '世間無我這般人', true], [3000, '手握日月摘星辰'], [2500, '拆之巔、傲世間'], [2000, '塔已有取死之道'], [1500, '可擔飲水機大任'], [0, '不如試用內功']];
export const attackRanks = ranks.map(([min, label, strict = false]) => ({ min: min * attackScale, label, strict }));
const baseHealth = 122454;

function parse(values, length) {
  return Array.from({ length }, (_, i) => {
    const raw = values?.[i];
    if (raw !== '' && raw != null && (typeof raw !== 'number' && typeof raw !== 'string')) return NaN;
    const value = Number(raw ?? 0);
    return Number.isFinite(value) && value >= 0 ? value : NaN;
  });
}

export function calculateAttack(output, tank, options = defaultAttackOptions) {
  const { className, classTrait, percentTrait } = { ...defaultAttackOptions, ...options };
  if (!attackClasses.includes(className) || !attackClassTraits.includes(classTrait) || !attackPercentTraits.includes(percentTrait)) return null;
  const o = parse(output, attackOutputFields.length);
  const t = parse(tank, attackTankFields.length);
  if (o.some(Number.isNaN) || t.some(Number.isNaN)) return null;
  // 原表 M9 丹焰凝冰、M10 劍心鎖定, 一線牽只會出現在 M8；一線牽另乘 1.05。
  const sky = percentTrait === '向天歌';
  const bonus = sky ? 1 : 1.05;
  const element = sky ? 1.04 : 1;
  const bone = classTrait === '堅骨靈根' || classTrait === '劍骨凌';
  const outputGains = [
    o[0] / 826 * 0.014,
    o[1] / 564 * (sky ? 0.0125 : 0.012 * bonus),
    o[2] / 738 * (sky ? 0.0085 : 0.008 * bonus),
    o[3] * 4.65 / 564 * 0.0125 * bonus + o[3] * 2 / 826 * 0.014,
    o[4] / 287 * 0.006,
    0,
    o[6] * element / 335 * 0.009,
    o[7] * element / 277 * 0.0067,
    o[8] / 91 * 0.0023 + (classTrait === '裂星' ? o[8] / 91 * 0.003 : 0),
    bone ? o[9] / 91 * 0.003 : 0,
    classTrait === '雪魄' ? o[10] / 91 * 0.003 : 0,
    o[11] * 0.014,
    o[12] * 0.027,
    o[13] * 0.023,
  ];
  const tankGains = [
    t[0] * 96 / 8714 * 0.01 * 0.8,
    t[1] * 0.8 / 403 * 0.013 + t[1] * 6 / 826 * 0.009,
    t[2] / 403 * 0.013 / 2,
    t[3] / 1099 * 0.012 / 2,
    t[4] / 690 * 0.015 / 2,
    t[5] / 419 * 0.009 / 2,
    t[6] / 368 * 0.0044,
    t[7] >= baseHealth ? (t[7] - baseHealth) / 8714 * 0.01 * 0.8 : 0,
    t[8] / 246 * 0.0042,
    t[9] / 826 * 0.009,
    t[10] / 514 * 0.011 * (className === '御鐵衣' ? 1.2 : 1),
    t[11] / 267 * 0.006 * 0.8,
  ];
  const outputGain = outputGains.reduce((sum, gain) => sum + gain, 0);
  // 坦度 2% 折算輸出 1%。
  const tankGain = tankGains.reduce((sum, gain) => sum + gain, 0) / 2;
  const original = (outputGain + tankGain) * 10000;
  if (!Number.isFinite(original)) return null;
  const score = (gain) => gain * 10000 * attackScale;
  const total = original * attackScale;
  // 百分比換算會產生浮點誤差, 評級前先去掉 1e-6 以下的尾數, 避免剛好落在門檻時誤判。
  const rounded = Math.round(total * 1e6) / 1e6;
  return {
    outputScores: outputGains.map(score),
    tankScores: tankGains.map(gain => score(gain / 2)),
    outputGain, tankGain, original, total,
    rank: attackRanks.find(({ min, strict }) => strict ? rounded > min : rounded >= min).label,
  };
}
