import { defenseFields, defaultDefenseTraits } from '../../domain/inner-power.js';
import { compareInnerPowerConfigs, defenseFormulaVersion } from '../../domain/inner-power-config.js';
import { attackOutputFields, attackTankFields, defaultAttackOptions } from '../../domain/attack-inner-power.js';
import { compareAttackConfigs, attackFormulaVersion } from '../../domain/attack-inner-power-config.js';

// 套路分頁與比較共用的介面；各計算類型提供自己的欄位、預設值、送出格式與比較列。
const row = (label, a, b, scoreA, scoreB, diff) => ({ label, a, b, scoreA, scoreB, diff });

export const defenseKind = {
  scope: 'defense',
  empty: () => ({ values: defenseFields.map(() => ''), traits: [...defaultDefenseTraits] }),
  clone: config => ({ values: [...config.values], traits: [...config.traits] }),
  hasContent: draft => draft.values.some(v => v !== '' && Number(v) !== 0) || JSON.stringify(draft.traits) !== JSON.stringify(defaultDefenseTraits),
  toInput: draft => ({ type: 'defense', formulaVersion: defenseFormulaVersion, values: draft.values.map(v => Number(v || 0)), traits: [...draft.traits] }),
  formulaNote: '3.1.1 台服防守固定評分, 差值為 B − A, 不代表對特定目標的傷害',
  compare(left, right) {
    const result = compareInnerPowerConfigs(left, right);
    if (!result) return null;
    const choice = index => index >= 13 && index <= 18;
    return {
      left: result.left.total, right: result.right.total, total: result.total,
      rows: defenseFields.map((field, i) => row(field, choice(i) ? (left.values[i] ? '有' : '無') : left.values[i], choice(i) ? (right.values[i] ? '有' : '無') : right.values[i], result.left.scores[i], result.right.scores[i], result.scores[i])),
      notes: [`A 特質：${left.traits.join('、') || '無'}`, `B 特質：${right.traits.join('、') || '無'}`],
    };
  },
};

export const attackKind = {
  scope: 'attack',
  empty: () => ({ output: attackOutputFields.map(() => ''), tank: attackTankFields.map(() => ''), options: { ...defaultAttackOptions } }),
  clone: config => ({ output: [...config.output], tank: [...config.tank], options: { ...config.options } }),
  hasContent: draft => [...draft.output, ...draft.tank].some(v => v !== '' && Number(v) !== 0) || JSON.stringify(draft.options) !== JSON.stringify(defaultAttackOptions),
  toInput: draft => ({ type: 'attack', formulaVersion: attackFormulaVersion, output: draft.output.map(v => Number(v || 0)), tank: draft.tank.map(v => Number(v || 0)), options: { ...draft.options } }),
  formulaNote: '3.1.1 進攻抗拆評分（1% 輸出 = 100 分）, 差值為 B − A；與防守分數為不同體系',
  compare(left, right) {
    const result = compareAttackConfigs(left, right);
    if (!result) return null;
    const describe = c => `${c.options.className}・${c.options.classTrait}・${c.options.percentTrait}`;
    return {
      left: result.left.total, right: result.right.total, total: result.total,
      rows: [
        ...attackOutputFields.map((field, i) => row(field, left.output[i], right.output[i], result.left.outputScores[i], result.right.outputScores[i], result.outputScores[i])),
        ...attackTankFields.map((field, i) => row(`坦度・${field}`, left.tank[i], right.tank[i], result.left.tankScores[i], result.right.tankScores[i], result.tankScores[i])),
      ],
      notes: [`A 職業與特質：${describe(left)}`, `B 職業與特質：${describe(right)}`],
    };
  },
};
