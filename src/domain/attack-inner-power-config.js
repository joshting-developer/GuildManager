import { calculateAttack, attackOutputFields, attackTankFields, attackClasses, attackClassTraits, attackPercentTraits } from './attack-inner-power.js';
import { InnerPowerError, validateConfigBase } from './inner-power-config.js';

export const attackFormulaVersion = 'tw-attack-3.1.1-x4.5';

const numbers = (list, length) => Array.isArray(list) && list.length === length && list.every(value => typeof value === 'number' && Number.isFinite(value) && value >= 0);

export function validateAttackConfig(input) {
  const name = validateConfigBase(input);
  if (input.type !== 'attack' || input.formulaVersion !== attackFormulaVersion)
    throw new InnerPowerError('目前僅支援 3.1.1 進攻公式, 請重新載入');
  if (!numbers(input.output, attackOutputFields.length) || !numbers(input.tank, attackTankFields.length))
    throw new InnerPowerError('輸出與坦度屬性須為非負數字');
  const options = input.options;
  if (!options || typeof options !== 'object' || Array.isArray(options) || Object.keys(options).length !== 3 ||
    !attackClasses.includes(options.className) || !attackClassTraits.includes(options.classTrait) || !attackPercentTraits.includes(options.percentTrait))
    throw new InnerPowerError('職業或特質不正確, 請重新選擇');
  if (!calculateAttack(input.output, input.tank, options)) throw new InnerPowerError('配置數值超出可計算範圍');
  return {
    name, type: 'attack', formulaVersion: attackFormulaVersion, output: [...input.output], tank: [...input.tank],
    options: { className: options.className, classTrait: options.classTrait, percentTrait: options.percentTrait },
  };
}

export function compareAttackConfigs(left, right) {
  const valid = config => config?.type === 'attack' && config.formulaVersion === attackFormulaVersion;
  if (!valid(left) || !valid(right)) return null;
  const a = calculateAttack(left.output, left.tank, left.options);
  const b = calculateAttack(right.output, right.tank, right.options);
  if (!a || !b) return null;
  const diff = (x, y) => y.map((value, index) => value - x[index]);
  return { left: a, right: b, outputScores: diff(a.outputScores, b.outputScores), tankScores: diff(a.tankScores, b.tankScores), total: b.total - a.total };
}
