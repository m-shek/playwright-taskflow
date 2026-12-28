import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import type { APIRequestContext } from '@playwright/test';
import { test, expect } from '../../playwright-utils/fixtures';
import { decodeJwt, forgeJwt, tokenFromLink } from '../../playwright-utils/api-client';
import { buildUser, uniqueId } from '../../playwright-utils/test-data';

// Stage 3 of requirements-v2: sessions as JWT, login throttling, password change and reset.
// The planted variants of these rules have their own detectors in tests/bugs (SEC-10a..d, SEC-11a/b).

const me = (request: APIRequestContext, token: string) =>
  request.get('/api/me', { headers: { Authorization: `Bearer ${token}` } });

test.describe('Sessions: JWT (FR-21.2, FR-21.3)', () => {
  test('the token is an HS256 JWT for this user that lives 8 hours', async ({ freshUser: { api } }) => {
    const { header, claims } = decodeJwt(api.authToken!);

    expect(header).toEqual({ alg: 'HS256', typ: 'JWT' });
    expect(claims.sub).toBe(await api.myId());
    expect(claims.jti).toEqual(expect.any(String));
    expect(Number(claims.exp) - Number(claims.iat)).toBe(8 * 60 * 60);
  });

  test('every login starts a separate session', async ({ freshUser: { user, api } }) => {
    const second = (await (await api.login(user.email, user.password)).json()).token;

    expect(decodeJwt(second).claims.jti).not.toBe(decodeJwt(api.authToken!).claims.jti);
  });

  test('a token whose claims were edited is rejected', async ({ freshUser: { api }, request }) => {
    const [head, , signature] = api.authToken!.split('.');
    const { claims } = decodeJwt(api.authToken!);
    // Push the expiry a year ahead and keep the original signature.
    const edited = Buffer.from(JSON.stringify({ ...claims, exp: Number(claims.exp) + 365 * 86400 })).toString('base64url');

    expect((await me(request, `${head}.${edited}.${signature}`)).status()).toBe(401);
  });

  for (const alg of ['RS256', 'HS512', 'hs256', 'None', 'NONE']) {
    test(`a token with alg "${alg}" is rejected`, async ({ freshUser: { api }, request }) => {
      const [, body, signature] = api.authToken!.split('.');
      const head = Buffer.from(JSON.stringify({ alg, typ: 'JWT' })).toString('base64url');

      expect((await me(request, `${head}.${body}.${signature}`)).status()).toBe(401);
    });
  }

  const malformed = {
    'two parts': 'abc.def',
    'four parts': 'a.b.c.d',
    'parts that are not JSON': 'bm90IGpzb24.bm90IGpzb24.sig',
    'claims that are an array': `${Buffer.from('{"alg":"HS256"}').toString('base64url')}.${Buffer.from('[1]').toString('base64url')}.sig`,
    'an empty token': '',
    'the old 48-character format': '0'.repeat(48),
  };
  for (const [name, token] of Object.entries(malformed)) {
    test(`${name} gives 401, not a server error`, async ({ request }) => {
      expect((await me(request, token)).status()).toBe(401);
    });
  }

  test('logout revokes the JWT before it expires', async ({ freshUser: { api } }) => {
    expect((await api.logout()).status()).toBe(204);

    expect((await api.me()).status()).toBe(401);
  });
});

test.describe('Login throttling (FR-21.1)', () => {
  test('a locked account is refused even with the right password, with Retry-After', async ({ freshUser: { user, api } }) => {
    for (let attempt = 1; attempt <= 5; attempt++) {
      expect((await api.login(user.email, `Wrong-${attempt}`)).status()).toBe(401);
    }

    const locked = await api.login(user.email, user.password);

    expect(locked.status()).toBe(429);
    expect(Number(locked.headers()['retry-after'])).toBeGreaterThan(14 * 60);
    expect(Number(locked.headers()['retry-after'])).toBeLessThanOrEqual(15 * 60);
  });

  test('a successful login resets the count', async ({ freshUser: { user, api } }) => {
    for (const round of [1, 2]) {
      for (let attempt = 1; attempt <= 4; attempt++) {
        expect((await api.login(user.email, `Wrong-${round}-${attempt}`)).status()).toBe(401);
      }
      expect((await api.login(user.email, user.password)).status(), `round ${round}`).toBe(200);
    }
  });

  test('the lock applies to one account, not to everyone behind the same address', async ({
    freshUser: { user, api },
    anonApi,
  }) => {
    for (let attempt = 1; attempt <= 6; attempt++) await api.login(user.email, `Wrong-${attempt}`);
    const neighbour = buildUser();
    expect((await anonApi.register(neighbour)).status()).toBe(201);

    expect((await anonApi.login(neighbour.email, neighbour.password)).status()).toBe(200);
  });

  test('unknown e-mails are throttled the same way, so the lock does not reveal accounts', async ({ anonApi }) => {
    const email = `ghost-${uniqueId()}@example.test`;
    const statuses: number[] = [];
    for (let attempt = 1; attempt <= 6; attempt++) statuses.push((await anonApi.login(email, `Guess-${attempt}`)).status());

    expect(statuses).toEqual([401, 401, 401, 401, 401, 429]);
  });

  test('the e-mail is normalised before counting, so case and spaces do not bypass the lock', async ({
    freshUser: { user, api },
  }) => {
    const variants = [user.email, user.email.toUpperCase(), ` ${user.email} `, user.email, user.email.toUpperCase()];
    for (const [i, email] of variants.entries()) await api.login(email, `Wrong-${i}`);

    expect((await api.login(` ${user.email.toUpperCase()}`, 'Wrong-6')).status()).toBe(429);
  });
});

