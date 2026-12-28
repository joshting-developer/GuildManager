import test from 'node:test';
import assert from 'node:assert/strict';
import { createDiscordOAuth } from '../../server/services/discord-oauth.js';
import { withApp } from '../helpers/mysql-app.js';
import { repositoryDatabase } from '../helpers/mysql-repository.js';

const image = { mimeType: 'image/png', base64: 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=' };
const person = { uid: '007', name: '測試角色', primaryProfessionId: 1, isInGuild: true, isInClub: false };
const queue = '/admin/discord-applications';
const apply = '/auth/discord/apply';
const origin = 'https://example.test';
const env = { DISCORD_CLIENT_ID: '123', DISCORD_CLIENT_SECRET: 'test-only' };

test('Discord OAuth checks state, expiry, PKCE and uses only the identity from Discord', async () => {
  const requests = [];
  const oauth = createDiscordOAuth(origin, env, async (url, options) => {
    requests.push({ url, options });
    return Response.json(url.endsWith('token') ? { access_token: 'test' } : { id: '123', username: 'test', email: 'ignored' });
  });
  const { cookie, url } = oauth.start(100);
  const params = new URL(url).searchParams;
  const query = { code: 'hello', state: params.get('state') };
  assert.equal(params.get('scope'), 'identify');
  assert.equal(params.get('redirect_uri'), origin + '/api/auth/discord/callback');
  await assert.rejects(oauth.identify(query, null, 100));
  await assert.rejects(oauth.identify(query, cookie, 600100));
  await assert.rejects(oauth.identify({ ...query, state: 'wrong' }, cookie, 100));
  assert.equal(requests.length, 0);
  assert.deepEqual(await oauth.identify(query, cookie, 101), { id: '123', username: 'test' });
  assert.equal(requests[0].url, 'https://discord.com/api/oauth2/token');
  assert.equal(requests[1].url, 'https://discord.com/api/v10/users/@me');
  assert.equal(requests[0].options.body.get('code_verifier'), cookie.split('.')[2]);
  assert.equal(requests[1].options.headers.Authorization, 'Bearer test');
});

async function login(app, id) {
  const { token } = await app.repository.authenticateDiscord({ id, username: 'guest' + id });
  const Cookie = 'guild_session=' + token;
  const session = await (await app.request('/auth/session', 'GET', undefined, { Cookie })).json();
  const request = (path, method, body) => app.request(path, method, body, { Cookie, 'X-CSRF-Token': session.csrfToken });
  return { request, session, Cookie };
}

test('Discord applicants stay anonymous, resubmit after rejection and only admin can see pending proofs', async () => withApp(async app => {
  const admin = await app.admin();
  await app.repository.addMember(person);
  const guest = await login(app, '111');
  assert.equal(guest.session.user, null);
  assert.equal(guest.session.applicant.status, 'new');
  assert.equal((await guest.request('/members')).status, 401);
  assert.equal((await guest.request(queue)).status, 401);
  assert.equal((await app.request(apply, 'POST', { uid: '007', image }, { Cookie: guest.Cookie })).status, 403);
  assert.equal((await guest.request(apply, 'POST', { uid: '007' })).status, 422);
  assert.equal((await guest.request(apply, 'POST', { uid: '007', image: { ...image, mimeType: 'image/jpeg' } })).status, 422);
  assert.equal((await guest.request(apply, 'POST', { uid: 'missing', image })).status, 409);
  assert.equal((await guest.request('/auth/discord/choices?source=club')).status, 200);
  const choices = await (await guest.request('/auth/discord/choices?source=guild')).json();
  assert.deepEqual(choices.members.map(m => m.uid), ['007']);
  const submit = () => guest.request(apply, 'POST', { uid: '007', image, discordId: '222', status: 'approved' });
  assert.equal((await submit()).status, 200);
  assert.equal((await submit()).status, 200);
  assert.equal((await guest.request('/members')).status, 401);
  const pending = async () => (await (await admin.request(queue)).json()).applications;
  const [first] = await pending();
  assert.equal(first.discordId, '111');
  assert.ok(!Object.hasOwn(first, 'proof_file_id'));
  const path = queue + '/' + first.id;
  const manager = { username: 'manager', password: 'test-password' };
  await app.repository.createManager(admin.session.user.id, manager);
  const staff = await app.login(manager);
  assert.equal((await staff.request(path + '/proof')).status, 403);
  assert.equal((await guest.request(path + '/proof')).status, 401);
  const db = repositoryDatabase(app.repository);
  await db.query("UPDATE file_metadata SET created_at='2026-01-01T00:00:00.000Z'");
  assert.equal((await app.repository.cleanupStagedFiles()).removed, 0);
  const proof = await admin.request(path + '/proof');
  assert.equal(proof.headers.get('content-type'), 'image/png');
  assert.equal(Buffer.from(await proof.arrayBuffer()).toString('base64'), image.base64);
  const decision = { uid: person.uid, status: 'approved' };
  assert.equal((await app.request(path, 'PATCH', decision, { Cookie: admin.headers.Cookie })).status, 403);
  assert.equal((await admin.request(path, 'PATCH', { ...decision, status: 'rejected' })).status, 200);
  assert.equal((await admin.request(path + '/proof')).status, 409);
  assert.equal((await app.repository.cleanupStagedFiles()).removed, 1);
  assert.equal((await (await guest.request('/auth/session')).json()).applicant.status, 'rejected');
  assert.equal((await submit()).status, 200);
  assert.equal((await admin.request(path, 'PATCH', decision)).status, 409);
  const [latest] = await pending();
  assert.notEqual(latest.id, first.id);
  assert.equal((await admin.request(queue + '/' + latest.id, 'PATCH', decision)).status, 200);
  assert.equal((await guest.request('/members')).status, 200);
  assert.equal((await guest.request(queue)).status, 403);
  assert.equal((await guest.request('/auth/logout', 'POST', {})).status, 200);
  assert.equal((await guest.request('/members')).status, 401);
  const member = await login(app, '111');
  assert.equal(member.session.user.role, 'member');
  assert.equal(member.session.user.memberUid, '007');
  await app.repository.maintainMember('007', { newUid: '008', name: person.name, primaryProfessionId: 1, secondaryProfessionId: null, revision: 1, requestId: 'edit' });
  assert.equal((await (await member.request('/auth/session')).json()).user.memberUid, '008');
  await app.repository.removeMember('008', (await app.repository.getMember('008')).revision);
  assert.equal((await member.request('/members')).status, 401);
  app.advance(8 * 60 * 60 * 1000);
  assert.deepEqual(await (await member.request('/auth/session')).json(), { user: null });
}));

test('Discord name search is bounded and competing approvals grant only one member session', async () => withApp(async app => {
  const admin = await app.admin();
  await app.repository.addMember(person);
  const db = repositoryDatabase(app.repository);
  for (let i = 0; i < 55; i++) await db.query(`INSERT INTO members(uid,name,primary_profession_id,primary_profession,joined_at,updated_at)
    VALUES (?,?,1,'測試','2026-01-01','2026-01-01')`, ['u' + i, '名字' + i]);
  const guests = await Promise.all(['123','456'].map(id => login(app, id)));
  const choices = async search => (await (await guests[0].request('/auth/discord/choices?source=guild&search=' + search)).json());
  assert.equal((await choices('')).members.length, 50);
  assert.deepEqual((await choices('名字54')).members.map(m => m.uid), ['u54']);
  await db.query("UPDATE members SET secondary_profession_id=2 WHERE uid='u54'");
  const byJob = query => guests[0].request('/auth/discord/choices?source=guild&professionId=' + query);
  assert.deepEqual((await (await byJob('2')).json()).members.map(m => m.uid), ['u54']);
  assert.deepEqual((await (await byJob('1&search=名字54')).json()).members.map(m => m.uid), ['u54']);
  assert.deepEqual((await (await byJob('2&search=名字53')).json()).members, []);
  assert.equal((await byJob('1&professionId=2')).status, 422);
  assert.equal((await byJob('abc')).status, 422);
  for (const guest of guests) assert.equal((await guest.request(apply, 'POST', { uid: '007', image })).status, 200);
  const { applications } = await (await admin.request(queue)).json();
  const results = await Promise.all(applications.map(row => admin.request(queue + '/' + row.id, 'PATCH', { status: 'approved', uid: row.uid })));
  assert.deepEqual(results.map(r => r.status).sort(), [200, 409]);
  const access = await Promise.all(guests.map(guest => guest.request('/members')));
  assert.deepEqual(access.map(r => r.status).sort(), [200, 401]);
}));

test('only admins can unlink an approved Discord application, revoking all its sessions and freeing the UID', async () => withApp(async app => {
  const admin = await app.admin();
  await app.repository.addMember(person);
  const manager = { username: 'manager', password: 'test-password' };
  await app.repository.createManager(admin.session.user.id, manager);
  const staff = await app.login(manager);
  const approved = queue + '?status=approved';
  const list = async path => (await (await admin.request(path)).json()).applications;
  const first = await login(app, '111');
  const input = { uid: person.uid };
  await first.request(apply, 'POST', { ...input, image });
  const path = queue + '/' + (await list(queue))[0].id;
  assert.equal((await admin.request(path, 'DELETE', input)).status, 409);
  assert.deepEqual(await list(approved), []);
  assert.equal((await admin.request(path, 'PATCH', { ...input, status: 'approved' })).status, 200);
  const second = await login(app, '111');
  const other = await login(app, '222');
  assert.deepEqual((await list(approved)).map(row => row.discordId), ['111']);
  assert.equal((await staff.request(approved)).status, 403);
  assert.equal((await staff.request(path, 'DELETE', input)).status, 403);
  assert.equal((await first.request(path, 'DELETE', input)).status, 403);
  assert.equal((await app.request(path, 'DELETE', input, { Cookie: admin.headers.Cookie })).status, 403);
  assert.equal((await admin.request(path, 'DELETE', { uid: 'stale' })).status, 409);
  assert.equal((await first.request('/members')).status, 200);
  assert.equal((await admin.request(path, 'DELETE', input)).status, 200);
  assert.deepEqual(await list(approved), []);
  for (const session of [first, second]) {
    assert.equal((await session.request('/members')).status, 401);
    assert.deepEqual(await (await session.request('/auth/session')).json(), { user: null });
  }
  assert.equal((await login(app, '111')).session.applicant.status, 'new');
  assert.equal((await other.request(apply, 'POST', { ...input, image })).status, 200);
  const next = queue + '/' + (await list(queue))[0].id;
  await admin.request(next, 'PATCH', { ...input, status: 'approved' });
  assert.equal((await admin.request(path, 'DELETE', input)).status, 409);
  assert.equal((await other.request('/members')).status, 200);
}));

test('approved Discord list is admin-only, bounded and stable for identical submission times', async () => withApp(async app => {
  const admin = await app.admin();
  const db = repositoryDatabase(app.repository);
  for (let i = 0; i < 21; i++) {
    const id = String(100 + i);
    await db.query(`INSERT INTO members(uid,name,primary_profession_id,primary_profession,joined_at,updated_at)
      VALUES (?, ?, 1, '測試', '2026-01-01', '2026-01-01')`, [id, '測試' + id]);
    await db.query(`INSERT INTO discord_applications(discord_id,username,request_id,member_uid,status,submitted_at,reviewed_at)
      VALUES (?, ?, ?, ?, 'approved', '2026-01-01', '2026-01-02')`, [id, 'guest' + id, id, id]);
  }
  const path = queue + '?status=approved';
  const first = await (await admin.request(path)).json();
  const second = await (await admin.request(path + '&page=2')).json();
  assert.equal(first.applications.length, 20);
  assert.equal(first.hasMore, true);
  assert.equal(first.applications[19].uid, '119');
  assert.deepEqual(second.applications.map(row => row.uid), ['120']);
  assert.equal(second.hasMore, false);
  assert.equal((await admin.request(queue + '?status=rejected')).status, 422);
  assert.equal((await admin.request(path + '&page=0')).status, 422);
}));
