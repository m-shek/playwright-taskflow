import { spawn } from 'node:child_process';
import { createHmac } from 'node:crypto';
import { once } from 'node:events';
import { request as httpRequest } from 'node:http';
import type { APIRequestContext } from '@playwright/test';
import { test, expect } from '../../playwright-utils/fixtures';
import { ApiClient, decodeJwt, forgeJwt } from '../../playwright-utils/api-client';
import { buildUser, uniqueId } from '../../playwright-utils/test-data';

// A private process with an IPC-controlled clock: no sleeps and no test-only API in the app.
const review = test.extend<{ clockServer: { api: ApiClient; request: APIRequestContext; key: string; setTime: (ms: number) => Promise<void> } }>({
  clockServer: async ({ playwright }, use) => {
    const key = `review-${uniqueId()}`;
    const source = `
      let now = 2000000000000;
      Date.now = () => now;
      process.on('message', (ms) => { now = ms; process.send(ms); });
      await import(${JSON.stringify(new URL('../../app/server.js', import.meta.url).href)});
    `;
    const child = spawn(process.execPath, ['--input-type=module', '-e', source], {
      env: { ...process.env, BUGS: '', HOST: '127.0.0.1', PORT: '0', DB_PATH: ':memory:', JWT_SECRET: key, DEV_OUTBOX: '1' },
      stdio: ['ignore', 'pipe', 'pipe', 'ipc'],
    });
    let stderr = '';
    child.stderr!.on('data', (data) => { stderr += data; });
    try {
      const port = await new Promise<string>((resolve, reject) => {
        let output = '';
        child.stdout!.on('data', (data) => {
          output += data;
          const match = output.match(/running at http:\/\/127\.0\.0\.1:(\d+)/);
          if (match) resolve(match[1]);
        });
        child.once('error', reject);
        child.once('exit', (code) => reject(new Error(`Server exited (${code}): ${stderr}`)));
      });
      const request = await playwright.request.newContext({ baseURL: `http://127.0.0.1:${port}` });
      try {
        await use({ api: new ApiClient(request), request, key, setTime: async (ms) => {
          const acknowledged = once(child, 'message');
          child.send(ms);
          expect((await acknowledged)[0]).toBe(ms);
        } });
      } finally { await request.dispose(); }
    } finally {
      if (child.exitCode === null) {
        const exited = once(child, 'exit');
        child.kill();
        await exited;
      }
    }
  },
});

review('the login counter starts fresh exactly when the 15-minute lock expires', async ({ clockServer: { api, setTime } }) => {
  const user = buildUser();
  await api.signUp(user);
  for (let n = 0; n < 5; n++) expect((await api.login(user.email, 'Wrong-pass')).status()).toBe(401);
  await setTime(2000000000000 + 900000 - 1);
  const locked = await api.login(user.email, user.password);
  expect(locked.status()).toBe(429);
  expect(locked.headers()['retry-after']).toBe('1');

  await setTime(2000000000000 + 900000);
  expect((await api.login(user.email, 'Wrong-pass')).status()).toBe(401);
  expect((await api.login(user.email, user.password)).status()).toBe(200);
});

review('a reset link works just before 30 minutes but expires at the exact boundary', async ({ clockServer: { api, setTime } }) => {
  const first = buildUser();
  await api.signUp(first);
  const live = await api.resetToken(first.email);
  const second = buildUser();
  await api.signUp(second);
  const expired = await api.resetToken(second.email);

  await setTime(2000000000000 + 1800000 - 1);
  expect((await api.confirmReset(live, 'Reset-pass-123')).status()).toBe(204);
  await setTime(2000000000000 + 1800000);
  expect((await api.confirmReset(expired, 'Reset-pass-456')).status()).toBe(400);
  expect((await api.login(second.email, second.password)).status()).toBe(200);
  expect((await api.login(second.email, 'Reset-pass-456')).status()).toBe(401);
});

