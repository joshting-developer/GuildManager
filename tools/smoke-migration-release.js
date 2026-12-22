import { setTimeout } from 'node:timers/promises';
import { spawnSync } from 'node:child_process';

const [mode, port, container, memberId] = process.argv.slice(2);
const origin = 'https://guild.example.test';
const base = 'http://127.0.0.1:' + port;
const credentials = { username: 'migration-admin', password: 'synthetic-migration-password' };

async function request(path, { body, headers = {} } = {}) {
  const response = await fetch(base + path, {
    method: body ? 'POST' : 'GET',
    headers: { Origin: origin, ...headers, ...(body && { 'Content-Type': 'application/json' }) },
    body: body && JSON.stringify(body),
    signal: AbortSignal.timeout(2500),
  });
  if (!response.ok) throw new Error(path + ' returned HTTP ' + response.status);
  return response;
}

async function ready() {
  for (let attempt = 0; attempt < 30; attempt += 1) {
    try {
      await request('/api/health');
      return;
    } catch {
      const inspection = spawnSync('docker', ['inspect', '--format', '{{.State.Running}}', container], { encoding: 'utf8' });
      if (inspection.status !== 0 || inspection.stdout.trim() !== 'true') {
        const logs = spawnSync('docker', ['logs', container], { encoding: 'utf8' });
        const code = (logs.stdout + logs.stderr).match(/"event":"startup_failed".*"code":"([A-Z_]+)"/)?.[1];
        if (code === 'MIGRATION_UNKNOWN_VERSION') {
          console.error('MIGRATION_UNKNOWN_VERSION: image refuses to start with the isolated migration ledger.');
          process.exitCode = 42;
          return;
        }
        throw new Error('API exited during startup' + (code ? ' (' + code + ')' : ''));
      }
      await setTimeout(1000);
    }
  }
  throw new Error('/api/health did not become ready');
}

async function members() {
  const login = await request('/api/auth/login', { body: credentials });
  const session = await login.json();
  const headers = { Cookie: login.headers.get('set-cookie').split(';')[0], 'X-CSRF-Token': session.csrfToken };
  if (mode === 'write') {
    const body = { uid: memberId, name: 'Migration Smoke', primaryProfessionId: 3,
      secondaryProfessionId: 1, isInGuild: true, isInClub: true };
    await request('/api/members', { headers, body });
  }
  const { members } = await (await request('/api/members', { headers })).json();
  if (!members.some(({ uid, name }) => uid === memberId && name === 'Migration Smoke')) {
    throw new Error('/api/members did not return the synthetic member written during validation');
  }
}

try {
  if (mode === 'ready') await ready();
  else await members();
} catch (error) {
  console.error('Migration API smoke failed: ' + error.message);
  process.exitCode = 1;
}
