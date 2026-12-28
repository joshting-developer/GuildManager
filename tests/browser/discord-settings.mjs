// Run with an isolated repositorytest schema and a built dist/. Never contacts Discord.
import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';
import path from 'node:path';
import { createApp } from '../../server/app.js';
import { createHttpConfig } from '../../server/http-config.js';
import { createTestRepository } from '../helpers/mysql-repository.js';
import { ADMIN } from '../helpers/mysql-app.js';

const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || 'playwright');
const output = process.env.BROWSER_ARTIFACT_DIR || '.local/discord-settings';
mkdirSync(output, { recursive: true });
const repository = await createTestRepository();
let server, browser;
try {
  const config = { ...createHttpConfig(), staticDir: path.resolve('dist') };
  server = createApp(repository, { httpConfig: config }).listen(0, '127.0.0.1');
  await new Promise(resolve => server.once('listening', resolve));
  const origin = 'http://127.0.0.1:' + server.address().port;
  config.allowedOrigins.push(origin);
  await repository.createAccount(ADMIN);
  browser = await chromium.launch({ channel: 'chrome', headless: true });
  for (const width of [390, 768, 1440]) for (const theme of ['light', 'dark']) {
    const page = await browser.newPage({ viewport: { width, height: 880 } });
    page.setDefaultTimeout(8000);
    await page.addInitScript(t => localStorage.setItem('guild-theme', t), theme);
    await page.addInitScript(() => Object.defineProperty(navigator, 'clipboard', {
      value: { writeText: async text => { window.copied = text; } },
    }));
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    assert.ok((await page.request.post(origin + '/api/auth/login', { data: ADMIN })).ok());
    const panel = page.locator('.discord-login-settings');
    async function open() {
      await page.goto(origin + '/#/admin', { waitUntil: 'networkidle' });
      await page.getByRole('tab', { name: 'Discord 審核' }).click();
      await panel.locator('code').waitFor();
    }
    await open();
    await panel.getByRole('button', { name: '複製回呼網址' }).click();
    assert.equal(await page.evaluate(() => window.copied), config.allowedOrigins[0] + '/api/auth/discord/callback');
    assert.ok(await panel.evaluate(el => el.scrollWidth <= el.clientWidth + 1));
    await panel.screenshot({ path: output + '/settings-' + width + theme + '.png' });
    const id = '123456789012345678';
    const field = label => panel.getByLabel(label, { exact: true });
    await field('Client ID').fill(id);
    await field('Client Secret').fill('synthetic-private-test-value');
    await panel.getByRole('button', { name: '儲存登入設定' }).click();
    await panel.getByText(/已儲存, 可開/).waitFor();
    assert.equal(await field('Client Secret').inputValue(), '');
    await page.reload();
    await page.getByRole('tab', { name: 'Discord 審核' }).click();
    await panel.getByText('已設定', { exact: true }).waitFor();
    assert.equal(await field('Client ID').inputValue(), id);
    assert.equal(await field('Client Secret').inputValue(), '');
    const visitor = await browser.newPage();
    await visitor.goto(origin, { waitUntil: 'networkidle' });
    await visitor.getByRole('button', { name: '登入', exact: true }).first().click();
    await visitor.getByRole('link', { name: '使用 Discord 登入' }).waitFor({ timeout: 5000 });
    page.once('dialog', dialog => dialog.accept());
    await panel.getByRole('button', { name: '停用登入' }).click();
    await panel.getByText('已停用 Discord 登入').waitFor();
    await visitor.reload({ waitUntil: 'networkidle' });
    await visitor.getByRole('button', { name: '登入', exact: true }).first().click();
    await visitor.locator('.login-card').waitFor();
    assert.equal(await visitor.getByRole('link', { name: '使用 Discord 登入' }).count(), 0);
    assert.deepEqual(errors, []);
    await visitor.close();
    await page.close();
    console.log(width, theme, 'ok');
  }
} finally {
  await browser?.close();
  server?.close();
  await repository.close();
}
