import { test, expect } from '../../playwright-utils/fixtures';

test.use({ viewport: { width: 375, height: 812 } });

test('[FN-09 · responsive layout] the task list fits a 375 px screen without sideways scrolling', async ({
  detects,
  freshUser: { api },
  page,
  signIn,
}) => {
  detects('FN-09');
  // An ordinary busy task: a sentence for a title, five tags, an overdue date.
  const task = await api.task({
    title: 'Prepare the quarterly report for the board meeting',
    tags: ['finance', 'quarterly', 'board', 'report', 'urgent'],
    due: '2000-01-01',
  });
  await signIn(page, api.authToken!);

  await page.goto('/tasks.html');

  await expect(page.getByTestId('task-item').filter({ hasText: task.title })).toContainText('Overdue');
  // UI-12: nothing sticks out to the right.
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBe(0);
});
