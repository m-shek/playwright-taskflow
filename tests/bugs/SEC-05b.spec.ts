import { test, expect } from '../../playwright-utils/fixtures';

test('[SEC-05b · A05:2025 · CWE-79] a search link cannot inject HTML into the page', async ({ detects, freshUser: { api }, page, signIn }) => {
  detects('SEC-05b');
  const payload = '<img src="x" onerror="window.__xss = \'SEC-05b\'">';
  await signIn(page, api.authToken!);

  // A victim opens a crafted link to their own task list.
  await page.goto(`/tasks.html?q=${encodeURIComponent(payload)}`);

  const info = page.getByTestId('search-info');
  await expect(info).toHaveText(`Results for “${payload}”`);
  await expect(info.locator('img')).toHaveCount(0);
  expect(await page.evaluate(() => (window as unknown as { __xss?: string }).__xss)).toBeUndefined();
});
