import { calculateDefense, defenseFields, defenseTraits } from './inner-power.js';

export const defenseFormulaVersion = 'tw-defense-3.1.1';

export class InnerPowerError extends Error {
  constructor(message, status = 422, code = 'INVALID_INNER_POWER') {
    super(message);
    this.status = status;
    this.code = code;
  }
}

// 進攻與防守共用的格式、套路位置與名稱檢查, 回傳去除空白的名稱。
export function validateConfigBase(input) {
  if (!input || typeof input !== 'object' || Array.isArray(input))
    throw new InnerPowerError('配置資料格式不正確');
  if (input.slot !== undefined && (!Number.isInteger(input.slot) || input.slot < 1 || input.slot > 4))
    throw new InnerPowerError('套路位置須為 1–4');
  if (typeof input.name !== 'string' || !input.name.trim() || [...input.name.trim()].length > 64 || /[\u0000-\u001f\u007f]/.test(input.name))
    throw new InnerPowerError('請填寫 1–64 字的配置名稱');
  return input.name.trim();
}

export function validateInnerPowerConfig(input) {
  validateConfigBase(input);
  if (input.type !== 'defense' || input.formulaVersion !== defenseFormulaVersion)
    throw new InnerPowerError('目前僅支援 3.1.1 台服防守公式, 請重新載入');
  if (!Array.isArray(input.values) || input.values.length !== defenseFields.length ||
    input.values.some((value, index) => typeof value !== 'number' || !Number.isFinite(value) || value < 0 || (index >= 13 && index <= 18 && value !== 0 && value !== 1)))
    throw new InnerPowerError('屬性與其他靈韻須為非負數字, 一木周天與具名靈韻只能選擇有或沒有');
  if (!Array.isArray(input.traits) || input.traits.length > defenseTraits.length || new Set(input.traits).size !== input.traits.length || input.traits.some(value => !defenseTraits.includes(value)))
    throw new InnerPowerError('攜帶特質不正確, 請重新選擇');
  if (!calculateDefense(input.values, input.traits)) throw new InnerPowerError('配置數值超出可計算範圍');
  return { name: input.name.trim(), type: input.type, formulaVersion: input.formulaVersion, values: [...input.values], traits: defenseTraits.filter(value => input.traits.includes(value)) };
}

export function compareInnerPowerConfigs(left, right) {
  if (!left || !right || left.type !== 'defense' || right.type !== left.type || left.formulaVersion !== defenseFormulaVersion || right.formulaVersion !== left.formulaVersion)
    return null;
  const a = calculateDefense(left.values, left.traits);
  const b = calculateDefense(right.values, right.traits);
  if (!a || !b) return null;
  return { left: a, right: b, scores: b.scores.map((value, index) => value - a.scores[index]), total: b.total - a.total };
}
