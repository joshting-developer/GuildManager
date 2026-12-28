import { createDiscordOAuth, oauthLifetime } from './services/discord-oauth.js';
import { AuthError, SESSION_SECONDS, csrfToken } from './mysql/auth-repository.js';

const COOKIE_NAME = 'guild_session';
function readToken(request, name = COOKIE_NAME) {
  const cookies = (request.get('Cookie') || '').split(';').map((value) => value.trim());
  const matches = cookies.filter((value) => value.startsWith(`${name}=`));
  return matches.length === 1 ? matches[0].slice(name.length + 1) : null;
}
function cookieOptions(secure) {
  return {
    httpOnly: true,
    sameSite: 'lax',
    secure,
    path: '/api',
  };
}
function battleReadRequest(request) {
  return (
    request.method === 'GET' &&
    (/^\/battle-records(?:\/[^/]+(?:\/attachments\/(?:csv|image)|\/team-analysis)?)?$/.test(request.path) ||
      /^\/members\/[^/]+\/battle-records$/.test(request.path))
  );
}
// Members may join the shared draw; editing the lists and clearing winners stay with managers.
function lotteryMemberRequest(request) {
  return (
    (request.method === 'GET' && request.path === '/lottery') ||
    (request.method === 'POST' && request.path === '/lottery/draws')
  );
}
function memberManagementRequest(request) {
  if (request.path === '/members') return ['GET', 'POST'].includes(request.method);
  if (['/members/import', '/members/import/preview'].includes(request.path))
    return request.method === 'POST';
  return /^\/members\/[^/]+$/.test(request.path) && request.method === 'PATCH';
}
async function publicRequest(request, repository) {
  const path = request.path;
  if (
    request.method === 'GET' &&
    ['/health', '/auth/session', '/events', '/professions', '/platform-settings', '/videos/browser', '/videos/choices'].includes(path)
  )
    return true;
  if (request.method === 'POST' && ['/auth/login', '/auth/member-login'].includes(path))
    return true;
  if (request.method === 'GET' && /^\/events\/[^/]+$/.test(path)) return true;
  const participation = path.match(
    /^\/events\/([^/]+)\/(participation|participation-members|participation-form|video-form|video-names|registrations(?:\/[^/]+)?|videos)$/,
  );
  if (!participation) return false;
  // Video reads are public; the HTTP handler selects fields using the current session.
  const allowed =
    participation[2] === 'videos'
      ? ['GET', 'POST']
      : participation[2] === 'participation'
        ? ['GET', 'POST', 'PATCH']
        : ['participation-members', 'participation-form', 'video-form', 'video-names'].includes(participation[2])
          ? ['GET']
          : participation[2] === 'registrations'
            ? ['POST']
            : ['DELETE'];
  if (!allowed.includes(request.method)) return false;
  request.participationAccess = true;
  let eventId;
  try {
    eventId = decodeURIComponent(participation[1]);
  } catch {
    throw new AuthError(422, 'INVALID_EVENT', '場次資料格式不正確');
  }
  const requiresLogin = await repository.participationRequiresLogin(eventId);
  request.participationLoginRequired = requiresLogin;
  // All battle calendar operations are public; authenticated writes still require CSRF.
  return !requiresLogin && (!request.auth || request.method === 'GET');
}

