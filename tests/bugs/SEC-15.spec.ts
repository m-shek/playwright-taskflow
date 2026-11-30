import { test, expect } from '../../playwright-utils/fixtures';

test('[SEC-15 · A10:2025 · API8:2023 · CWE-209] a server error reveals no stack, SQL or file paths', async ({ detects, request }) => {
  detects('SEC-15');

  // DEV_FAULTS=1: this route fails on a query against a missing table.
  const response = await request.get('/api/dev/fail');

  expect(response.status()).toBe(500);
  const text = await response.text();
  // FR-22.3: no stack frames, no SQL, no table names, no paths on the server's disk.
  for (const leak of [/\bat\s+\S+/, /SELECT|missing_table/i, /[A-Za-z]:\\|\/app\/|server\.js/]) {
    expect(text).not.toMatch(leak);
  }
});
