import { test, expect } from '../../playwright-utils/fixtures';
import { uniqueTitle } from '../../playwright-utils/test-data';

test('[SEC-05a · A05:2025 · CWE-79] HTML in a comment is shown as text and never runs', async ({ detects, freshUser: { api }, page, signIn }) => {
  detects('SEC-05a');
  const payload = '<img src="x" onerror="window.__xss = \'SEC-05a\'"> **still bold**';
  const task = await api.task({ title: uniqueTitle('Commented') });
  await api.addComment(task.id, payload);
  await signIn(page, api.authToken!);

  await page.goto(`/task.html?id=${task.id}`);

  const body = page.getByTestId('comment').locator('.body');
  // Deterministic checks: innerHTML would create the <img> element synchronously.
  await expect(body).toContainText('<img src="x" onerror=');
  await expect(body.locator('img')).toHaveCount(0);
  // Safe markup still works next to the escaped HTML.
  await expect(body.locator('strong')).toHaveText('still bold');
  expect(await page.evaluate(() => (window as unknown as { __xss?: string }).__xss)).toBeUndefined();
});
