import { test } from 'node:test';
import assert from 'node:assert/strict';
import { calculateDefense, defenseFields, defenseTraits } from '../src/domain/inner-power.js';
import { validateInnerPowerConfig, compareInnerPowerConfigs, defenseFormulaVersion } from '../src/domain/inner-power-config.js';

const close = (actual, expected) => assert.ok(Math.abs(actual - expected) < 1e-8, `${actual} != ${expected}`);
const config = () => ({ name: '配置一', type: 'defense', formulaVersion: defenseFormulaVersion, values: Array(20).fill(0), traits: [] });
test('配置驗證限制靈韻有無、特質及公式版本', () => {
  assert.equal(validateInnerPowerConfig(config()).name, '配置一');
  for (const value of [2, -1, true, '1']) {
    const input = config(); input.values[14] = value;
    assert.throws(() => validateInnerPowerConfig(input));
  }
  assert.throws(() => validateInnerPowerConfig({ ...config(), traits: ['unknown'] }));
  assert.throws(() => validateInnerPowerConfig({ ...config(), formulaVersion: 'unknown' }));
});
test('兩套比較顯示右減左, 不接受不同公式或改寫原始配置', () => {
  const left = config(), right = config(); right.values[0] = 100;
  const before = JSON.stringify([left, right]);
  const result = compareInnerPowerConfigs(left, right);
  assert.equal(result.total, 200);
  assert.equal(result.scores[0], 200);
  assert.equal(JSON.stringify([left, right]), before);
  assert.equal(compareInnerPowerConfigs(left, { ...right, formulaVersion: 'future' }), null);
});
test('其他靈韻可輸入數量並按原式每份 730 計分', () => {
  const input = config(); input.values[19] = 3;
  assert.equal(validateInnerPowerConfig(input).values[19], 3);
  assert.equal(calculateDefense(input.values, input.traits).scores[19], 2190);
  for (const value of [-1, Infinity, '3', true]) {
    input.values[19] = value;
    assert.throws(() => validateInnerPowerConfig(input));
  }
});
test('防守原表預設係數與零值', () => {
  const result = calculateDefense([]);
  close(result.attack, 1.15);
  close(result.element, 1.06);
  close(result.critical, 1.075);
  assert.equal(result.total, 0);
});
test('20 項單位數值逐項對照 Excel 原式', () => {
  const result = calculateDefense(Array(20).fill(1));
  const expected = [2, 1.15, 6.8005, 0.715, 0.575, 0.575, 1.22854, 1.3975, 1.4, 0.5, 0.5, 2.896, 0.8268, 650, 1820.5, 2000, 1640, 1441, 1310, 730];
  result.scores.forEach((score, i) => close(score, expected[i]));
  close(result.total, expected.reduce((a, b) => a + b, 0));
  assert.equal(defenseFields.length, expected.length);
});
test('所有特質與昆吾連動, 未攜帶時回到基準', () => {
  const result = calculateDefense(Array(20).fill(1), defenseTraits);
  close(result.attack, 1.15);
  close(result.element, 1.16);
  close(result.scores[2], 6.9005);
  close(result.scores[3], 0.765);
  close(result.scores[7], 1.55875);
  close(result.scores[12], 1.08576);
  close(result.scores[14], 1917.25);
  const base = calculateDefense([], []);
  close(base.attack, 1.03);
  close(base.element, 1);
  close(base.critical, 1.015);
});
test('拒絕負數、非數字與溢位, 保留原表未截斷的命中公式', () => {
  for (const value of [-1, 'abc', Infinity, {}, '1e999']) assert.equal(calculateDefense([value]), null);
  assert.equal(calculateDefense(Array(20).fill(Number.MAX_VALUE)), null);
  const values = Array(20).fill(''); values[8] = 1200;
  assert.equal(calculateDefense(values).scores[8], 1680);
});
test('評級依未四捨五入總分判斷', () => {
  for (const [total, rank] of [[0,'休閒'],[11000,'新秀'],[12500,'豪傑'],[14000,'宗師'],[15500,'宗師'],[15500.1,'泰斗']]) {
    assert.equal(calculateDefense([total / 2]).rank, rank);
  }
});
