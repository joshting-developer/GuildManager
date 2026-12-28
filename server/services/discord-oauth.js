import { createHash, randomBytes } from 'node:crypto';

export const oauthLifetime = 600;
const random = () => randomBytes(32).toString('base64url');

export function createDiscordOAuth(origin, env = process.env, fetchImpl = fetch) {
  const clientId = env.DISCORD_CLIENT_ID;
  const secret = env.DISCORD_CLIENT_SECRET;
  if (!clientId?.trim() || !secret?.trim()) return null;
  const redirectUri = origin + '/api/auth/discord/callback';

  async function discord(path, options) {
    const result = await fetchImpl('https://discord.com/api' + path, {
      ...options, redirect: 'error', signal: AbortSignal.timeout(8000),
    });
    if (!result.ok) throw new Error('Discord authorization failed');
    return result.json();
  }

  return {
    start(now) {
      const state = random(), verifier = random();
      const params = new URLSearchParams({
        client_id: clientId, redirect_uri: redirectUri, response_type: 'code', scope: 'identify',
        state, code_challenge_method: 'S256',
        code_challenge: createHash('sha256').update(verifier).digest('base64url'),
      });
      return { cookie: [now, state, verifier].join('.'), url: 'https://discord.com/oauth2/authorize?' + params };
    },
    async identify(query, cookie, now) {
      const [started, state, verifier] = (cookie || '').split('.');
      if (!/^\d+$/.test(started) || now < Number(started) || now - Number(started) >= oauthLifetime * 1000 ||
          !state || state !== query.state || !verifier || query.error || typeof query.code !== 'string' || !query.code ||
          (query.iss !== undefined && query.iss !== 'https://discord.com')) throw new Error('Invalid callback');
      const token = await discord('/oauth2/token', {
        method: 'POST',
        body: new URLSearchParams({
          grant_type: 'authorization_code', client_id: clientId, client_secret: secret,
          redirect_uri: redirectUri, code: query.code, code_verifier: verifier,
        }),
      });
      if (!token.access_token) throw new Error('Missing token');
      const user = await discord('/v10/users/@me', { headers: { Authorization: 'Bearer ' + token.access_token } });
      if (typeof user.id !== 'string' || !/^\d{1,20}$/.test(user.id) ||
          typeof user.username !== 'string' || !user.username || user.username.length > 64)
        throw new Error('Invalid Discord identity');
      return { id: user.id, username: user.username };
    },
  };
}
