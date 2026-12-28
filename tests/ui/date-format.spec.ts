import { test, expect } from '../../playwright-utils/fixtures';
import { dueText, uniqueTitle } from '../../playwright-utils/test-data';

// FR-17.8: due dates follow the browser language and stay on the same calendar date in every zone.
test.use({ storageState: { cookies: [], origins: [] } });

for (const [locale, timezoneId] of [
  ['ru-RU', 'America/New_York'],
  ['en-US', 'Pacific/Honolulu'],
  ['de-DE', 'Pacific/Kiritimati'],
] as const) {
  test.describe(`${locale} in ${timezoneId}`, () => {
    test.use({ locale, timezoneId });

    test('the list, the task page and the board show the date in the browser language', { tag: '@FR-17.8' }, async ({
      page,
      freshUser: { api },
      signIn,
    }) => {
      const task = await api.task({ title: uniqueTitle('Year end'), due: '2000-12-31' });
      const expected = dueText('2000-12-31', locale);
      await signIn(page, api.authToken!);

      await page.goto('/tasks.html');
      await expect(page.getByTestId('task-item').filter({ hasText: task.title }).locator('.due')).toHaveText(expected);
      await page.goto(`/task.html?id=${task.id}`);
      await expect(page.locator('#task-due-date')).toHaveText(expected);
      await page.goto('/board.html');
      await expect(page.getByTestId('board-card').filter({ hasText: task.title })).toContainText(expected);
    });
  });
}

test('the API and the CSV export keep YYYY-MM-DD whatever the browser language', { tag: '@FR-17.8' }, async ({ freshUser: { api } }) => {
  const task = await api.task({ title: uniqueTitle('Plain date'), due: '2000-12-31' });
  expect((await (await api.getTask(task.id)).json()).task.due).toBe('2000-12-31');
  expect(await (await api.exportCsv()).text()).toContain('2000-12-31');
});
