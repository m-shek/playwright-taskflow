import { request as httpRequest } from 'node:http';
import { test, expect } from '../../playwright-utils/fixtures';
import { buildUser, uniqueId } from '../../playwright-utils/test-data';

// Regressions for defects found by the independent review of stage 1.

/** Sends a raw request with headers a normal HTTP client would refuse to build. */
function rawGet(baseURL: string, path: string, headers: Record<string, string>) {
  const origin = new URL(baseURL);
  return new Promise<{ status?: number; error?: string }>((resolve) => {
    const req = httpRequest({ hostname: origin.hostname, port: origin.port, path, headers }, (res) => {
      res.resume();
      res.on('end', () => resolve({ status: res.statusCode }));
    });
    req.on('error', (err) => resolve({ error: err.message }));
    req.end();
  });
}

test('an invalid Host header does not crash the server', async ({ baseURL, request }) => {
  // Before the fix the server parsed the path against "http://<Host>" outside the
  // error handler: one unauthenticated request with "Host: a b" stopped the process.
  const response = await rawGet(baseURL!, '/api/health', { Host: 'a b' });

  expect(response.status).toBe(200);
  expect((await request.get('/api/health')).status(), 'the server still answers').toBe(200);
});

for (const page of ['99999999999999999999', '9007199254740993']) {
  test(`page=${page} beyond the safe integer range returns 422, not 500`, async ({ freshUser: { api } }) => {
    // Before the fix: 500 (SQLite datatype mismatch) or silent rounding of the page number.
    const response = await api.listTasks({ page });

    expect(response.status()).toBe(422);
    expect((await response.json()).error.field).toBe('page');
  });
}

test('a huge page with the largest page size is rejected before it reaches SQL', async ({ freshUser: { api } }) => {
  const response = await api.listTasks({ page: String(Number.MAX_SAFE_INTEGER), pageSize: 50 });

  expect(response.status()).toBe(422);
});

test('usernames are unique regardless of case beyond ASCII', async ({ anonApi }) => {
  // SQLite lower() folds only ASCII, so "Ärger" and "ärger" used to be different users.
  const suffix = uniqueId();
  expect((await anonApi.register(buildUser({ username: `Ärger_${suffix}` }))).status()).toBe(201);

  const duplicate = await anonApi.register(buildUser({ username: `ärger_${suffix}` }));

  expect(duplicate.status()).toBe(409);
  expect((await duplicate.json()).error.field).toBe('username');
});
