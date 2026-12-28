import { test, expect } from '../../playwright-utils/fixtures';
import { uniqueTitle, dueText } from '../../playwright-utils/test-data';

test.use({ storageState: { cookies: [], origins: [] } });

test('[FN-31 · stale derived state] a done task with a past date is not overdue anywhere', async ({
  detects,
  freshUser: { api },
  page,
  signIn,
}) => {
  detects('FN-31');
  const task = await api.task({ title: uniqueTitle('Finished late'), due: '2000-01-01' });
  expect((await api.updateTask(task.id, { done: true })).status()).toBe(200);
  await signIn(page, api.authToken!);

  // FR-17.6: the list, the task page, the board and the summary all agree.
  await page.goto('/tasks.html');
  await expect(page.getByTestId('task-item').filter({ hasText: task.title })).toContainText(dueText('2000-01-01'));
  await expect(page.getByTestId('task-item').filter({ hasText: task.title })).not.toContainText('Overdue');
  await page.goto(`/task.html?id=${task.id}`);
  await expect(page.getByTestId('task-due')).toContainText(dueText('2000-01-01'));
  await expect(page.getByTestId('task-due')).not.toContainText('Overdue');
  await page.goto('/board.html');
  await expect(page.getByTestId('board-card').filter({ hasText: task.title })).not.toContainText('Overdue');
  expect((await api.stats()).overdue).toBe(0);
});