test.describe('Password change (FR-13.2)', () => {
  test('requires the current password', async ({ freshUser: { user, api } }) => {
    const response = await api.changePassword('Not-my-password-1', 'Brand-new-pass-1');

    expect(response.status()).toBe(403);
    expect((await response.json()).error.field).toBe('currentPassword');
    expect((await api.login(user.email, user.password)).status()).toBe(200);
  });

  for (const [name, value] of Object.entries({ 'too short': 'Short-1', 'too long': 'x'.repeat(65), 'not text': 12345678 })) {
    test(`rejects a new password that is ${name}`, async ({ freshUser: { user, api } }) => {
      const response = await api.changePassword(user.password, value);

      expect(response.status()).toBe(422);
      expect((await response.json()).error.field).toBe('newPassword');
    });
  }

  test('switches the password and keeps the session that made the change', async ({ freshUser: { user, api } }) => {
    expect((await api.changePassword(user.password, 'Brand-new-pass-1')).status()).toBe(204);

    expect((await api.me()).status()).toBe(200);
    expect((await api.login(user.email, user.password)).status()).toBe(401);
    expect((await api.login(user.email, 'Brand-new-pass-1')).status()).toBe(200);
  });

  test('needs a session', async ({ anonApi }) => {
    expect((await anonApi.changePassword('a', 'Brand-new-pass-1')).status()).toBe(401);
  });
});

