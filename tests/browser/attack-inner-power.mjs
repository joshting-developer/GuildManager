// Run after npm run build, with PLAYWRIGHT_MODULE and an isolated
// GUILD_MYSQL_REPOSITORY_TEST_CONFIG. Screenshots stay outside Git.
import assert from 'node:assert/strict';
import path from 'node:path';
import { mkdirSync } from 'node:fs';
import { createTestRepository } from '../helpers/mysql-repository.js';
import { createApp } from '../../server/app.js';
import { createHttpConfig } from '../../server/http-config.js';
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || 'playwright');
const output = process.env.BROWSER_ARTIFACT_DIR || '.local/attack-inner-power';
mkdirSync(output, { recursive: true });
const repository = await createTestRepository();
const admin = { username: 'test_admin', password: 'test-password-2026' };
let server, browser, currentPage;
try {
  await repository.createAccount(admin);
  const profession = (await repository.listProfessions()).professions[0];
  const config = { ...createHttpConfig(), staticDir: path.resolve('dist') };
  server = createApp(repository, { httpConfig: config }).listen(0, '127.0.0.1');
  await new Promise(resolve => server.once('listening', resolve));
  const origin = `http://127.0.0.1:${server.address().port}`;
  config.allowedOrigins.push(origin);
  browser = await chromium.launch({ channel: 'chrome', headless: true });
  for (const width of [1440, 768, 390]) for (const theme of ['light', 'dark']) {
    const uid = `attack-${width}-${theme}`;
    await repository.addMember({ uid, name: `進攻驗收${width}${theme}`, primaryProfessionId: profession.job_id, secondaryProfessionId: null });
    const context = await browser.newContext({ viewport: { width, height: 1000 } });
    const page = await context.newPage();
    currentPage = page;
    page.setDefaultTimeout(8000);
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.addInitScript(value => localStorage.setItem('guild-theme', value), theme);
    await page.goto(origin, { waitUntil: 'networkidle' });
    assert.equal((await page.request.post(`${origin}/api/auth/login`, { data: admin })).status(), 200);
    await page.goto(`${origin}/#/inner-power`, { waitUntil: 'networkidle' });
    await page.reload({ waitUntil: 'networkidle' });
    await page.getByRole('tab', { name: '進攻', exact: true }).click();
    const panel = page.locator('#inner-attack-panel');
    await panel.locator('.v-select').filter({ has: page.getByLabel('職業', { exact: true }) }).locator('.v-field').click();
    await page.getByRole('option', { name: profession.name, exact: true }).click();
    await panel.getByLabel('成員', { exact: true }).click();
    await page.getByRole('option', { name: new RegExp(`進攻驗收${width}${theme}`) }).click();
    await panel.getByRole('tab', { name: /套路 1/ }).waitFor();
    // 四個套路各存一套, 每套破防不同
    for (let slot = 1; slot <= 4; slot++) {
      await panel.getByRole('tab', { name: new RegExp(`套路 ${slot}`) }).click();
      await panel.getByLabel('套路名稱', { exact: true }).fill(`進攻${slot}`);
      await panel.getByLabel('破防', { exact: true }).fill(String(826 * slot));
      await panel.getByRole('button', { name: '儲存套路', exact: true }).click();
      await panel.getByText('套路已儲存', { exact: true }).waitFor();
    }
    const attack = await repository.listAttackInnerPowerConfigs(uid);
    assert.deepEqual(attack.configs.map(c => [c.slot, c.name, c.output[0]]), [[1, '進攻1', 826], [2, '進攻2', 1652], [3, '進攻3', 2478], [4, '進攻4', 3304]]);
    assert.equal((await repository.listInnerPowerConfigs(uid)).configs.length, 0);
    // 切回套路 2 會載入已存數值
    await panel.getByRole('tab', { name: /套路 2/ }).click();
    assert.equal(await panel.getByLabel('破防', { exact: true }).inputValue(), '1652');
    assert.match(await panel.locator('.attack-summary').innerText(), /1,260/);
    await page.screenshot({ path: `${output}/routines-${width}-${theme}.png`, fullPage: true });
    // 套路比較：A 套路 1、B 套路 4, 破防差 3 份 × 140 × 4.5
    await panel.getByRole('tab', { name: '套路比較', exact: true }).click();
    const pick = async (label, name) => {
      await panel.locator('.v-select').filter({ has: page.getByLabel(label, { exact: true }) }).locator('.v-field').click();
      await page.getByRole('option', { name, exact: true }).click();
    };
    await pick('A 已儲存套路', '進攻1');
    await pick('B 已儲存套路', '進攻4');
    const table = panel.getByRole('region', { name: /配置比較表格/ });
    await table.waitFor();
    assert.match(await panel.getByText(/差值：/).innerText(), /\+1,890/);
    assert.ok((await table.innerText()).includes('坦度・氣盾'));
    await page.screenshot({ path: `${output}/compare-${width}-${theme}.png`, fullPage: true });
    // 防守分頁維持獨立, 不會看到進攻套路
    await page.getByRole('tab', { name: '防守', exact: true }).click();
    const defense = page.locator('#inner-defense-panel');
    await defense.locator('.v-select').filter({ has: page.getByLabel('職業', { exact: true }) }).locator('.v-field').click();
    await page.getByRole('option', { name: profession.name, exact: true }).click();
    await defense.getByLabel('成員', { exact: true }).click();
    await page.getByRole('option', { name: new RegExp(`進攻驗收${width}${theme}`) }).click();
    await defense.getByRole('tab', { name: /套路 1/ }).waitFor();
    assert.equal(await defense.getByLabel('套路名稱', { exact: true }).inputValue(), '');
    assert.equal(await defense.getByLabel('破防', { exact: true }).inputValue(), '');
    await defense.getByLabel('套路名稱', { exact: true }).fill('防守1');
    await defense.getByLabel('破防', { exact: true }).fill('100');
    await defense.getByRole('button', { name: '儲存套路', exact: true }).click();
    await defense.getByText('套路已儲存', { exact: true }).waitFor();
    const saved = await repository.listInnerPowerConfigs(uid);
    assert.deepEqual(saved.configs.map(c => [c.slot, c.name, c.values[3]]), [[1, '防守1', 100]]);
    assert.equal((await repository.listAttackInnerPowerConfigs(uid)).configs.length, 4);
    assert.deepEqual(errors, []);
    await context.close();
  }
  console.log('attack inner power browser check passed');
} catch (error) {
  if (currentPage) await currentPage.screenshot({ path: `${output}/failure.png`, fullPage: true }).catch(() => {});
  throw error;
} finally {
  await browser?.close();
  if (server) await new Promise(resolve => server.close(resolve));
  await repository.close();
}
