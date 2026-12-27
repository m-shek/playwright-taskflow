import type { APIRequestContext } from '@playwright/test';
import { test, expect } from '../../playwright-utils/fixtures';
import { ApiClient } from '../../playwright-utils/api-client';
import { startServer } from '../../playwright-utils/server-process';
import { buildUser, uniqueId } from '../../playwright-utils/test-data';

// FR-13.5: host lookups for avatars share Node's small thread pool with password hashing and file
// access, so at most two run at once. A private server answers names ending in .slow.test after
// SLOW_DNS_MS (playwright-utils/slow-dns.mjs); the shared server is never slowed down.

const SLOW_DNS_MS = 1500;
const preload = new URL('../../playwright-utils/slow-dns.mjs', import.meta.url).href;

test.describe('Avatar host lookups are limited (FR-13.5)', () => {
  let server: Awaited<ReturnType<typeof startServer>>;
  let request: APIRequestContext;
  let api: ApiClient;

  test.beforeEach(async ({ playwright }) => {
    server = await startServer({ NODE_OPTIONS: `--import=${preload}`, SLOW_DNS_MS: String(SLOW_DNS_MS) });
    request = await playwright.request.newContext({ baseURL: server.url });
    api = new ApiClient(request);
    await api.signUp(buildUser());
  });

  test.afterEach(async () => {
    await request.dispose();
    await server.stop();
  });

  const slowHost = () => `http://taskflow-${uniqueId()}.slow.test/photo.png`;
  const timed = async (url: string) => {
    const started = performance.now();
    const response = await api.setAvatar(url);
    return { status: response.status(), body: await response.json(), retryAfter: response.headers()['retry-after'], ms: performance.now() - started };
  };

  test('two lookups run at once; a third waits for a free slot and still gets its answer', { tag: '@FR-13.5' }, async () => {
    const results = await Promise.all([timed(slowHost()), timed(slowHost()), timed(slowHost())]);
    const ms = results.map((r) => r.ms).sort((a, b) => a - b);

    for (const r of results) expect(r.body.error).toEqual({ message: 'Avatar host could not be resolved', field: 'url' });
    expect(ms[1], 'the first two run side by side').toBeLessThan(SLOW_DNS_MS * 1.7);
    expect(ms[2], 'the third starts only when a slot is free').toBeGreaterThanOrEqual(SLOW_DNS_MS * 1.9);
  });

  test('when the queue is full, the request is told at once to retry later', { tag: '@FR-13.5' }, async () => {
    // Two lookups in flight and twenty waiting fill the limiter.
    const filling = Array.from({ length: 22 }, () => timed(slowHost()));
    await expect.poll(async () => (await timed(slowHost())).status, { intervals: [100] }).toBe(503);
    const refused = await timed(slowHost());

    expect(refused.status).toBe(503);
    expect(refused.retryAfter).toBe('5');
    expect(refused.body.error).toEqual({ message: 'Too many avatar downloads at once, try again shortly', field: 'url' });
    expect(refused.ms, 'refused without waiting').toBeLessThan(500);
    await Promise.all(filling);
  });

  test('a name that resolves at once is not held up by the limiter', { tag: '@FR-13.5' }, async () => {
    // .invalid fails at once in the real resolver (RFC 2606); it goes through the same limiter.
    const response = await timed(`http://taskflow-${uniqueId()}.invalid/photo.png`);
    expect(response.status).toBe(422);
    expect(response.ms).toBeLessThan(SLOW_DNS_MS);
  });
});

test.describe('A lookup that outlives its request (FR-13.5)', () => {
  test('keeps its slot until the name server answers', { tag: '@FR-13.5' }, async ({ playwright }) => {
    test.slow();
    // Answers after 7 s: the requests give up at 5 s, the lookups themselves go on.
    const server = await startServer({ NODE_OPTIONS: `--import=${preload}`, SLOW_DNS_MS: '7000' });
    const request = await playwright.request.newContext({ baseURL: server.url });
    try {
      const api = new ApiClient(request);
      await api.signUp(buildUser());
      const host = () => `http://taskflow-${uniqueId()}.slow.test/photo.png`;

      const gaveUp = await Promise.all([api.setAvatar(host()), api.setAvatar(host())]);
      for (const response of gaveUp) expect((await response.json()).error.message).toBe('Avatar download timed out');

      // Both threads are still busy: twenty waiting requests fill the queue, the next is refused.
      const waiting = Array.from({ length: 20 }, () => api.setAvatar(host()));
      await expect.poll(async () => (await api.setAvatar(host())).status(), { intervals: [100] }).toBe(503);
      await Promise.all(waiting);
    } finally {
      await request.dispose();
      await server.stop();
    }
  });
});
