// Build first. Uses an empty repositorytest schema, in-memory objects and synthetic Discord responses.
import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';
import path from 'node:path';
import { createApp } from '../../server/app.js';
import { createHttpConfig } from '../../server/http-config.js';
import { createDiscordOAuth } from '../../server/services/discord-oauth.js';
import { createTestRepository } from '../helpers/mysql-repository.js';
import { ADMIN } from '../helpers/mysql-app.js';

const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || 'playwright');
const output = process.env.BROWSER_ARTIFACT_DIR || '.local/discord-login';
mkdirSync(output, { recursive: true });
const repository = await createTestRepository();
let server, browser, current;
try {
  const config = { ...createHttpConfig(), staticDir: path.resolve('dist') };
  let id = 1000;
  const discordOAuth = createDiscordOAuth('https://example.test', {
    DISCORD_CLIENT_ID: '123', DISCORD_CLIENT_SECRET: 'synthetic',
  }, async url => Response.json(url.endsWith('/token') ? { access_token: 'fake' } : { id: String(id), username: 'testplayer' }));
  // Simulate the provider redirect locally. A browser route cannot reliably intercept a redirected request.
  const start = discordOAuth.start;
  discordOAuth.start = now => {
    const { url, cookie } = start(now);
    const state = new URL(url).searchParams.get('state');
    return { cookie, url: '/api/auth/discord/callback?code=test&state=' + state };
  };
  server = createApp(repository, { httpConfig: config, discordOAuth }).listen(0, '127.0.0.1');
  await new Promise(resolve => server.once('listening', resolve));
  const origin = 'http://127.0.0.1:' + server.address().port;
  config.allowedOrigins.push(origin);
  await repository.createAccount(ADMIN);
  browser = await chromium.launch({ channel: 'chrome', headless: true });
  for (const width of [390, 768, 1440]) for (const theme of ['light', 'dark']) {
    id++;
    const key = width + theme;
    const name = '測試角色' + id;
    await repository.addMember({ uid: String(id), name, primaryProfessionId: 1, secondaryProfessionId: 2, isInGuild: false, isInClub: true });
    const errors = [];
    async function setup() {
      const page = await browser.newPage({ viewport: { width, height: 880 } });
      page.setDefaultTimeout(6500);
      await page.addInitScript(t => localStorage.setItem('guild-theme', t), theme);
      page.on('pageerror', err => errors.push(err.message));
      return page;
    }
    const page = current = await setup();
    async function login() {
      await page.goto(origin, { waitUntil: 'networkidle' });
      await page.getByRole('button', { name: '登入', exact: true }).first().click();
      await page.locator('.login-card').screenshot({ path: output + '/login-' + key + '.png' });
      await page.getByRole('link', { name: '使用 Discord 登入' }).click();
    }
    const queries = [];
    page.on('request', req => {
      if (req.url().includes('/discord/choices?')) queries.push(new URL(req.url()).searchParams);
    });
    await login();
    const form = page.locator('.discord-application');
    const pickJob = async job => {
      await form.locator('.name-source-profession .v-field').click();
      // Let Vuetify scroll to the current selection before moving its virtual list.
      await page.getByRole('listbox').hover();
      await page.mouse.wheel(0, job === '全部職業' ? 600 : -600);
      await page.getByRole('option', { name: job, exact: true }).click();
    };
    await form.getByRole('tab', { name: '俱樂部成員名單' }).click();
    const member = form.getByLabel('俱樂部成員', { exact: true });
    assert.ok(await member.isDisabled());
    assert.equal(queries.length, 0);
    await pickJob('龍吟');
    await form.getByLabel('俱樂部成員', { exact: true }).fill(name);
    await page.getByRole('option', { name: new RegExp(name) }).click();
    assert.equal(queries.at(-1).get('professionId'), '2');
    if (key === '390light') {
      await form.getByRole('tab', { name: '幫會成員名單' }).click();
      assert.equal(await form.getByLabel('幫會成員', { exact: true }).inputValue(), '');
      await form.getByRole('tab', { name: '俱樂部成員名單' }).click();
      await pickJob('全部職業');
      await member.fill(name);
      await page.getByRole('option', { name: new RegExp(name) }).click();
      assert.equal(queries.at(-1).has('professionId'), false);
      await pickJob('素問');
      assert.equal(await member.inputValue(), '');
      await member.fill(name);
      await page.getByRole('option', { name: new RegExp(name) }).click();
      assert.equal(queries.at(-1).get('professionId'), '1');
    }
    await form.locator('input[type=file]').setInputFiles({
      name: 'proof.png', mimeType: 'image/png', buffer: await form.screenshot(),
    });
    await form.locator('img').waitFor();
    assert.ok(await form.evaluate(el => el.scrollWidth <= el.clientWidth + 1));
    await form.screenshot({ path: output + '/apply-' + key + '.png' });
    await form.getByRole('button', { name: '送出申請' }).click();
    await form.getByText('等待審核').waitFor();
    await page.reload();
    await form.getByText('等待審核').waitFor();
    const admin = current = await setup();
    let proofs = 0;
    admin.on('request', req => { if (req.url().endsWith('/proof')) proofs++; });
    assert.ok((await admin.request.post(origin + '/api/auth/login', { data: ADMIN })).ok());
    await admin.goto(origin + '/#/admin', { waitUntil: 'networkidle' });
    await admin.getByRole('tab', { name: 'Discord 審核' }).click();
    const open = admin.getByRole('button', { name: '審核 ' + name });
    await open.waitFor();
    assert.equal(proofs, 0);
    await open.click();
    const review = admin.locator('.review-detail');
    await review.locator('img').waitFor();
    assert.equal(proofs, 1);
    assert.ok(await review.evaluate(el => el.scrollWidth <= el.clientWidth + 1));
    await review.screenshot({ path: output + '/review-' + key + '.png' });
    if (key === '390light') {
      await review.getByRole('button', { name: '退回', exact: true }).click();
      await admin.getByText('目前沒有待審核的申請').waitFor();
      current = page;
      await form.getByRole('button', { name: '確認審核狀態' }).click();
      await form.getByText(/上次申請未通過/).waitFor();
      await form.getByRole('tab', { name: '俱樂部成員名單' }).click();
      await pickJob('素問');
      await form.getByLabel('俱樂部成員', { exact: true }).click();
      await page.getByRole('option', { name: new RegExp(name) }).click();
      await form.locator('input[type=file]').setInputFiles(output + '/apply-' + key + '.png');
      await form.getByRole('button', { name: '送出申請' }).click();
      await form.getByText('等待審核').waitFor();
      current = admin;
      await admin.locator('.review-list').getByRole('button', { name: '重新整理' }).click();
      await open.click();
    }
    await review.getByRole('button', { name: '通過', exact: true }).click();
    await admin.getByText('目前沒有待審核的申請').waitFor();
    current = page;
    await form.getByRole('button', { name: '確認審核狀態' }).click();
    await form.waitFor({ state: 'hidden' });
    const session = await (await page.request.get(origin + '/api/auth/session')).json();
    assert.equal(session.user.role, 'member');
    await page.request.post(origin + '/api/auth/logout', { data: {}, headers: { 'X-CSRF-Token': session.csrfToken } });
    await login();
    await page.waitForURL(origin + '/');
    assert.equal((await (await page.request.get(origin + '/api/auth/session')).json()).user.memberUid, String(id));
    await admin.getByRole('tab', { name: '已綁定', exact: true }).click();
    const unlink = admin.getByRole('button', { name: '取消綁定 ' + name });
    await unlink.click();
    await review.getByText('取消 Discord 綁定？').waitFor();
    assert.equal(await review.locator('img').count(), 0);
    await review.screenshot({ animations: 'disabled', path: output + '/unlink-' + key + '.png' });
    await review.getByRole('button', { name: '關閉' }).click();
    await unlink.click();
    await review.getByRole('button', { name: '確認取消綁定' }).click();
    await admin.getByText('目前沒有已綁定的角色').waitFor();
    assert.equal((await page.request.get(origin + '/api/members')).status(), 401);
    await login();
    await form.getByText('綁定遊戲角色').waitFor();
    assert.deepEqual(errors, []);
    await page.close();
    await admin.close();
    console.log(key, 'ok');
  }
} catch (err) {
  await current?.screenshot({ path: output + '/failure.png' }).catch(() => {});
  throw err;
} finally {
  await browser?.close();
  server?.close();
  await repository.close();
}
