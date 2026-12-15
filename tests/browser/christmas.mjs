// Build first. Use the same isolated repository DB and Playwright module as video-name-source.mjs.
import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';
import path from 'node:path';
import { createTestRepository } from '../helpers/mysql-repository.js';
import { startApi } from '../../server/runtime.js';
import { createHttpConfig } from '../../server/http-config.js';
import { emptyLineup } from '../../src/domain/lineups.js';

const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || 'playwright');
const output = process.env.BROWSER_ARTIFACT_DIR || '.local/christmas';
mkdirSync(output, { recursive: true });
const repository = await createTestRepository();
let browser, runtime;
try {
  const credentials = { username: 'preview', password: crypto.randomUUID() };
  await repository.createAccount(credentials);
  const event = await repository.createEvent({
    title: '雪夜聯賽', type: 'guild_war', dates: ['2026-12-25'], requestId: crypto.randomUUID(),
  });
  const teams = emptyLineup();
  for (const [index, slot] of teams.flatMap(team => team.slots).entries()) {
    const uid = String(1000 + index);
    const name = ['霜月', '長風', '江雪', '青嵐', '暮雲', '聽雨'][index % 6]
      + ['如歌', '無涯', '千里', '北辰', '未央', '清和', '知秋', '歸舟', '渡海', '流光'][Math.floor(index / 6)];
    await repository.addMember({
      uid, name, primaryProfessionId: index % 6 + 1, secondaryProfessionId: null,
      isInGuild: true, isInClub: false,
    });
    slot.uid = uid;
    slot.note = ['支援', '集火', '守點', '機動', '策應', '突進'][index % 6];
  }
  await repository.confirmLineup({
    eventId: event.id, eventRevision: event.revision, expectedVersion: 0,
    teams, requestId: crypto.randomUUID(),
  });
  await repository.saveLottery({
    players: ['清風', '小鹿', '長安', '冬青', '阿雪', '白露', '夜雨', '雲舟'],
    prizes: ['平安夜禮盒', '星光禮盒', '聖誕禮盒'], revision: 0,
  });
  const httpConfig = { ...createHttpConfig(), staticDir: path.resolve('dist') };
  runtime = await startApi({ repository, httpConfig, port: 0 });
  const origin = `http://127.0.0.1:${runtime.server.address().port}`;
  httpConfig.allowedOrigins.push(origin);
  browser = await chromium.launch({ channel: process.env.BROWSER_CHANNEL || 'chrome' });
  const page = await browser.newPage({ viewport: { width: 1440, height: 1060 }, timezoneId: 'Asia/Taipei' });
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  page.setDefaultTimeout(10000);
  const response = await page.request.post(origin + '/api/auth/login', {
    data: credentials, headers: { Origin: origin },
  });
  assert.equal(response.status(), 200);
  // Pin the visual date while preserving the real session lifetime.
  const session = await response.json();
  await page.route('**/api/auth/session', async route => {
    const result = await route.fetch();
    const json = await result.json();
    assert.equal(json.user.id, session.user.id);
    await route.fulfill({ response: result, json: { ...json, expiresAt: '2026-12-14T18:00:00Z' } });
  });
  await page.clock.setFixedTime(new Date('2026-12-14T12:00:00Z'));
  await page.goto(origin);
  await page.waitForSelector('.calendar-toolbar');
  const toggle = async () => {
    await page.locator('.display-settings').click();
    await page.locator('.display-menu [role=switch]').click();
  };
  await toggle();
  assert.equal(await page.locator('[data-christmas]').count(), 0);
  await page.reload();
  await page.waitForSelector('.calendar-toolbar');
  assert.equal(await page.locator('[data-christmas]').count(), 0);
  await toggle();
  await page.waitForSelector('html[data-christmas]');
  await page.keyboard.press('Escape');
  console.log('PASS login, seasonal preference and reload');
  const shot = name => page.screenshot({ fullPage: name === 'wheel-idle', path: path.join(output, name + '.png') });
  const visit = async name => {
    await page.goto(origin + '/#/' + name);
    await page.waitForLoadState('networkidle');
    await page.locator('main h1').first().waitFor();
    assert.doesNotMatch(await page.locator('main h1').first().innerText(), /行事曆/);
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), page.viewportSize().width, name);
    console.log('PASS', name, page.viewportSize().width);
  };
  for (const name of ['events', 'members', 'magament', 'inner-power', 'videos', 'battle-upload',
    'battle-records', 'admin', 'professions', 'attendance', 'release-notes', 'lineups']) {
    await visit(name);
    if (['events', 'members', 'lineups', 'magament'].includes(name)) await shot('page-' + name);
  }
  const download = async (style, mode) => {
    await page.getByLabel('排表圖片佈景').selectOption(style);
    assert.equal(await page.getByLabel('排表圖片格式').count(), 0);
    const done = page.waitForEvent('download');
    await page.getByRole('button', { name: '下載 JPG' }).click();
    const file = await done;
    assert.equal(await file.failure(), null);
    assert.equal(await page.getByText(/排表圖片下載失敗/).count(), 0);
    await page.getByText('已下載 JPG，內容為目前排表。', { exact: true }).waitFor({ state: 'attached' });
    assert.equal(file.suggestedFilename().includes('聖誕'), style !== 'normal');
    assert.ok(file.suggestedFilename().endsWith('.jpg'));
    await file.saveAs(path.join(output, `download-${page.viewportSize().width}-${mode}-${style}.jpg`));
    console.log('PASS browser download', file.suggestedFilename());
  };
  for (const width of [1440, 768, 390]) {
    await page.setViewportSize({ width, height: 900 });
    for (const mode of ['normal', 'focus']) {
      if (mode === 'focus') await page.getByText('專注排表', { exact: true }).click();
      for (const style of ['auto', 'normal', 'christmas']) await download(style, mode);
      if (mode === 'focus') await page.locator('#exit-lineup-focus').click();
    }
  }
  await page.setViewportSize({ width: 1440, height: 1060 });
  await visit('lottery');
  await shot('page-lottery');
  for (const [mode, reduced] of [['轉盤', false], ['轉盤', true], ['賽馬', true]]) {
    await page.emulateMedia({ reducedMotion: reduced ? 'reduce' : 'no-preference' });
    await page.locator('.mode-card').filter({ hasText: mode }).click();
    if (!reduced) await shot('wheel-idle');
    const result = page.waitForResponse(r => r.url().endsWith('/lottery/draws'));
    await page.locator('.stage-head button').click();
    const data = await (await result).json();
    if (!reduced) {
      await page.waitForTimeout(2800);
      await shot('wheel-spin');
      await page.waitForSelector('.slice-winner', { timeout: 26000 });
      await shot('wheel-stop');
    }
    assert.equal(await page.locator('.result-name').innerText(), data.draw.winner);
    if (reduced) assert.equal(await page.locator('.confetti').count(), 0);
    else {
      await page.waitForTimeout(600);
      await shot('wheel-result');
    }
    await page.locator('.result-card button').click();
    await page.locator('.result-card').waitFor({ state: 'hidden' });
    console.log('PASS', mode, { reduced, winner: data.draw.winner });
  }
  const winners = (await repository.getLottery()).lottery.prizes.map(prize => prize.winner);
  assert.ok(winners.every(Boolean));
  assert.equal(new Set(winners).size, 3);
  await page.setViewportSize({ width: 390, height: 844 });
  for (const name of ['members', 'events', 'inner-power', 'lineups', 'magament', 'lottery']) {
    await visit(name);
    await shot('mobile-' + name);
  }
  assert.deepEqual(errors, []);
  console.log('PASS three distinct stored winners, no browser errors');
} finally {
  await browser?.close();
  if (runtime) await runtime.shutdown();
  else await repository.close();
}