review('an issued JWT expires at exactly eight hours', async ({ clockServer: { api, setTime } }) => {
  await api.signUp(buildUser());
  await setTime(2000000000000 + 8 * 3600000 - 1);
  expect((await api.me()).status()).toBe(200);
  await setTime(2000000000000 + 8 * 3600000);
  expect((await api.me()).status()).toBe(401);
});

review('the lock lasts 15 minutes from the fifth failure, not from the first', async ({ clockServer: { api, setTime } }) => {
  const user = buildUser();
  await api.signUp(user);
  for (let n = 0; n < 4; n++) expect((await api.login(user.email, 'Wrong-pass')).status()).toBe(401);
  await setTime(2000000000000 + 60000);
  expect((await api.login(user.email, 'Wrong-pass')).status()).toBe(401);
  await setTime(2000000000000 + 900000);
  const locked = await api.login(user.email, user.password);
  expect(locked.status()).toBe(429);
  expect(locked.headers()['retry-after']).toBe('60');
  await setTime(2000000000000 + 960000);
  for (let n = 0; n < 4; n++) expect((await api.login(user.email, 'Wrong-pass')).status()).toBe(401);
  expect((await api.login(user.email, user.password)).status()).toBe(200);
});

review('only HS256 is accepted even when the HMAC and live session are valid', async ({ clockServer: { api, request, key } }) => {
  const token = await api.signUp(buildUser());
  const { header, claims } = decodeJwt(token);
  expect(forgeJwt(header, claims, key)).toBe(token);
  for (const alg of ['RS256', 'HS512', 'hs256', 'none', 'None', 'NONE']) {
    const forged = forgeJwt({ ...header, alg }, claims, key);
    const response = await new ApiClient(request, forged).me();
    expect(response.status(), alg).toBe(401);
  }
  expect((await api.me()).status()).toBe(200);
});

review('non-finite JWT expiry is refused even with a valid signature', async ({ clockServer: { api, request, key } }) => {
  const token = await api.signUp(buildUser());
  const { header, claims } = decodeJwt(token);
  expect((await api.me()).status()).toBe(200);
  // JSON numeric overflow parses as Infinity; JSON.stringify(Infinity) would instead produce null.
  const rawClaims = JSON.stringify({ ...claims, exp: 'OVERFLOW' }).replace('"OVERFLOW"', '1e309');
  const input = `${Buffer.from(JSON.stringify(header)).toString('base64url')}.${Buffer.from(rawClaims).toString('base64url')}`;
  const signature = createHmac('sha256', key).update(input).digest('base64url');

  expect((await new ApiClient(request, `${input}.${signature}`).me()).status()).toBe(401);
});

test('concurrent reset confirmations consume the link once and only the winning password works', async ({ freshUser: { user, api } }) => {
  const token = await api.resetToken(user.email);
  const passwords = ['First-pass-123', 'Second-pass-456'];
  const responses = await Promise.all(passwords.map((password) => api.confirmReset(token, password)));

  expect(responses.map((r) => r.status()).sort()).toEqual([204, 400]);
  const winner = responses.findIndex((r) => r.status() === 204);
  expect((await api.login(user.email, passwords[winner])).status()).toBe(200);
  expect((await api.login(user.email, passwords[1 - winner])).status()).toBe(401);
});

test('reset revokes both sessions of its owner and preserves a different account', async ({ freshUser: { user, api }, request }) => {
  const otherSession = new ApiClient(request, (await (await api.login(user.email, user.password)).json()).token);
  const neighbour = new ApiClient(request);
  await neighbour.signUp(buildUser());
  expect((await otherSession.me()).status()).toBe(200);

  expect((await api.confirmReset(await api.resetToken(user.email), 'Reset-pass-123')).status()).toBe(204);

  expect((await api.me()).status()).toBe(401);
  expect((await otherSession.me()).status()).toBe(401);
  expect((await neighbour.me()).status()).toBe(200);
});