test.describe('Password reset (FR-19)', () => {
  test('sends a one-time link that is valid for 30 minutes and keeps the token out of the query', { tag: '@FR-19.2' }, async ({
    freshUser: { user, api },
    baseURL,
  }) => {
    expect((await api.requestReset(user.email.toUpperCase())).status()).toBe(202);
    const [mail] = await api.outbox(user.email);

    expect(mail.to).toBe(user.email);
    // FR-19.5: an absolute link to APP_URL, which the test server sets to the address the tests use.
    expect(mail.link.startsWith(`${new URL(baseURL!).origin}/reset.html#token=`), mail.link).toBe(true);
    expect(mail.link).toMatch(/\/reset\.html#token=[\w-]{43}$/);
    expect(Date.parse(mail.expiresAt) - Date.parse(mail.sentAt)).toBe(30 * 60_000);
  });

  test('sets the new password and signs out every session', { tag: '@FR-19.2' }, async ({ freshUser: { user, api } }) => {
    const token = await api.resetToken(user.email);

    expect((await api.confirmReset(token, 'Reset-pass-123')).status()).toBe(204);

    expect((await api.me()).status(), 'the old session').toBe(401);
    expect((await api.login(user.email, user.password)).status()).toBe(401);
    expect((await api.login(user.email, 'Reset-pass-123')).status()).toBe(200);
  });

  test('a rejected new password does not use up the link', async ({ freshUser: { user, api } }) => {
    const token = await api.resetToken(user.email);

    const weak = await api.confirmReset(token, 'short');
    expect(weak.status()).toBe(422);
    expect((await weak.json()).error.field).toBe('password');

    expect((await api.confirmReset(token, 'Reset-pass-123')).status()).toBe(204);
  });

  test('a newer reset makes older links useless once it is used', async ({ freshUser: { user, api } }) => {
    const older = await api.resetToken(user.email);
    const newer = await api.resetToken(user.email);
    expect(newer).not.toBe(older);

    expect((await api.confirmReset(newer, 'Reset-pass-123')).status()).toBe(204);

    expect((await api.confirmReset(older, 'Reset-pass-456')).status()).toBe(400);
  });

  for (const [name, token] of Object.entries({ 'a made-up token': 'x'.repeat(43), 'an empty token': '', 'a number': 42 })) {
    test(`${name} is refused with 400`, { tag: '@FR-19.3' }, async ({ anonApi }) => {
      const response = await anonApi.confirmReset(token, 'Reset-pass-123');

      expect(response.status()).toBe(400);
      expect((await response.json()).error.field).toBe('token');
    });
  }

  test('[FR-19.4] an account gets at most 3 live links; more requests answer 202 but send nothing', async ({ freshUser: { user, api } }) => {
    for (let n = 0; n < 5; n++) expect((await api.requestReset(user.email)).status()).toBe(202);

    expect(await api.outbox(user.email)).toHaveLength(3);
  });

  test('[FR-19.4] using a link frees the slots, so the owner can ask for a new one', async ({ freshUser: { user, api } }) => {
    for (let n = 0; n < 3; n++) await api.requestReset(user.email);
    const [newest] = await api.outbox(user.email);
    expect((await api.confirmReset(tokenFromLink(newest.link), 'Reset-pass-123')).status()).toBe(204);

    expect((await api.requestReset(user.email)).status()).toBe(202);
    expect(await api.outbox(user.email)).toHaveLength(4);
  });

  test('an invalid e-mail is a validation error, not a silent 202', async ({ anonApi }) => {
    expect((await anonApi.requestReset('not-an-email')).status()).toBe(422);
  });

  test('a reset lifts the login lock', async ({ freshUser: { user, api } }) => {
    for (let attempt = 1; attempt <= 5; attempt++) await api.login(user.email, `Wrong-${attempt}`);
    expect((await api.login(user.email, user.password)).status()).toBe(429);

    await api.confirmReset(await api.resetToken(user.email), 'Reset-pass-123');

    expect((await api.login(user.email, 'Reset-pass-123')).status()).toBe(200);
  });

  test('a reset token does not work as a session token', async ({ freshUser: { user, api }, request }) => {
    const token = await api.resetToken(user.email);

    expect((await me(request, token)).status()).toBe(401);
  });
});

// A separately started server: its signing key and settings are known to the test.
async function startServer(env: Record<string, string>): Promise<{ url: string; stop: () => void }> {
  const server = fileURLToPath(new URL('../../app/server.js', import.meta.url));
  const child = spawn(process.execPath, [server], {
    env: { ...process.env, BUGS: '', DEV_OUTBOX: '', JWT_SECRET: '', DB_PATH: ':memory:', HOST: '127.0.0.1', ...env, PORT: '0' },
  });
  const port = await new Promise<string>((resolve, reject) => {
    let out = '';
    child.stdout.on('data', (chunk) => {
      out += chunk;
      const match = out.match(/running at http:\/\/[^:]+:(\d+)/);
      if (match) resolve(match[1]);
    });
    child.once('exit', (code) => reject(new Error(`server exited (${code})`)));
  });
  return { url: `http://127.0.0.1:${port}`, stop: () => child.kill() };
}

test.describe('With a known server configuration', () => {
  test('[FR-21.3] an expired token is rejected although its signature and session are valid', async ({ playwright }) => {
    const key = `test-key-${uniqueId()}`;
    const server = await startServer({ JWT_SECRET: key });
    const request = await playwright.request.newContext({ baseURL: server.url });
    try {
      const user = buildUser();
      expect((await request.post('/api/users', { data: user })).status()).toBe(201);
      const { token } = await (await request.post('/api/login', { data: user })).json();
      const { header, claims } = decodeJwt(token);
      const now = Math.floor(Date.now() / 1000);
      // FR-21.2: the server signs with the key from JWT_SECRET.
      expect(forgeJwt(header, claims, key)).toBe(token);

      // Control: re-signing with the configured key and a future expiry is accepted,
      // so the 401 below can only come from the expiry.
      const fresh = forgeJwt(header, { ...claims, exp: now + 60 }, key);
      expect((await me(request, fresh)).status()).toBe(200);
      const expired = forgeJwt(header, { ...claims, exp: now - 1 }, key);
      expect((await me(request, expired)).status()).toBe(401);
    } finally {
      await request.dispose();
      server.stop();
    }
  });

  test('[FR-19.2] the outbox does not exist unless DEV_OUTBOX=1', async ({ playwright }) => {
    const server = await startServer({});
    const request = await playwright.request.newContext({ baseURL: server.url });
    try {
      // Indistinguishable from a route that never existed (anonymous callers get 401 for both).
      const outbox = await fetch(`${server.url}/api/dev/outbox`);
      const madeUp = await fetch(`${server.url}/api/dev/no-such-route`);
      expect({ status: outbox.status, body: await outbox.text() }).toEqual({ status: madeUp.status, body: await madeUp.text() });
      expect(outbox.status).not.toBe(200);
      const user = buildUser();
      expect((await request.post('/api/users', { data: user })).status()).toBe(201);
      const { token } = await (await request.post('/api/login', { data: user })).json();
      expect((await request.post('/api/password-reset', { data: { email: user.email } })).status()).toBe(202);
      // An accidentally authenticated outbox would also pass the anonymous checks above.
      const authenticated = await request.get('/api/dev/outbox', { headers: { Authorization: `Bearer ${token}` } });
      expect(authenticated.status()).toBe(404);
      expect(await authenticated.json()).toEqual({ error: { message: 'Not found' } });
    } finally {
      await request.dispose();
      server.stop();
    }
  });
});
