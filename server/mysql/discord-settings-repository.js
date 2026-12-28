import { DISCORD_WEBHOOK_SETTINGS, isDiscordWebhookUrl } from '../../src/domain/discord-notifications.js';
import { openDiscordSecret, sealDiscordSecret } from '../services/discord-secret.js';
import { PlatformSettingsError } from '../../src/domain/platform-settings.js';

export function createDiscordSettingsRepository(db, { env = process.env } = {}) {
  const effectiveUrl = (row) => row.url === null ? (env[DISCORD_WEBHOOK_SETTINGS[row.channel]] || '').trim() : row.url;
  async function getDiscordSettings() {
    const rows = await db.prepare('SELECT channel,url,revision FROM discord_settings ORDER BY channel').all();
    return { channels: rows.map(row => ({ channel: row.channel, revision: row.revision,
      configured: isDiscordWebhookUrl(effectiveUrl(row)) })) };
  }
  const envId = env.DISCORD_CLIENT_SECRET?.trim() && env.DISCORD_CLIENT_ID?.trim();
  // Revision zero inherits the old deployment settings. Explicit removal stays disabled.
  async function getDiscordOAuthSettings() {
    const row = await db.prepare('SELECT client_id,revision FROM discord_oauth_settings WHERE id=1').get();
    const clientId = row.revision === 0 ? envId : row.client_id;
    return { clientId: clientId || '', configured: !!clientId, revision: row.revision };
  }
  return {
    getDiscordOAuthSettings,
    async getDiscordOAuthCredentials() {
      const row = await db.prepare('SELECT client_id,encrypted_secret,revision FROM discord_oauth_settings WHERE id=1').get();
      if (row.revision === 0) return { DISCORD_CLIENT_ID: envId, DISCORD_CLIENT_SECRET: env.DISCORD_CLIENT_SECRET };
      if (!row.client_id) return {};
      return {
        DISCORD_CLIENT_ID: row.client_id,
        DISCORD_CLIENT_SECRET: openDiscordSecret(env, row.client_id, row.encrypted_secret),
      };
    },
    async saveDiscordOAuthSettings(input, { assertAccess }) {
      if (!Number.isSafeInteger(input?.revision) || input.revision < 0 ||
          typeof input.clientId !== 'string' || typeof input.clientSecret !== 'string')
        throw new PlatformSettingsError(422, 'INVALID_DISCORD_SETTINGS', '請重新載入 Discord 登入設定');
      const clientId = input.clientId.trim();
      const secret = input.clientSecret.trim();
      const remove = input.remove === true;
      if (remove ? clientId || secret : !/^\d{17,20}$/.test(clientId) || !/^[!-~]{16,256}$/.test(secret))
        throw new PlatformSettingsError(422, 'INVALID_DISCORD_SETTINGS', '請確認 Client ID 跟 Client Secret 格式');
      const encrypted = remove ? null : sealDiscordSecret(env, clientId, secret);
      return db.transaction(async () => {
        await assertAccess();
        const current = await db.prepare('SELECT revision FROM discord_oauth_settings WHERE id=1 FOR UPDATE').get();
        if (current.revision !== input.revision)
          throw new PlatformSettingsError(409, 'STALE_SETTINGS', 'Discord 登入設定已變更, 請重新載入');
        await db.prepare(`UPDATE discord_oauth_settings SET client_id=?,encrypted_secret=?,revision=revision+1 WHERE id=1`)
          .run(clientId || null, encrypted);
        return getDiscordOAuthSettings();
      });
    },
    getDiscordSettings,
    async getDiscordWebhooks() {
      const rows = await db.prepare('SELECT channel,url FROM discord_settings').all();
      return Object.fromEntries(rows.map(row => [row.channel, effectiveUrl(row)]));
    },
    async saveDiscordSettings(input, { assertAccess } = {}) {
      if (!input || !Object.hasOwn(DISCORD_WEBHOOK_SETTINGS, input.channel) ||
          typeof input.url !== 'string' || (input.url.trim() && !isDiscordWebhookUrl(input.url.trim())) ||
          !Number.isSafeInteger(input.revision) || input.revision < 0) {
        throw new PlatformSettingsError(422, 'INVALID_WEBHOOK', '請輸入有效的 Discord Webhook 網址');
      }
      return db.transaction(async () => {
        await assertAccess?.();
        const current = await db.prepare('SELECT url,revision FROM discord_settings WHERE channel=? FOR UPDATE').get(input.channel);
        if (current.revision !== input.revision) throw new PlatformSettingsError(409, 'STALE_SETTINGS', '通知設定已被修改，請重新載入後再儲存');
        const url = input.url.trim();
        if (current.url !== url) await db.prepare('UPDATE discord_settings SET url=?,revision=revision+1 WHERE channel=?').run(url, input.channel);
        return getDiscordSettings();
      });
    },
  };
}
