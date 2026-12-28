import { test, expect } from '../../playwright-utils/fixtures';
import { dueText, uniqueTitle } from '../../playwright-utils/test-data';

// A Russian browser in UTC: only the language differs from the default test setup.
test.use({ storageState: { cookies: [], origins: [] }, locale: 'ru-RU', timezoneId: 'UTC' });

test('[FN-33a · locale ignored] a Russian browser sees the due date in the Russian format', async ({
  detects,
  freshUser: { api },
  page,
  signIn,
}) => {
  detects('FN-33a');
  const task = await api.task({ title: uniqueTitle('Year end'), due: '2000-12-31' });
  await signIn(page, api.authToken!);

  await page.goto('/tasks.html');

  const due = page.getByTestId('task-item').filter({ hasText: task.title }).locator('.due');
  await expect(due, 'FR-17.8: the format follows navigator.language').toHaveText(dueText('2000-12-31', 'ru-RU'));
});