test('login locks are scoped to the socket IP and cannot be bypassed with X-Forwarded-For', async ({ freshUser: { user }, baseURL }) => {
  const login = (localAddress: string, password: string, forwarded = '') => new Promise<number>((resolve, reject) => {
    const req = httpRequest(new URL('/api/login', baseURL), {
      method: 'POST', localAddress,
      headers: { 'Content-Type': 'application/json', 'X-Forwarded-For': forwarded },
    }, (res) => { res.resume(); res.on('end', () => resolve(res.statusCode!)); });
    req.on('error', reject);
    req.end(JSON.stringify({ email: user.email, password }));
  });
  for (let n = 0; n < 5; n++) expect(await login('127.0.0.1', 'Wrong-pass')).toBe(401);
  expect(await login('127.0.0.1', user.password, '127.0.0.2')).toBe(429);
  expect(await login('127.0.0.2', user.password)).toBe(200);
  expect(await login('127.0.0.1', user.password)).toBe(429);
});

for (const path of ['/api/login', '/api/password-reset', '/api/password-reset/confirm', '/api/me/password']) {
  test(`${path} rejects malformed JSON and non-object bodies without changing the password`, async ({ freshUser: { user, api }, request }) => {
    for (const raw of ['{', 'null', '[]', '42', '"text"']) {
      const response = await request.post(path, {
        headers: { Authorization: `Bearer ${api.authToken}`, 'Content-Type': 'application/json' }, data: raw,
      });
      expect(response.status(), raw).toBe(400);
    }
    expect((await api.login(user.email, user.password)).status()).toBe(200);
  });
}

test('non-string password and reset fields are validation errors, not 500', async ({ freshUser: { user, api } }) => {
  const token = await api.resetToken(user.email);
  for (const value of [null, [], {}, 42, true]) {
    expect((await api.requestReset(value)).status()).toBe(422);
    expect((await api.confirmReset(value, 'Reset-pass-123')).status()).toBe(400);
    expect((await api.confirmReset(token, value)).status()).toBe(422);
    expect((await api.changePassword(value, 'Changed-pass-123')).status()).toBe(403);
    expect((await api.changePassword(user.password, value)).status()).toBe(422);
  }
  expect((await api.confirmReset(token, 'Reset-pass-123')).status()).toBe(204);
  expect((await api.login(user.email, 'Reset-pass-123')).status()).toBe(200);
});

for (const change of ['logout', 'reset', 'password-change'] as const) {
  test(`pending password change rechecks its session after ${change}`, async ({ freshUser: { user, api }, request, baseURL }) => {
    const other = new ApiClient(request, (await (await api.login(user.email, user.password)).json()).token);
    const req = httpRequest(new URL('/api/me/password', baseURL), {
      method: 'POST', headers: { Authorization: `Bearer ${api.authToken}`, Expect: '100-continue', 'Content-Type': 'application/json' },
    });
    const response = new Promise<number>((resolve, reject) => {
      req.on('response', (res) => { res.resume(); res.on('end', () => resolve(res.statusCode!)); });
      req.on('error', reject);
    });
    const ready = once(req, 'continue');
    req.flushHeaders();
    await ready;
    try {
      let currentPassword = user.password;
      if (change === 'logout') expect((await api.logout()).status()).toBe(204);
      if (change === 'reset') {
        currentPassword = 'Reset-pass-123';
        expect((await api.confirmReset(await api.resetToken(user.email), currentPassword)).status()).toBe(204);
      }
      if (change === 'password-change') {
        currentPassword = 'Changed-pass-123';
        expect((await other.changePassword(user.password, currentPassword)).status()).toBe(204);
      }
      req.end(JSON.stringify({ currentPassword, newPassword: 'Unauthorized-pass-123' }));

      expect(await response).toBe(401);
      expect((await api.login(user.email, currentPassword)).status()).toBe(200);
      expect((await api.login(user.email, 'Unauthorized-pass-123')).status()).toBe(401);
    } finally { req.destroy(); }
  });
}
