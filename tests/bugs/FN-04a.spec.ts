import { test, expect } from '../../playwright-utils/fixtures';

test('[FN-04a · division by zero · CWE-369] a new account sees 0% complete', async ({ detects, freshUser: { api }, page, signIn }) => {
  detects('FN-04a');
  await signIn(page, api.authToken!);

  await page.goto('/tasks.html');

  // FR-17.3: for zero tasks the percentage is 0, not NaN, null or empty.
  await expect(page.getByTestId('stats')).toHaveText('0 tasks · 0 done · 0 overdue · 0% complete');
});
