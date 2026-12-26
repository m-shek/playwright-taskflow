import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { test, expect } from '../../playwright-utils/fixtures';
import { startServer } from '../../playwright-utils/server-process';
import { uniqueTitle } from '../../playwright-utils/test-data';

// Stage 6: what a server error reveals (FR-22.3), security headers and CORS (FR-22.4)
// and the retired v0 API (FR-23.1).

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const OTHER_SITE = 'http://evil.example';

test.describe('Server errors (FR-22.3)', { tag: '@NFR-4' }, () => {
  test('a 500 says only "Internal server error" and gives an id, a new one each time', async ({ request }) => {
    const first = await request.get('/api/dev/fail');
    const second = await request.get('/api/dev/fail');

    expect(first.status()).toBe(500);
    const body = await first.json();
    expect(body).toEqual({ error: { message: 'Internal server error', id: expect.stringMatching(UUID) } });
    expect((await second.json()).error.id).not.toBe(body.error.id);
  });

  test.describe('on a private server', () => {
    test.describe.configure({ mode: 'serial' });
    let server: Awaited<ReturnType<typeof startServer>>;
    test.beforeAll(async () => {
      server = await startServer({ DEV_FAULTS: '1' });
    });
    test.afterAll(async () => {
      await server?.stop();
    });

    test('the details go to the server log under the same id', async ({ playwright }) => {
      const api = await playwright.request.newContext({ baseURL: server.url });
      const { error } = await (await api.get('/api/dev/fail')).json();
      await api.dispose();

      await expect.poll(() => server.errorLog()).toContain(`Error ${error.id}`);
      const entry = server.errorLog().slice(server.errorLog().indexOf(`Error ${error.id}`));
      expect(entry).toContain('no such table: missing_table');
      expect(entry).toContain('SQL: SELECT id, title FROM missing_table');
      expect(entry).toMatch(/\bat .*server\.js/);
    });
  });

  test('without DEV_FAULTS there is no failing route', async () => {
    const server = await startServer();
    try {
      const response = await fetch(`${server.url}/api/dev/fail`);
      expect(response.status).toBe(401);
      expect(server.errorLog()).not.toContain('missing_table');
    } finally {
      await server.stop();
    }
  });
});

test.describe('Security headers (FR-22.4)', () => {
  test('API answers forbid framing, sniffing, referrers and any content', async ({ request }) => {
    for (const path of ['/api/health', '/api/me', '/api/nothing-here']) {
      const headers = (await request.get(path)).headers();
      expect(headers, path).toMatchObject({
        'x-frame-options': 'DENY',
        'x-content-type-options': 'nosniff',
        'referrer-policy': 'no-referrer',
        'content-security-policy': "default-src 'none'; frame-ancestors 'none'",
      });
    }
  });

  for (const page of ['index.html', 'register.html', 'forgot.html', 'reset.html', 'tasks.html', 'task.html']) {
    test(`${page} allows only its own inline script, by hash`, async ({ request }) => {
      const response = await request.get(`/${page}`);
      const policy = response.headers()['content-security-policy'];
      const html = readFileSync(`app/public/${page}`, 'utf8');
      const inline = [...html.matchAll(/<script type="module">([\s\S]*?)<\/script>/g)].map(([, code]) => code);
      expect(inline).toHaveLength(1);
      // The browser hashes the script after HTML newline normalization (CRLF and CR become LF),
      // so the expected hash is computed the same way, not from the raw file bytes (R-14).
      const hash = createHash('sha256').update(inline[0].replace(/\r\n?/g, '\n')).digest('base64');

      expect(policy).toContain(`script-src 'self' 'sha256-${hash}'`);
      expect(policy).toContain("frame-ancestors 'none'");
      expect(policy).toContain("object-src 'none'");
      expect(policy).not.toContain('unsafe-inline');
      expect(policy).not.toContain('unsafe-eval');
      expect(response.headers()['x-frame-options']).toBe('DENY');
    });
  }
});

test.describe('CORS (FR-22.4)', () => {
  test('another origin gets no CORS headers, on requests and on preflights', async ({ request, freshUser: { api } }) => {
    const plain = await request.get('/api/health', { headers: { Origin: OTHER_SITE } });
    const preflight = await request.fetch('/api/tasks', {
      method: 'OPTIONS',
      headers: { Origin: OTHER_SITE, 'Access-Control-Request-Method': 'POST', 'Access-Control-Request-Headers': 'authorization' },
    });
    const withToken = await request.get('/api/me', { headers: { Origin: OTHER_SITE, Authorization: `Bearer ${api.authToken}` } });

    for (const response of [plain, preflight, withToken]) {
      expect(response.headers()['access-control-allow-origin']).toBeUndefined();
      expect(response.headers()['access-control-allow-credentials']).toBeUndefined();
    }
    expect(preflight.status()).toBe(204);
    expect(preflight.headers()['access-control-allow-methods']).toBeUndefined();
  });

  test('an origin that only looks like the app is another origin', async ({ request, baseURL }) => {
    for (const origin of [`${baseURL}.evil.example`, baseURL!.replace('http:', 'https:'), 'null']) {
      const response = await request.get('/api/health', { headers: { Origin: origin } });
      expect(response.headers()['access-control-allow-origin'], origin).toBeUndefined();
    }
  });

  test('the app itself is allowed, without credentials, with the methods and headers it uses', async ({ request, baseURL }) => {
    const preflight = await request.fetch('/api/tasks/x', {
      method: 'OPTIONS',
      headers: { Origin: baseURL!, 'Access-Control-Request-Method': 'PATCH', 'Access-Control-Request-Headers': 'if-match' },
    });

    expect(preflight.status()).toBe(204);
    expect(preflight.headers()).toMatchObject({
      'access-control-allow-origin': baseURL,
      'access-control-allow-methods': 'GET, POST, PUT, PATCH, DELETE',
      'access-control-allow-headers': 'Authorization, Content-Type, If-Match, X-Filename',
      vary: 'Origin',
    });
    expect(preflight.headers()['access-control-allow-credentials']).toBeUndefined();
  });
});

test.describe('Retired v0 API (FR-23.1)', () => {
  for (const [method, path] of [
    ['GET', '/api/v0'],
    ['GET', '/api/v0/tasks'],
    ['POST', '/api/v0/tasks'],
    ['GET', '/api/v0/tasks/some-id'],
    ['PATCH', '/api/v0/tasks/some-id'],
    ['DELETE', '/api/v0/tasks/some-id'],
  ]) {
    test(`${method} ${path} is 410 Gone, signed in or not`, async ({ request, freshUser: { api } }) => {
      const signedIn: Record<string, string> = { Authorization: `Bearer ${api.authToken}` };
      for (const headers of [{}, signedIn]) {
        const response = await request.fetch(path, { method, headers });

        expect(response.status()).toBe(410);
        expect((await response.json()).error.message).toBe('API v0 has been retired. Use /api/tasks');
      }
    });
  }

  test('even the owner cannot read a task through v0, and /api/v01 is simply unknown', async ({ request, freshUser: { api } }) => {
    const task = await api.task({ title: uniqueTitle('Current API only') });
    const auth = { Authorization: `Bearer ${api.authToken}` };

    expect((await request.get(`/api/v0/tasks/${task.id}`, { headers: auth })).status()).toBe(410);
    expect((await request.get('/api/v01/tasks', { headers: auth })).status()).toBe(404);
  });
});
