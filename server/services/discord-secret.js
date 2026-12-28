import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { PlatformSettingsError } from '../../src/domain/platform-settings.js';

function unavailable() {
  return new PlatformSettingsError(503, 'DISCORD_KEY_UNAVAILABLE', '無法使用 Discord 設定金鑰, 請檢查伺服器設定');
}

// Keep the key outside MySQL. Local Compose persists it across container rebuilds.
function settingsKey(env, create) {
  if (env.DISCORD_SETTINGS_KEY) {
    if (!/^[0-9a-f]{64}$/i.test(env.DISCORD_SETTINGS_KEY)) throw unavailable();
    return Buffer.from(env.DISCORD_SETTINGS_KEY, 'hex');
  }
  if (env.NODE_ENV === 'production') throw unavailable();
  const directory = '.local/discord';
  const path = directory + '/settings.key';
  try {
    if (create) {
      mkdirSync(directory, { recursive: true, mode: 0o700 });
      try { writeFileSync(path, randomBytes(32), { flag: 'wx', mode: 0o600 }); }
      catch (error) { if (error.code !== 'EEXIST') throw error; }
    }
    const key = readFileSync(path);
    if (key.length !== 32) throw unavailable();
    return key;
  } catch { throw unavailable(); }
}

export function sealDiscordSecret(env, clientId, secret) {
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', settingsKey(env, true), iv);
  cipher.setAAD(Buffer.from(clientId));
  const bytes = Buffer.concat([cipher.update(secret, 'utf8'), cipher.final()]);
  return Buffer.concat([iv, cipher.getAuthTag(), bytes]).toString('base64');
}

export function openDiscordSecret(env, clientId, sealed) {
  try {
    const bytes = Buffer.from(sealed, 'base64');
    const cipher = createDecipheriv('aes-256-gcm', settingsKey(env, false), bytes.subarray(0, 12));
    cipher.setAAD(Buffer.from(clientId));
    cipher.setAuthTag(bytes.subarray(12, 28));
    return Buffer.concat([cipher.update(bytes.subarray(28)), cipher.final()]).toString('utf8');
  } catch { throw unavailable(); }
}