export function installAuth(app, repository, { discordOAuth, origin, now = Date.now, secureCookies = process.env.NODE_ENV === 'production' } = {}) {
  const failures = new Map();
  function countAttempt(key) {
    for (const [ip, value] of failures) if (value.until <= now()) failures.delete(ip);
    const previous = failures.get(key);
    if (previous?.count >= 10)
      throw new AuthError(429, 'LOGIN_LIMIT', '嘗試次數過多, 請於 5 分鐘後再登入');
    // Count before awaiting verification so parallel requests cannot bypass the limit.
    const attempt = previous || { count: 0, until: now() + 5 * 60 * 1000 };
    attempt.count += 1;
    failures.set(key, attempt);
  }
  const stateCookie = 'guild_discord_oauth';
  const options = cookieOptions(secureCookies);
  function setSession(response, token) {
    response.cookie(COOKIE_NAME, token, { ...options, maxAge: SESSION_SECONDS * 1000 });
  }
  async function provider() {
    return discordOAuth || createDiscordOAuth(origin, await repository.getDiscordOAuthCredentials());
  }
  app.get('/api/auth/discord/start', async (_request, response) => {
    const oauth = await provider();
    if (!oauth) return response.redirect('/?discord=failed');
    const { cookie, url } = oauth.start(now());
    response.cookie(stateCookie, cookie, { ...options, maxAge: oauthLifetime * 1000 }).redirect(url);
  });
  app.get('/api/auth/discord/callback', async (request, response) => {
    response.clearCookie(stateCookie, options).set('Referrer-Policy', 'no-referrer');
    try {
      const key = 'discord:' + request.ip;
      countAttempt(key);
      const oauth = await provider();
      if (!oauth) return response.redirect('/?discord=failed');
      const identity = await oauth.identify(request.query, readToken(request, stateCookie), now());
      const session = await repository.authenticateDiscord(identity);
      await repository.revokeSession(readToken(request));
      failures.delete(key);
      setSession(response, session.token);
      response.redirect('/');
    } catch {
      response.redirect('/?discord=failed');
    }
  });
  app.use('/api', async (request, response, next) => {
    response.set('Cache-Control', 'no-store');
    request.sessionToken = readToken(request);
    const session = await repository.getSession(request.sessionToken, { includeApplicant: true });
    // An applicant must remain anonymous to every existing route, including public writes.
    request.auth = session?.user ? session : null;
    request.applicant = session?.applicant;
    if (request.applicant && ['/auth/discord/choices', '/auth/discord/apply', '/auth/logout'].includes(request.path)) {
      if (request.method !== 'GET' && request.get('X-CSRF-Token') !== csrfToken(request.sessionToken))
        throw new AuthError(403, 'CSRF_INVALID', '登入驗證已變更, 請重新整理後再試');
      return next();
    }
    if (await publicRequest(request, repository)) return next();
    if (!request.auth)
      return next(
        new AuthError(
          401,
          'AUTH_REQUIRED',
          request.participationLoginRequired
            ? '請先登入帳號後再報名或請假'
            : '請先登入後再使用此功能',
        ),
      );
    if (
      request.auth.user.role === 'member' &&
      request.path !== '/auth/logout' &&
      !request.participationAccess &&
      request.path !== '/calendar/members' &&
      !/^\/inner-power\/(?:members|(?:attack\/)?members\/[^/]+\/configs(?:\/[^/]+)?)$/i.test(request.path) &&
      !battleReadRequest(request) &&
      !lotteryMemberRequest(request) &&
      !memberManagementRequest(request)
    )
      return next(
        new AuthError(
          403,
          'MANAGEMENT_REQUIRED',
          'member 登入可使用行事曆、成員清單、戰績閱覽與抽獎，其他管理操作需要管理者帳號',
        ),
      );
    // Express matches routes without case sensitivity; the authorization guard must agree.
    if (request.path.toLowerCase().startsWith('/admin') && request.auth.user.role !== 'admin')
      return next(new AuthError(403, 'ADMIN_REQUIRED', '只有 admin 可以管理帳號'));
    if (
      ['POST', 'PATCH', 'DELETE'].includes(request.method) &&
      request.get('X-CSRF-Token') !== csrfToken(request.sessionToken)
    ) {
      return next(new AuthError(403, 'CSRF_INVALID', '登入驗證已變更, 請重新整理後再試'));
    }
    next();
  });
  app.get('/api/auth/session', async (request, response) => {
    const session = request.auth;
    const enabled = !!discordOAuth || (await repository.getDiscordOAuthSettings()).configured;
    response.json({
      user: session?.user || null,
      ...(enabled && { discordEnabled: true }),
      ...(session && { expiresAt: new Date(session.expiresAt).toISOString() }),
      ...(request.applicant && { applicant: request.applicant }),
      ...((session || request.applicant) && { csrfToken: csrfToken(request.sessionToken) }),
    });
  });
  const login = (memberLogin) => async (request, response) => {
    const key = request.ip;
    countAttempt(key);
    const session = await (memberLogin
      ? repository.authenticateMember(request.body)
      : repository.authenticate(request.body));
    failures.delete(key);
    await repository.revokeSession(request.sessionToken);
    setSession(response, session.token);
    response.json({
      user: session.user,
      expiresAt: new Date(session.expiresAt).toISOString(),
      csrfToken: csrfToken(session.token),
    });
  };
  app.post('/api/auth/login', login(false));
  app.post('/api/auth/member-login', login(true));
  app.post('/api/auth/logout', async (request, response) => {
    await repository.revokeSession(request.sessionToken);
    response.clearCookie(COOKIE_NAME, cookieOptions(secureCookies)).json({ user: null });
  });
}
