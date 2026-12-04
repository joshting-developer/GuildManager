// 3.1.1 台服防守團內功計算器 C3:C22 / D3:D23。
export const defenseFields = [
  '破盾', '攻擊', '力量/氣海', '破防', '大攻', '小攻', '全元素', '會心', '命中',
  '內功克制', '外功克制', '身法', '流派元素', '一木周天', '破霄靈韻', '灼峰靈韻',
  '日月靈韻(保鏢/戰場)', '日月靈韻(防守)', '昆吾靈韻', '其他靈韻',
];
export const defenseTraits = ['冰焰鳴決', '穿雲滅', '龍泉鳴', '向天歌', '寒光凌刃', '一線牽', '昆吾'];
export const defaultDefenseTraits = ['冰焰鳴決', '穿雲滅', '一線牽'];

export function calculateDefense(values, selected = defaultDefenseTraits) {
  const inputs = defenseFields.map((_, i) => {
    const raw = values[i];
    if (raw !== '' && raw != null && (typeof raw !== 'number' && typeof raw !== 'string')) return NaN;
    const value = Number(raw ?? 0);
    return Number.isFinite(value) && value >= 0 ? value : NaN;
  });
  if (inputs.some(Number.isNaN)) return null;
  const has = (name) => selected.includes(name) ? 1 : 0;
  // 原表未命名的 R4:U4 為空白, 對應隱藏開關維持關閉。
  const attack = 1.03 + has('冰焰鳴決') * 0.06 + has('一線牽') * 0.06;
  const element = 1 + has('寒光凌刃') * 0.06 + has('冰焰鳴決') * 0.06 + has('向天歌') * 0.04;
  const critical = 1 + has('穿雲滅') * 0.06 + 0.015;
  const criticalDamage = 1.3 + 0.15 * has('昆吾');
  const weights = [
    2, attack, 4.67 * attack + 1.43 + 0.1 * has('龍泉鳴'),
    0.715 + has('龍泉鳴') * 0.05, attack / 2, attack / 2,
    1.159 * element, criticalDamage * critical, 1.4, 0.5, 0.5,
    1.6 * criticalDamage * critical + 0.66,
    0.78 * element * (1 + has('向天歌') * 0.2), 650,
    criticalDamage * critical * 600 + 982, 600 * attack + 1310,
    1640, 1441, 1310, 730,
  ];
  const scores = inputs.map((value, i) => value * weights[i]);
  const total = scores.reduce((sum, score) => sum + score, 0);
  if (!Number.isFinite(total)) return null;
  const rank = total > 15500 ? '泰斗' : total >= 14000 ? '宗師' : total >= 12500 ? '豪傑' : total >= 11000 ? '新秀' : '休閒';
  return { scores, total, rank, attack, element, critical };
}
