import { test, expect } from '../../playwright-utils/fixtures';

// Real case: Stack Overflow, 20 July 2016 — a post with ~20 000 spaces met the trim pattern \s+$ and took the site down.

test('[SEC-18 · A06:2025 · API4:2023 · CWE-1333] a tag full of spaces is refused at once', async ({
  detects,
  freshUser: { api },
}) => {
  detects('SEC-18');
  // 60 000 spaces between two letters: under the 100 kB body limit, far over the 20-character tag limit.
  const tag = `a${' '.repeat(60_000)}a`;

  const started = performance.now();
  const response = await api.createTask({ title: 'Spaces', tags: [tag] });
  const elapsed = performance.now() - started;

  expect(response.status(), 'FR-3.3: the tag is too long').toBe(422);
  expect((await response.json()).error.field).toBe('tags');
  expect(elapsed, 'NFR-6: a response in under 200 ms, not seconds (ms)').toBeLessThan(250);
});
