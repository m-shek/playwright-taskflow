import { test, expect } from '../../playwright-utils/fixtures';
import { uniqueTitle, dueText } from '../../playwright-utils/test-data';

// Spec 3.1, stage B1: the task list shows what the server has, and day counts follow the calendar.
test.use({ storageState: { cookies: [], origins: [] } });

const row = (page: import('@playwright/test').Page, title: string) => page.getByTestId('task-item').filter({ hasText: title });

test.describe('Failed change of done (FR-3.15)', () => {
  for (const [name, fail] of [
    ['the network drops', (route: import('@playwright/test').Route) => route.abort('internetdisconnected')],
    ['the server answers 500', (route: import('@playwright/test').Route) => route.fulfill({ status: 500, json: { error: 'Internal error' } })],
  ] as const) {
    test(`when ${name}, the checkbox returns to the server state`, { tag: '@FR-3.15' }, async ({ page, freshUser: { api }, signIn }) => {
      const task = await api.task({ title: uniqueTitle('Unsaved tick') });
      await signIn(page, api.authToken!);
      await page.goto('/tasks.html');
      const checkbox = row(page, task.title).getByRole('checkbox', { name: `Mark "${task.title}" as done` });
      await expect(checkbox).not.toBeChecked();
      await page.route(`**/api/tasks/${task.id}`, (route) => (route.request().method() === 'PATCH' ? fail(route) : route.continue()));

      await checkbox.click();

      await expect(page.locator('#list-error')).toBeVisible();
      await expect(checkbox).not.toBeChecked();
      await expect(page.getByTestId('stats')).toContainText('0 done');
      expect((await api.taskPage()).tasks[0].done).toBe(false);
    });
  }
});

test('a done task is never overdue, and unticking it brings the mark back (FR-17.6)', { tag: '@FR-17.6' }, async ({
  page,
  freshUser: { api },
  signIn,
}) => {
  const task = await api.task({ title: uniqueTitle('Finished late'), due: '2000-01-01' });
  expect((await api.updateTask(task.id, { done: true })).status()).toBe(200);
  await signIn(page, api.authToken!);

  await page.goto('/tasks.html');
  await expect(row(page, task.title)).toContainText(dueText('2000-01-01'));
  await expect(row(page, task.title)).not.toContainText('Overdue');
  await page.goto(`/task.html?id=${task.id}`);
  await expect(page.getByTestId('task-due')).toContainText(dueText('2000-01-01'));
  await expect(page.getByTestId('task-due')).not.toContainText('Overdue');
  await page.goto('/board.html');
  await expect(page.getByTestId('board-card').filter({ hasText: task.title })).not.toContainText('Overdue');
  expect((await api.stats()).overdue).toBe(0);

  await page.goto('/tasks.html');
  await row(page, task.title).getByRole('checkbox', { name: `Mark "${task.title}" as done` }).click();
  await expect(row(page, task.title)).toContainText('Overdue');
  expect((await api.stats()).overdue).toBe(1);
});

test.describe('Days left by calendar date (FR-17.7)', () => {
  test.use({ timezoneId: 'Asia/Tokyo' });

  for (const [time, at] of [
    ['00:05', '2030-06-14T15:05:00Z'],
    ['09:00', '2030-06-15T00:00:00Z'],
    ['23:55', '2030-06-15T14:55:00Z'],
  ] as const) {
    test(`at ${time} the same task shows the same count`, { tag: '@FR-17.7' }, async ({ page, freshUser: { api }, signIn }) => {
      expect((await api.updateMe({ timeZone: 'Asia/Tokyo' })).status()).toBe(200);
      const today = await api.task({ title: uniqueTitle('Due today'), due: '2030-06-15' });
      const tomorrow = await api.task({ title: uniqueTitle('Due tomorrow'), due: '2030-06-16' });
      // Tokyo is UTC+9 all year: the moments above are 15 June at 00:05, 09:00 and 23:55 there.
      await page.clock.setFixedTime(new Date(at));
      await signIn(page, api.authToken!);

      await page.goto('/tasks.html');

      await expect(row(page, today.title).locator('.due')).toHaveText(`${dueText('2030-06-15')} · today`);
      await expect(row(page, tomorrow.title).locator('.due')).toHaveText(`${dueText('2030-06-16')} · in 1 day`);
    });
  }
});
