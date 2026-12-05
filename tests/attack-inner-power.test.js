import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validateAttackConfig, compareAttackConfigs, attackFormulaVersion } from '../src/domain/attack-inner-power-config.js';
import { calculateAttack, attackScale, attackOutputFields, attackTankFields, attackRanks } from '../src/domain/attack-inner-power.js';

const close = (actual, expected) => assert.ok(Math.abs(actual - expected) < 1e-8, `${actual} != ${expected}`);
const options = (overrides = {}) => ({ className: '神像', classTrait: '劍骨凌', percentTrait: '一線牽', ...overrides });
const tankOnly = (index, value, extra) => { const tank = Array(12).fill(0); tank[index] = value; return calculateAttack([], tank, extra); };

test('刻度固定為原表 4.5 倍, 零值總分為 0', () => {
  assert.equal(attackScale, 4.5);
  const result = calculateAttack([], []);
  assert.equal(result.total, 0);
  assert.equal(result.original, 0);
  assert.equal(result.rank, '不如試用內功');
});
test('輸出 14 項滿數值逐項對照 Excel 原式（一線牽、劍骨凌）', () => {
  const full = [826, 564, 738, 91, 287, 242, 335, 277, 91, 91, 91, 1, 1, 1];
  const result = calculateAttack(full, [], options());
  // 原表 E 欄 = 收益 × 10000
  const original = [140, 126, 84, 91 * 4.65 / 564 * 125 * 1.05 + 91 * 2 / 826 * 140, 60, 0, 90, 67, 23, 30, 0, 140, 270, 230];
  result.outputScores.forEach((score, i) => close(score, original[i] * attackScale));
  close(result.original, original.reduce((a, b) => a + b, 0));
  close(result.total, result.original * attackScale);
  assert.equal(attackOutputFields.length, original.length);
});
test('向天歌、裂星、雪魄與堅骨靈根切換對照原式', () => {
  const full = [0, 564, 738, 91, 0, 0, 335, 277, 91, 91, 91];
  const sky = calculateAttack(full, [], options({ percentTrait: '向天歌', classTrait: '裂星' }));
  close(sky.outputScores[1], 125 * attackScale);
  close(sky.outputScores[2], 85 * attackScale);
  close(sky.outputScores[3], (91 * 4.65 / 564 * 125 + 91 * 2 / 826 * 140) * attackScale);
  close(sky.outputScores[6], 90 * 1.04 * attackScale);
  close(sky.outputScores[7], 67 * 1.04 * attackScale);
  close(sky.outputScores[8], 53 * attackScale);
  close(sky.outputScores[9], 0);
  const snow = calculateAttack(full, [], options({ classTrait: '雪魄' }));
  close(snow.outputScores[9], 0);
  close(snow.outputScores[10], 30 * attackScale);
  close(calculateAttack(full, [], options({ classTrait: '堅骨靈根' })).outputScores[9], 30 * attackScale);
  close(calculateAttack(full, [], options({ classTrait: '無' })).outputScores[9], 0);
});
test('坦度 12 項滿數值逐項對照原式並折半計入', () => {
  const full = [91, 91, 403, 1099, 690, 419, 368, 122454 + 8714, 246, 826, 514, 267];
  const result = calculateAttack([], full, options());
  const original = [91 * 96 / 8714 * 80, 91 * 0.8 / 403 * 130 + 91 * 6 / 826 * 90, 65, 60, 75, 45, 44, 80, 42, 90, 110, 48];
  result.tankScores.forEach((score, i) => close(score, original[i] / 2 * attackScale));
  close(result.original, original.reduce((a, b) => a + b, 0) / 2);
  assert.equal(attackTankFields.length, original.length);
});
test('氣血扣除基礎值, 御鐵衣氣盾乘 1.2', () => {
  assert.equal(tankOnly(7, 122453).total, 0);
  assert.equal(tankOnly(7, 122454).total, 0);
  close(tankOnly(10, 514, options({ className: '御鐵衣' })).original, 110 * 1.2 / 2);
});
test('拒絕負數、非數字、溢位與未知選項', () => {
  for (const value of [-1, 'abc', Infinity, {}, '1e999']) {
    assert.equal(calculateAttack([value], []), null);
    assert.equal(calculateAttack([], [value]), null);
  }
  assert.equal(calculateAttack(Array(14).fill(Number.MAX_VALUE), []), null);
  for (const key of ['className', 'classTrait', 'percentTrait']) assert.equal(calculateAttack([], [], options({ [key]: 'unknown' })), null);
  assert.equal(calculateAttack([], [], options({ className: '浮誇/主播' })), null);
});
test('評級門檻同乘刻度, ＞3500 與 ＞5000 不含門檻', () => {
  assert.deepEqual(attackRanks.map(r => r.min), [22500, 15750, 13500, 11250, 9000, 6750, 0]);
  // 1 份普通靈韻原表 140 分
  for (const [count, rank] of [[1500 / 140, '可擔飲水機大任'], [3500 / 140, '手握日月摘星辰'], [3500.14 / 140, '世間無我這般人'], [5000 / 140, '世間無我這般人'], [5000.14 / 140, '拆道萬古如長夜']]) {
    const values = Array(14).fill(0); values[11] = count;
    assert.equal(calculateAttack(values, []).rank, rank);
  }
});

const attackConfig = () => ({ name: ' 進攻一 ', type: 'attack', formulaVersion: attackFormulaVersion, output: Array(14).fill(0), tank: Array(12).fill(0), options: options() });
test('進攻配置驗證只收進攻公式與完整欄位', () => {
  const saved = validateAttackConfig({ ...attackConfig(), slot: 2, requestId: 'x' });
  assert.deepEqual(Object.keys(saved), ['name', 'type', 'formulaVersion', 'output', 'tank', 'options']);
  assert.equal(saved.name, '進攻一');
  for (const patch of [{ type: 'defense' }, { formulaVersion: 'tw-defense-3.1.1' }, { output: Array(13).fill(0) }, { tank: [...Array(11).fill(0), '1'] },
    { options: { ...options(), className: '浮誇/主播' } }, { options: { ...options(), extra: 1 } }, { name: '' }, { slot: 5 }])
    assert.throws(() => validateAttackConfig({ ...attackConfig(), ...patch }));
});
test('進攻兩套比較顯示右減左, 不接受防守配置', () => {
  const left = attackConfig(), right = attackConfig();
  right.output = [826, ...Array(13).fill(0)];
  right.tank = [...Array(10).fill(0), 514, 0];
  const result = compareAttackConfigs(left, right);
  close(result.outputScores[0], 140 * attackScale);
  close(result.tankScores[10], 55 * attackScale);
  close(result.total, 195 * attackScale);
  assert.equal(compareAttackConfigs(left, { ...right, type: 'defense' }), null);
});
