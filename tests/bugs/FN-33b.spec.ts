import { test, expect } from '../../playwright-utils/fixtures';
import { dueText, uniqueTitle } from '../../playwright-utils/test-data';

// New York is west of UTC: UTC midnight there is still the evening before.
test.use({ storageState: { cookies: [], origins: [] }, timezoneId: 'America/New_York' });

test('[FN-33b · time zone shift] west of UTC the due date is shown on its own day', async ({
  detects,
  freshUser: { api },
  page,
  signIn,
}) => {
  detects('FN-33b');
  const task = await api.task({ title: uniqueTitle('Year end'), due: '2000-12-31' });
  await signIn(page, api.authToken!);

  await page.goto('/tasks.html');

  const due = page.getByTestId('task-item').filter({ hasText: task.title }).locator('.due');
  await expect(due, 'FR-17.8: the same calendar date in every time zone').toHaveText(dueText('2000-12-31'));
});
