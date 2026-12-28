import { test, expect } from '../../playwright-utils/fixtures';
import { uniqueTitle } from '../../playwright-utils/test-data';

test.use({ storageState: { cookies: [], origins: [] } });

test('[FN-30 · optimistic update without rollback] a failed tick of done does not leave the task looking done', async ({
  detects,
  freshUser: { api },
  page,
  signIn,
}) => {
  detects('FN-30');
  const task = await api.task({ title: uniqueTitle('Unsaved tick') });
  await signIn(page, api.authToken!);
  await page.goto('/tasks.html');
  const checkbox = page.getByRole('checkbox', { name: `Mark "${task.title}" as done` });
  await expect(checkbox).not.toBeChecked();
  await page.route(`**/api/tasks/${task.id}`, (route) =>
    route.request().method() === 'PATCH' ? route.abort('internetdisconnected') : route.continue(),
  );

  await checkbox.click();

  await expect(page.locator('#list-error')).toBeVisible();
  // FR-3.15: the server still has the task open, so the list shows it open.
  await expect(checkbox).not.toBeChecked();
  expect((await api.taskPage()).tasks[0].done).toBe(false);
});
